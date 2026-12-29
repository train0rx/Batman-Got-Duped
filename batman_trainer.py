
import json
import subprocess
import sys
from pathlib import Path
import customtkinter as ctk
import pymem
import pymem.process
from tkinter import messagebox
import subprocess
from pathlib import Path
import shutil

# Automatically locate the project directory
PROJECT_ROOT = Path(__file__).resolve().parent


def ensure_core_built():
    """Install dependencies and build the TypeScript core if missing."""

    core_file = PROJECT_ROOT / "packages" / "core" / "dist" / "index.js"

    if core_file.is_file():
        print("Save editor core already built.")
        return True

    print("Preparing Batman Got Duped for first launch...")

    if not shutil.which("node"):
        raise RuntimeError(
            "Node.js is not installed. Please install Node.js first."
        )

    try:
        print("Checking pnpm installation...")

        subprocess.run(
            ["cmd.exe", "/d", "/s", "/c", "pnpm --version"],
            cwd=PROJECT_ROOT,
            check=True
        )

        print("Installing project dependencies...")

        subprocess.run(
            ["cmd.exe", "/d", "/s", "/c", "pnpm install"],
            cwd=PROJECT_ROOT,
            check=True
        )

        print("Building TypeScript core...")

        subprocess.run(
            [
                "cmd.exe", "/d", "/s", "/c",
                "pnpm.cmd --filter @tt-save/core build"
            ],
            cwd=PROJECT_ROOT,
            check=True
        )

        if not core_file.is_file():
            raise RuntimeError(
                "Build finished, but packages/core/dist/index.js "
                "could not be found."
            )

        print("Batman Got Duped is ready!")
        return True

    except subprocess.CalledProcessError as error:
        raise RuntimeError(
            f"Automatic setup failed. Exit code: {error.returncode}"
        ) from error




# ==========================================
# SETTINGS
# ==========================================

PROCESS_NAME = "LEGOBatmanLotDK-Win64-Shipping.exe"

# Find the application folder.
# Works both as a normal Python script and as a PyInstaller app.

if getattr(sys, "frozen", False):
    ROOT = Path(sys.executable).resolve().parent
else:
    ROOT = Path(__file__).resolve().parent


ensure_core_built()
NODE_EXE = ROOT / "runtime" / "node.exe"
NODE_HELPER = ROOT / "batman_save_editor.mjs"


# ==========================================
# ORIGINAL STUDS POINTER
# DO NOT CHANGE THESE VALUES
# ==========================================

POINTER_BASE = 0x0D064268

OFFSETS = [
    0x328,
    0x28,
    0x40,
    0x100,
    0x38
]


def find_studs_address(pm, module_base):
    address = module_base + POINTER_BASE

    for offset in OFFSETS:
        address = pm.read_ulonglong(address) + offset

    return address


def set_studs(new_studs: int):
    pm = pymem.Pymem(PROCESS_NAME)

    module = pymem.process.module_from_name(
        pm.process_handle,
        PROCESS_NAME
    )

    if module is None:
        raise RuntimeError(
            "Could not find LEGO Batman game module."
        )

    address = find_studs_address(
        pm,
        module.lpBaseOfDll
    )

    pm.write_int(address, new_studs)

    return address


# ==========================================
# MEMORY ADDRESS SCANNER
# ==========================================

