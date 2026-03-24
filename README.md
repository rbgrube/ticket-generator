# Ticket Barcode Generator

A native desktop app for generating print-ready ticket sheets with unique Code 128
barcodes — 300 DPI, PDF + PNG export, RGBA colors, rotation, gutters, fully offline.

Built with Electron. Works on macOS, Windows, and Linux.

---

## Quick start

**Requirements:** Node.js 18+ (https://nodejs.org)

```bash
# macOS / Linux
./setup.sh

# Windows
setup.bat
```

Then launch:
```bash
npm start
```

That's it. `setup.sh` / `setup.bat` will:
1. Run `npm install` (installs Electron)
2. Run `node install.js` (downloads the two JS libraries into `src/vendor/`)

---

## Manual setup (if setup script fails)

```bash
npm install
node install.js
npm start
```

If `install.js` can't reach the internet, download these files manually
and place them in `src/vendor/`:

| File | URL |
|------|-----|
| `jsbarcode.min.js` | https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js |
| `jspdf.umd.min.js` | https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js |

Then run `npm start`.

---

## Build a distributable

```bash
npm run build:mac     # macOS  → dist/*.dmg + *.zip  (run on macOS)
npm run build:win     # Windows → dist/*Setup.exe + portable  (run on Windows)
npm run build:linux   # Linux  → dist/*.AppImage + *.deb  (run on Linux)
```

> Cross-platform builds work best when run natively on each OS.
> Use GitHub Actions / CI for automated multi-platform releases.

---

## Adding an icon

Place your icon files in `build/`:

| File | Platform |
|------|----------|
| `build/icon.icns` | macOS |
| `build/icon.ico`  | Windows |
| `build/icon.png`  | Linux (512×512 px) |

electron-builder picks them up automatically.

---

## Project layout

```
ticket-app/
├── main.js              ← Electron main process
├── preload.js           ← Context bridge (IPC between renderer + main)
├── package.json         ← Dependencies + electron-builder config
├── install.js           ← Downloads vendor JS libs into src/vendor/
├── setup.sh             ← macOS/Linux one-step setup
├── setup.bat            ← Windows one-step setup
├── src/
│   ├── index.html       ← Entire app UI + logic (self-contained)
│   └── vendor/          ← Created by install.js
│       ├── jsbarcode.min.js
│       └── jspdf.umd.min.js
└── build/
    └── (add icon.icns / icon.ico / icon.png here)
```

---

## Features

- Upload any PNG/JPG ticket template
- Set real-world ticket dimensions in inches
- Position barcode box in inches on the ticket
- RGBA color picker for barcode foreground + background
- 0°/90°/180°/270° rotation
- Show/hide ID text below barcode
- Ticket gutters (horizontal + vertical spacing between tickets)
- Page margin control
- Compact layout — maximizes tickets per page
- 300 DPI native output — no upscaling
- Export individual pages as PNG (native save dialog)
- Export all pages as PDF (native save dialog)
- Works completely offline after setup
- Native app menu with keyboard shortcuts
