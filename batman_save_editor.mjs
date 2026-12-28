
import {
    readFileSync,
    writeFileSync,
    copyFileSync,
    existsSync,
    readdirSync
} from "node:fs";

import { spawnSync } from "node:child_process";
import path from "node:path";

import {
    SaveFile,
    COLLECTIBLES
} from "./packages/core/dist/index.js";


const GAME = "LEGOBatmanLotDK-Win64-Shipping.exe";

const SAVE_ROOT = path.join(
    process.env.LOCALAPPDATA || "",
    "Warner Bros. Interactive Entertainment",
    "LEGO Batman - Legacy of the Dark Knight",
    "SaveGames",
    "steam"
);

const CATEGORIES = [
    "GoldBricks",
    "RedBricks",
    "Minikits",
    "WayneTechChips",
    "Vehicles",
    "StudCaches",
    "BatTokens",
    "PurpleStuds",
    "Trophies",
    "Costumes",
    "Challenges"
];

let currentStage = "Starting";


// ==========================================
// SAVE DIRECTORY DETECTION
// ==========================================

function findSaveDir() {

    currentStage = "Checking Local AppData";

    if (!process.env.LOCALAPPDATA) {
        throw new Error(
            "Could not locate Windows Local AppData."
        );
    }

    currentStage = "Checking Steam save directory";

    if (!existsSync(SAVE_ROOT)) {
        throw new Error(
            `Save directory not found:\n${SAVE_ROOT}`
        );
    }

    currentStage = "Searching for save folders";

    const folders = readdirSync(SAVE_ROOT, {
        withFileTypes: true
    }).filter(entry => entry.isDirectory());

    const matches = folders.filter(entry => {

        const folder = path.join(
            SAVE_ROOT,
            entry.name
        );

        return (
            existsSync(
                path.join(folder, "SaveSlot_0_TT.sav")
            ) &&
            existsSync(
                path.join(folder, "BackupCopy_SaveSlot_0_TT.sav")
            )
        );
    });

    if (matches.length === 0) {
        throw new Error(
            "No valid save folders found.\n\n" +
            "Folders detected:\n" +
            folders.map(x => x.name).join("\n")
        );
    }

    if (matches.length > 1) {
        throw new Error(
            "Multiple save folders detected:\n" +
            matches.map(x => x.name).join("\n")
        );
    }

    return path.join(
        SAVE_ROOT,
        matches[0].name
    );
}


// ==========================================
// MAIN SAVE EDITOR
// ==========================================


function scanCollectibleProgress() {
    const SAVE_DIR = findSaveDir();

    const mainPath = path.join(
        SAVE_DIR,
        "SaveSlot_0_TT.sav"
    );

    const pairPath = path.join(
        SAVE_DIR,
        "BackupCopy_SaveSlot_0_TT.sav"
    );

    if (!existsSync(mainPath) || !existsSync(pairPath)) {
        throw new Error("Could not find both save files.");
    }

    const original = new Uint8Array(
        readFileSync(mainPath)
    );

    const originalPair = new Uint8Array(
        readFileSync(pairPath)
    );

    if (!Buffer.from(original).equals(Buffer.from(originalPair))) {
        throw new Error(
            "Save files do not match. Scan cancelled."
        );
    }

    const save = SaveFile.load(original);
    const entries = save.enumArrayEntries();

    const results = COLLECTIBLES.map(category => {
        const tags = new Set(
            category.tags.map(item => item.tag)
        );

        const matching = entries.filter(
            entry => tags.has(entry.tag)
        );

        const unlocked = matching.filter(
            entry => entry.state === category.stateValue
        );

        return {
            category: category.label,
            total: category.counter,
            found: matching.length,
            unlocked: unlocked.length,
            remaining: category.counter - unlocked.length
        };
    });

    console.log(JSON.stringify({
        success: true,
        readOnly: true,
        results
    }, null, 2));
}