def scan_memory_addresses():

    try:
        pm = pymem.Pymem(PROCESS_NAME)

        module = pymem.process.module_from_name(
            pm.process_handle,
            PROCESS_NAME
        )

        if module is None:
            raise RuntimeError(
                "Could not find the LEGO Batman game module."
            )

        address = find_studs_address(
            pm,
            module.lpBaseOfDll
        )

        memory_output.delete("1.0", "end")

        memory_output.insert(
            "end",
            "MEMORY SCAN RESULTS\n"
            "==============================\n\n"
        )

        memory_output.insert(
            "end",
            f"Game module base: {hex(module.lpBaseOfDll)}\n\n"
        )

        memory_output.insert(
            "end",
            "STUDS\n"
            "------------------------------\n"
        )

        memory_output.insert(
            "end",
            f"Live address: {hex(address)}\n\n"
        )

        memory_output.insert(
            "end",
            "COLLECTIBLE ADDRESSES\n"
            "------------------------------\n"
        )

        categories = [
            "Gold Bricks",
            "Red Bricks",
            "Riddler Trophies",
            "WayneTech Chips",
            "Vehicles",
            "Stud Caches",
            "Bat Tokens",
            "Purple Studs",
            "MicroBuilds"
        ]

        for category in categories:
            memory_output.insert(
            "end",
            f"{category}: Not yet supported by memory scanner\n"
        )

        status_label.configure(
            text="MEMORY SCAN COMPLETED",
            text_color="#62d68b"
        )

    except Exception as error:

        memory_output.delete("1.0", "end")
        memory_output.insert(
            "end",
            f"MEMORY SCAN FAILED\n\n{error}"
        )

        status_label.configure(
            text="MEMORY SCAN FAILED",
            text_color="#ff5555"
        )


# ==========================================
# SAVE EDITOR
# ==========================================



def edit_save(category, amount=None):

    if not NODE_HELPER.exists():
        raise FileNotFoundError(
            f"Could not find helper file:\n{NODE_HELPER}"
        )

    if not NODE_EXE.exists():
        raise FileNotFoundError(
            f"Could not find bundled Node.js:\n{NODE_EXE}"
        )

    command = [
        str(NODE_EXE),
        str(NODE_HELPER),
        category
    ]

    if amount is not None:
        command.append(str(amount))

    result = subprocess.run(
        command,
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        timeout=120
    )

    if result.returncode != 0:
        raise RuntimeError(
            result.stderr or result.stdout or
            "Save editing failed."
        )

    return result.stdout, result.stderr




def run_save_edit(category, button, button_text):

    try:
        button.configure(
            state="disabled",
            text="PLEASE WAIT..."
        )

        output_box.delete("1.0", "end")
        output_box.insert(
            "end",
            f"Running {category}...\n\n"
        )
        output_box.update()

        output, diagnostics = edit_save(category)

        # Display JavaScript output
        output_box.insert(
            "end",
            "JAVASCRIPT OUTPUT\n"
            "==============================\n\n"
        )

        output_box.insert(
            "end",
            output if output else "(No standard output received)"
        )

        # Display diagnostics
        if diagnostics:
            output_box.insert(
                "end",
                "\n\nJAVASCRIPT DIAGNOSTICS\n"
                "==============================\n\n"
            )
            output_box.insert("end", diagnostics)

        output_box.see("end")
        output_box.update()

        # Process JSON
        result = json.loads(output)

        if result.get("success"):
            status_label.configure(
                text=f"{result.get('category', category)} SUCCESSFULLY UNLOCKED!",
                text_color="#62d68b"
            )
        else:
            status_label.configure(
                text="SAVE EDIT FAILED",
                text_color="#ff5555"
            )

    except Exception as error:

        output_box.insert(
            "end",
            f"\n\nPYTHON ERROR:\n{error}"
        )

        output_box.see("end")

        status_label.configure(
            text="ERROR - CHECK DETAILS BELOW",
            text_color="#ff5555"
        )

    finally:
        button.configure(
            state="normal",
            text=button_text
        )


# ==========================================
# STUDS EDITOR
# ==========================================

def update_studs():

    try:
        amount = int(studs_entry.get())

        if amount < 0 or amount > 2147483647:
            raise ValueError(
                "Enter a number between 0 and 2147483647."
            )

        address = set_studs(amount)

        status_label.configure(
            text=f"STUDS SET TO {amount:,}!",
            text_color="#62d68b"
        )

        output_box.delete("1.0", "end")

        output_box.insert(
            "end",
            f"Studs successfully updated.\n\n"
            f"Amount: {amount:,}\n"
            f"Address: {hex(address)}"
        )

    except Exception as error:

        status_label.configure(
            text="STUDS UPDATE FAILED",
            text_color="#ff5555"
        )

        output_box.delete("1.0", "end")
        output_box.insert("end", str(error))


