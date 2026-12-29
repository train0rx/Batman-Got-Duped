# 🦇 Batman Got Duped

A save editor and trainer for **LEGO Batman: Legacy of the Dark Knight**. Edit your save file, manage in-game currencies, and unlock collectibles.

> **Note:** The compiled version included in the GitHub release may be outdated. Check the latest source code for the newest features and fixes.

## 📸 Screenshots

### Python Trainer

![Batman Got Duped Trainer](docs/screenshots/trainer-screenshot.png)

### Web Save Editor

![TT Save Editor](docs/screenshots/web-editor.png)

## ✨ Features

- **Studs Editor** — edit your in-game Studs balance.
- **WayneTech Chips Editor** — manually edit your WayneTech Chips wallet.
- **Collectible Unlocker** — manage collectible and progression entries.
- **Automatic Backups** — create backups before editing save files.
- **Save Verification** — verify edited wallet values and save data.
- **Save Editing** — edit the game's `SaveSlot_0_TT.sav` save file.
- **Python GUI** — desktop trainer interface.
- **Web Editor** — browser-based save editor.

## 🧰 Built With

- Python
- CustomTkinter
- TypeScript
- Node.js
- Vite
- pnpm

## 📋 Requirements

- Windows
- Python
- Node.js
- pnpm

## 🚀 Development Setup

Install dependencies:

```powershell
pnpm install
```

Build the save editor core:

```powershell
pnpm.cmd --filter @tt-save/core build
```

## 🧪 Tests

Run the core test suite:

```powershell
pnpm.cmd -C packages/core test
```

Run the core type check:

```powershell
pnpm.cmd -C packages/core typecheck
```

## 💾 Save File

The game save file used by this project is:

```text
SaveSlot_0_TT.sav
```

Always keep a backup of your original save before making changes.

## ⚠️ Disclaimer

This is an unofficial fan-made project and is not affiliated with, endorsed by, or associated with Warner Bros. Games, TT Games, or the LEGO Group.

Use this tool at your own risk. Incorrectly modified save data may cause lost or corrupted progress.

## 📄 License

See the repository's license file for license details.