function scanCurrencyFields() {
    const SAVE_DIR = findSaveDir();

    const mainPath = path.join(
        SAVE_DIR,
        "SaveSlot_0_TT.sav"
    );

    const original = new Uint8Array(
        readFileSync(mainPath)
    );

    const save = SaveFile.load(original);
    const nearbyFields = save.fields()
    .filter(f =>
        f.tagOffset >= 175000 &&
        f.tagOffset <= 178000
    )
    .map(f => ({
        name: f.name,
        type: f.type,
        value: typeof f.value === "bigint"
            ? f.value.toString()
            : f.value,
        offset: f.tagOffset
    }));

console.log(JSON.stringify({
    nearbyFields
}, null, 2));
    const body = save.doc.body;

    const offset = 176257;

    console.log("\n--- SAVE CONTEXT ---");

    console.log(
        Buffer.from(
            body.slice(offset - 200, offset + 300)
        ).toString("hex")
    );
    const savedTotals = save.fields()
    .filter(f => f.name === "Saved_Total")
    .map(f => ({
        name: f.name,
        type: f.type,
        value: f.value.toString(),
        valueOffset: f.valueOffset,
        tagOffset: f.tagOffset
    }));

console.log(JSON.stringify({
    success: true,
    savedTotals
}, null, 2));

    const fields = save.fields();

    const matches = fields.filter(field =>
        ["int", "uint", "float"].includes(field.kind)
    );

    console.log(JSON.stringify({
        success: true,
        readOnly: true,
        totalFields: fields.length,
        matches: matches.map(field => ({
            name: field.name,
            type: field.type,
            kind: field.kind,
            value: typeof field.value === "bigint"
                ? field.value.toString()
                : field.value,
            valueOffset: field.valueOffset,
            tagOffset: field.tagOffset
        }))
    }, null, 2));
}


function setWayneTechWallet() {
    currentStage = "Checking wallet amount";

    const amountText = process.argv[3];

    if (!amountText || !/^\d+$/.test(amountText)) {
        throw new Error("Enter a valid whole-number WayneTech Chips amount.");
    }

    const amount = BigInt(amountText);

    if (amount > 9223372036854775807n) {
        throw new Error("WayneTech Chips amount is too large.");
    }

    currentStage = "Detecting save directory";

    const SAVE_DIR = findSaveDir();

    const mainPath = path.join(SAVE_DIR, "SaveSlot_0_TT.sav");
    const pairPath = path.join(SAVE_DIR, "BackupCopy_SaveSlot_0_TT.sav");

    if (!existsSync(mainPath) || !existsSync(pairPath)) {
        throw new Error("Could not find both required save files.");
    }

    currentStage = "Reading save files";

    const original = new Uint8Array(readFileSync(mainPath));
    const originalPair = new Uint8Array(readFileSync(pairPath));

    if (!Buffer.from(original).equals(Buffer.from(originalPair))) {
        throw new Error("Main save and backup save do not match.");
    }

    currentStage = "Loading save";

    const save = SaveFile.load(original);
    const previous = save.getWayneTechChips();

    currentStage = "Updating WayneTech Chips wallet";

    save.setWayneTechChips(amount);

    const edited = save.toBytes();

    currentStage = "Verifying wallet balance";

    const check = SaveFile.load(edited);
    const verified = check.getWayneTechChips();

    if (verified !== amount) {
        throw new Error("WayneTech Chips wallet verification failed.");
    }

    const now = new Date();
    const stamp = now.getFullYear() +
        String(now.getMonth() + 1).padStart(2, "0") +
        String(now.getDate()).padStart(2, "0") + "-" +
        String(now.getHours()).padStart(2, "0") +
        String(now.getMinutes()).padStart(2, "0") +
        String(now.getSeconds()).padStart(2, "0");

    const backupMain = path.join(
        SAVE_DIR,
        `SaveSlot_0_TT.original-${stamp}.sav`
    );

    const backupPair = path.join(
        SAVE_DIR,
        `BackupCopy_SaveSlot_0_TT.original-${stamp}.sav`
    );

    currentStage = "Creating backups";

    copyFileSync(mainPath, backupMain);
    copyFileSync(pairPath, backupPair);

    let mainWritten = false;

    try {
        writeFileSync(mainPath, edited);
        mainWritten = true;
        writeFileSync(pairPath, edited);
    } catch (error) {
        if (mainWritten) writeFileSync(mainPath, original);
        writeFileSync(pairPath, originalPair);
        throw error;
    }

    console.log(JSON.stringify({
        success: true,
        category: "WayneTech Chips Wallet",
        previous: previous.toString(),
        updated: verified.toString(),
        backupMain,
        backupPair
    }, null, 2));
}