# ==========================================
# WAYNETECH CHIPS WALLET EDITOR
# ==========================================

def update_waynetech_wallet():

    try:
        amount_text = waynetech_entry.get().strip()

        if not amount_text.isdigit():
            raise ValueError("Enter a valid whole number.")

        amount = int(amount_text)

        if amount > 9223372036854775807:
            raise ValueError("Amount is too large.")

        output_box.delete("1.0", "end")
        output_box.insert(
            "end",
            "Updating WayneTech Chips wallet...\n\n"
        )
        output_box.update()

        output, diagnostics = edit_save(
            "SetWayneTechWallet",
            amount
        )

        result = json.loads(output)

        output_box.insert(
            "end",
            "WAYNETECH WALLET RESULTS\n"
            "==============================\n\n"
        )

        output_box.insert(
            "end",
            f"Previous balance: {result.get('previous')}\n"
            f"New balance: {result.get('updated')}\n\n"
            f"Backup: {result.get('backupMain')}\n"
        )

        if diagnostics:
            output_box.insert(
                "end",
                "\nDIAGNOSTICS\n"
                "==============================\n"
                f"{diagnostics}"
            )

        status_label.configure(
            text=f"WAYNETECH CHIPS SET TO {amount:,}!",
            text_color="#62d68b"
        )

    except Exception as error:

        output_box.delete("1.0", "end")
        output_box.insert(
            "end",
            f"WAYNETECH WALLET UPDATE FAILED\n\n{error}"
        )

        status_label.configure(
            text="WAYNETECH WALLET UPDATE FAILED",
            text_color="#ff5555"
        )




# ==========================================
# GUI
# ==========================================

ctk.set_appearance_mode("dark")
ctk.set_default_color_theme("dark-blue")

app = ctk.CTk()

app.title("Batman got duped")
app.geometry("750x1100")
app.minsize(650,800)
app.resizable(True, True)

app.configure(fg_color="#111318")
# MAIN SCROLLABLE CONTAINER

main_frame = ctk.CTkScrollableFrame(
    app,
    fg_color="#111318",
    corner_radius=0
)

main_frame.pack(
    fill="both",
    expand=True,
    padx=0,
    pady=0
)


# ==========================================
# TITLE
# ==========================================

title = ctk.CTkLabel(
    main_frame,
    text="BATMAN GOT DUPED",
    font=("Montserrat ExtraBold", 25),
    text_color="#f2c94c"
)

title.pack(pady=(20, 3))


subtitle = ctk.CTkLabel(
    main_frame,
    text="LEGO BATMAN: LEGACY OF THE DARK KNIGHT",
    font=("Montserrat", 10),
    text_color="#9299a5"
)

subtitle.pack(pady=(0, 15))


# ==========================================
# COLLECTIBLES SECTION
# ==========================================

collectibles_frame = ctk.CTkFrame(
    main_frame,
    fg_color="#1c2028",
    corner_radius=12
)

collectibles_frame.pack(
    padx=20,
    pady=8,
    fill="x"
)


collectibles_title = ctk.CTkLabel(
    collectibles_frame,
    text="COLLECTIBLES & UNLOCKS",
    font=("Montserrat ExtraBold", 15),
    text_color="#f2c94c"
)

collectibles_title.pack(pady=(15, 10))


# Gold Bricks

gold_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK GOLD BRICKS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#b58b27",
    hover_color="#8e6c1e",
    command=lambda: run_save_edit(
        "GoldBricks", gold_button, "UNLOCK GOLD BRICKS"
    )
)

gold_button.pack(pady=5)


# Red Bricks

