

# LEGO Batman: Legacy of the Dark Knight – Save Editor & Trainer

A custom save editor and trainer for **LEGO Batman: Legacy of the Dark Knight** on Windows.

This project extends the original TT Save Editor codebase with additional save-editing functionality, including a Python desktop trainer, collectible unlocking, vehicle progress updates and manual WayneTech Chips wallet editing.

The goal is to make editing and managing your game progress easier, whether you want to unlock collectibles, modify your currency or work directly with your save file.

> This is a community-made project and is not affiliated with, endorsed by or connected to Warner Bros. or TT Games.

---

## Features

### Python Desktop Trainer

A Windows desktop application built with Python and CustomTkinter.

Features include:

- **Collectible unlocking** – unlock supported collectible categories in your save.
- **Vehicle unlocking** – update existing vehicle entries so their states are correctly changed.
- **WayneTech Chips wallet editor** – manually set your WayneTech Chips balance to the amount you choose.
- **Automatic save detection** – locate the game's Steam save directory without manually browsing for save files.
- **Save backups** – preserve original save data before modifications.
- **Bundled Node.js runtime** – the trainer includes the runtime required by its save-editing helper.

### WayneTech Chips Wallet Editor

The trainer includes a dedicated manual wallet editor for WayneTech Chips.

Unlike collectible progress, the wallet balance is stored separately in the save data.

The editor modifies the actual wallet value rather than simply changing collectible completion.

You can enter the balance you want and apply the change to your save.

### Vehicle Unlocking

Vehicle progress requires more than inserting missing collectible entries.

The editor can update the state of existing vehicle entries, allowing vehicle unlock progress to be applied correctly.

### Browser-Based Save Editor

The project also retains the original React and Vite browser-based save editor.

Its features include:

- Save-file loading and editing.
- Save build-version editing.
- Studs and other supported field editing.
- Collectible and mission progress editing.
- Gameplay enum editing.
- Advanced save-field editing.
- Downloading edited save files.

---

## Getting Started

### Windows Trainer

1. Download or clone this repository.
2. Extract the project if downloaded as a ZIP.
3. Make sure the included `runtime` folder is present.
4. Launch `batman_trainer.py` using Python, or use the packaged Windows executable when provided in the Releases section.
5. Allow the trainer to locate your game save.
6. Select the editing function you want to use.

The trainer uses the bundled Node.js runtime and `batman_save_editor.mjs` helper to process save files.

**Important:** Do not remove the `runtime` folder or `batman_save_editor.mjs`. The Python trainer depends on them.

### Save File Location

The trainer looks for the Steam save directory under:

```text
%LOCALAPPDATA%\Warner Bros. Interactive Entertainment\LEGO Batman - Legacy of the Dark Knight\SaveGames\steam\
```

Your actual save files remain in the game's save directory. You do not need to place your personal `.sav` files inside the project folder.

---

## Browser Editor Development

The browser editor is built using React, TypeScript and Vite.

To run the development version:

```bash
pnpm install
pnpm --filter @tt-save/core build
pnpm --filter @tt-save/web dev
```

To build the browser editor:

```bash
pnpm --filter @tt-save/web build
```

---

## Project Structure

```text
tt-save-editor/
│
├── apps/
│   └── web/                 Browser-based editor
│
├── packages/
│   └── core/                Save parsing and editing
│
├── docs/                    Documentation
│
├── runtime/
│   └── node.exe             Bundled Node.js runtime
│
├── batman_trainer.py        Python desktop trainer
├── batman_save_editor.mjs   Save-editing helper
│
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

---

## Important Safety Information

Always keep a backup of your original save files.

Although the editor includes backup handling, modifying game saves always carries some risk.

Recommendations:

- Close the game before editing your save.
- Keep a copy of your original save.
- Do not interrupt the editing process.
- Check your in-game progress after applying changes.

The trainer is provided as-is. Not every save modification or collectible category has been independently verified across all game versions.

---

## Credits & Acknowledgements

This project builds upon the original **TT Save Editor** codebase.

Credit goes to the original contributors for the underlying save parsing, editing and browser-based editor functionality.

Additional acknowledgement:

- **RealDarkCraft** – research and save-decryption work used as a foundation for understanding the game's save encryption: [LEGO Batman Legacy of the Dark Knight Save Decryptor](https://github.com/RealDarkCraft/LEGO-Batman-Legacy-of-the-Dark-Knight---Save-decryptor).

This project adds its own trainer functionality and additional save-editing improvements on top of that foundation.

---

## Disclaimer

This is an unofficial fan-made utility for personal save-file editing.

It is not affiliated with, endorsed by or supported by Warner Bros. Games or TT Games.

Use at your own risk. Always back up your save files before making modifications.

The original project's applicable licensing and attribution requirements are retained.