function main() {

    currentStage = "Checking requested category";

    const key = process.argv[2] || "GoldBricks";

    if (!CATEGORIES.includes(key)) {
        throw new Error(
            `Unsupported category: ${key}`
        );
    }

    currentStage = "Checking whether game is running";

    const running = spawnSync(
        "tasklist",
        [
            "/FI",
            `IMAGENAME eq ${GAME}`,
            "/FO",
            "CSV",
            "/NH"
        ],
        { encoding: "utf8" }
    );

    if (running.error) {
        throw running.error;
    }

    if (running.status !== 0) {
        throw new Error(
            "Could not check running game processes."
        );
    }

    if (
        running.stdout.toLowerCase().includes(
            GAME.toLowerCase()
        )
    ) {
        throw new Error(
            "Close LEGO Batman before editing your save."
        );
    }

    currentStage = "Detecting save directory";

    const SAVE_DIR = findSaveDir();

    const mainPath = path.join(
        SAVE_DIR,
        "SaveSlot_0_TT.sav"
    );

    const pairPath = path.join(
        SAVE_DIR,
        "BackupCopy_SaveSlot_0_TT.sav"
    );

    currentStage = "Checking save files";

    if (
        !existsSync(mainPath) ||
        !existsSync(pairPath)
    ) {
        throw new Error(
            "Could not find both required save files."
        );
    }

    currentStage = "Reading save files";

    const original = new Uint8Array(
        readFileSync(mainPath)
    );

    const originalPair = new Uint8Array(
        readFileSync(pairPath)
    );

    currentStage = "Comparing save files";

    if (
        !Buffer.from(original).equals(
            Buffer.from(originalPair)
        )
    ) {
        throw new Error(
            "Main save and backup save do not match."
        );
    }

    currentStage = "Finding collectible definitions";

    const category = COLLECTIBLES.find(
        x => x.key === key

    );

    //console log
    console.error("REQUESTED CATEGORY:", key);
    console.error("MATCHED CATEGORY:", category?.label || "NOT FOUND");

    if (!category) {
        throw new Error(
            `Category not found: ${key}`
        );
    }

    currentStage = "Loading save";

    const save = SaveFile.load(original);

    currentStage = "Applying collectible changes";

    const updated = save.setEntriesState(
        category.tags.map(x => x.tag),
        category.stateValue
    );

    currentStage = "Generating edited save";

    const edited = save.toBytes();

    currentStage = "Validating edited save";

    const check = SaveFile.load(edited);

    const expectedTags = new Set(
        category.tags.map(x => x.tag)
    );

    const found = check.enumArrayEntries().filter(
        x => expectedTags.has(x.tag)
    );

    const correct = found.filter(
        x => x.state === category.stateValue
    ).length;


    // ======================================
    // COLLECTIBLE MISMATCH DIAGNOSTICS
    // ======================================

    const mismatches = found
        .filter(
            x => x.state !== category.stateValue
        )
        .map(x => ({
            tag: x.tag,
            actualState: x.state,
            expectedState: category.stateValue
        }));

    console.error(
        JSON.stringify(
            {
                category: category.label,
                expectedState: category.stateValue,
                totalEntries: found.length,
                correctEntries: correct,
                mismatches,
                updated
            },
            null,
            2
        )
    );


    // ======================================
    // VALIDATION
    // ======================================

    if (
        found.length !== category.counter ||
        correct !== category.counter
    ) {
        throw new Error(
            `Validation failed: ${found.length}/${category.counter} ` +
            `entries, ${correct} correct states. ` +
            `${mismatches.length} mismatches detected.`
        );
    }


    // ======================================
    // BACKUPS
    // ======================================

    currentStage = "Creating original backups";

    const now = new Date();

    const stamp =
        now.getFullYear() +
        String(now.getMonth() + 1).padStart(2, "0") +
        String(now.getDate()).padStart(2, "0") +
        "-" +
        String(now.getHours()).padStart(2, "0") +
        String(now.getMinutes()).padStart(2, "0") +
        String(now.getSeconds()).padStart(2, "0");

    const backupMain = path.join(
        SAVE_DIR,
        `SaveSlot_0_TT.original-${stamp}.sav`
    );

    const backupPair = path.join(
        SAVE_DIR,
        `BackupCopy_SaveSlot_0_TT.original-${stamp}.sav`
    );

    copyFileSync(mainPath, backupMain);
    copyFileSync(pairPath, backupPair);


    // ======================================
    // WRITE EDITED SAVE
    // ======================================

    currentStage = "Writing edited save files";

    let mainWritten = false;

    try {

        writeFileSync(mainPath, edited);
        mainWritten = true;

        writeFileSync(pairPath, edited);

    } catch (error) {

        if (mainWritten) {
            writeFileSync(mainPath, original);
        }

        writeFileSync(pairPath, originalPair);

        throw error;
    }

    currentStage = "Completed";

    console.log(
        JSON.stringify(
            {
                success: true,
                category: category.label,
                verifiedByDeveloper: category.verified,
                expected: category.counter,
                updated,
                validatedEntries: found.length,
                correctStates: correct,
                saveFolderDetected: true,
                saveDirectory: SAVE_DIR,
                backupMain,
                backupPair
            },
            null,
            2
        )
    );
}


// ==========================================
// RUN
// ==========================================


try {
    const command = process.argv[2];
    if (command === "ScanProgress") {
        scanCollectibleProgress();
    } else if (command === "ScanCurrency") {
        scanCurrencyFields();
    } else if (command === "SetWayneTechWallet") {
        setWayneTechWallet();
    } else {
        main();
    }

} catch (error) {
    console.error(error.stack || error);
    process.exitCode = 1;
}