red_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK RED BRICKS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#a83232",
    hover_color="#812727",
    command=lambda: run_save_edit(
        "RedBricks", red_button, "UNLOCK RED BRICKS"
    )
)

red_button.pack(pady=5)


# Riddler Trophies

minikits_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK RIDDLER TROPHIES",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#287a50",
    hover_color="#205d3d",
    command=lambda: run_save_edit(
        "Minikits", minikits_button, "UNLOCK RIDDLER TROPHIES"
    )
)

minikits_button.pack(pady=5)

# Vehicles

vehicles_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK VEHICLES",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#7652a5",
    hover_color="#5b3e80",
    command=lambda: run_save_edit(
        "Vehicles", vehicles_button, "UNLOCK VEHICLES"
    )
)

vehicles_button.pack(pady=5)


# Stud Caches

studcaches_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK STUD CACHES",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#9b713d",
    hover_color="#75552e",
    command=lambda: run_save_edit(
        "StudCaches", studcaches_button, "UNLOCK STUD CACHES"
    )
)

studcaches_button.pack(pady=5)


# Bat Tokens

battokens_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK BAT TOKENS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#267b78",
    hover_color="#1d5e5c",
    command=lambda: run_save_edit(
        "BatTokens", battokens_button, "UNLOCK BAT TOKENS"
    )
)

battokens_button.pack(pady=5)


# Purple Studs

purplestuds_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK PURPLE STUDS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#7542a8",
    hover_color="#59327f",
    command=lambda: run_save_edit(
        "PurpleStuds", purplestuds_button, "UNLOCK PURPLE STUDS"
    )
)

purplestuds_button.pack(pady=5)


# MicroBuilds

microbuilds_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK MICROBUILDS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#c45b35",
    hover_color="#98452a",
    command=lambda: run_save_edit(
        "Trophies", microbuilds_button, "UNLOCK MICROBUILDS"
    )
)

microbuilds_button.pack(pady=(5, 15))


# Costumes

costumes_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK COSTUMES",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#8b529f",
    hover_color="#683d78",
    command=lambda: run_save_edit(
        "Costumes", costumes_button, "UNLOCK COSTUMES"
    )
)

costumes_button.pack(pady=5)


# Challenges

challenges_button = ctk.CTkButton(
    collectibles_frame,
    text="UNLOCK CHALLENGES",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#397c9b",
    hover_color="#285c73",
    command=lambda: run_save_edit(
        "Challenges", challenges_button, "UNLOCK CHALLENGES"
    )
)

challenges_button.pack(pady=(5, 15))



# ==========================================
# STUDS SECTION
# ==========================================

studs_frame = ctk.CTkFrame(
    main_frame,
    fg_color="#1c2028",
    corner_radius=12
)

studs_frame.pack(
    padx=20,
    pady=8,
    fill="x"
)


studs_title = ctk.CTkLabel(
    studs_frame,
    text="STUDS EDITOR",
    font=("Montserrat ExtraBold", 15),
    text_color="#f2c94c"
)

studs_title.pack(pady=(12, 8))


studs_entry = ctk.CTkEntry(
    studs_frame,
    width=300,
    height=38,
    placeholder_text="Enter studs amount",
    font=("Montserrat", 13),
    justify="center"
)

studs_entry.pack(pady=5)


studs_button = ctk.CTkButton(
    studs_frame,
    text="SET STUDS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#b58b27",
    hover_color="#8e6c1e",
    command=update_studs
)

studs_button.pack(pady=(5, 12))



# ==========================================
# WAYNETECH CHIPS WALLET
# ==========================================

waynetech_frame = ctk.CTkFrame(
    main_frame,
    fg_color="#1c2028",
    corner_radius=12
)

waynetech_frame.pack(
    padx=20,
    pady=8,
    fill="x"
)

waynetech_title = ctk.CTkLabel(
    waynetech_frame,
    text="WAYNETECH CHIPS WALLET",
    font=("Montserrat ExtraBold", 15),
    text_color="#f2c94c"
)

waynetech_title.pack(pady=(12, 5))

waynetech_description = ctk.CTkLabel(
    waynetech_frame,
    text="Set your actual spendable WayneTech Chips balance.",
    font=("Montserrat", 10),
    text_color="#9299a5"
)

waynetech_description.pack(pady=(0, 8))

waynetech_entry = ctk.CTkEntry(
    waynetech_frame,
    width=300,
    height=38,
    placeholder_text="Enter WayneTech Chips amount",
    font=("Montserrat", 13),
    justify="center"
)

waynetech_entry.pack(pady=5)

waynetech_button = ctk.CTkButton(
    waynetech_frame,
    text="SET WAYNETECH CHIPS",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#315f9b",
    hover_color="#244875",
    command=update_waynetech_wallet
)

waynetech_button.pack(pady=(5, 12))



# ==========================================
# MEMORY ADDRESSES SECTION
# ==========================================

memory_frame = ctk.CTkFrame(
    main_frame,
    fg_color="#1c2028",
    corner_radius=12
)

memory_frame.pack(
    padx=20,
    pady=8,
    fill="x"
)


memory_title = ctk.CTkLabel(
    memory_frame,
    text="MEMORY ADDRESSES",
    font=("Montserrat ExtraBold", 15),
    text_color="#f2c94c"
)

memory_title.pack(pady=(12, 5))


memory_description = ctk.CTkLabel(
    memory_frame,
    text="Open the game before scanning.",
    font=("Montserrat", 10),
    text_color="#9299a5"
)

memory_description.pack(pady=(0, 8))


scan_button = ctk.CTkButton(
    memory_frame,
    text="SCAN MEMORY ADDRESSES",
    width=300,
    height=38,
    font=("Montserrat ExtraBold", 12),
    fg_color="#315f9b",
    hover_color="#244875",
    command=scan_memory_addresses
)

scan_button.pack(pady=5)


memory_output = ctk.CTkTextbox(
    memory_frame,
    width=480,
    height=230,
    font=("Consolas", 10),
    fg_color="#111318",
    text_color="#d5d9e0",
    corner_radius=8
)

memory_output.pack(
    padx=12,
    pady=(5, 12)
)

memory_output.insert(
    "end",
    "No scan performed yet.\n\n"
    "Open LEGO Batman and click SCAN MEMORY ADDRESSES."
)


# ==========================================
# STATUS & OUTPUT
# ==========================================

status_label = ctk.CTkLabel(
    main_frame,
    text="READY",
    font=("Montserrat ExtraBold", 12),
    text_color="#9299a5"
)

status_label.pack(pady=(8, 5))


output_frame = ctk.CTkFrame(
    main_frame,
    fg_color="#1c2028",
    corner_radius=12,
    height=450
)

output_frame.pack(
    padx=20,
    pady=10,
    fill="x",
)

output_frame.pack_propagate(False)

output_frame.configure(height=400)


output_title = ctk.CTkLabel(
    output_frame,
    text="JAVASCRIPT OUTPUT CONSOLE",
    font=("Montserrat ExtraBold", 15),
    text_color="#f2c94c"
)

output_title.pack(pady=(12, 5))


output_box = ctk.CTkTextbox(
    output_frame,
    font=("Consolas", 14),
    fg_color="#111318",
    text_color="#d5d9e0",
    corner_radius=8,
    wrap="word"
)

output_box.pack(
    padx=12,
    pady=12,
    fill="both",
    expand=True
)


output_box.insert(
    "end",
    "Batman got duped is ready.\n"
    "Close the game before using save unlock buttons."
)

output_box.see("end")


# ==========================================
# START
# ==========================================
output_box.delete("1.0", "end")

output_box.insert(
    "1.0",
    "================================\n"
    "BATMAN TRAINER GUI \n"
    "================================\n\n"
)

output_box.see("1.0")

app.mainloop()