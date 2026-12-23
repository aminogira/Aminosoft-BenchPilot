# Aminosoft BenchPilot

A simple, standalone, open-source desktop workspace for **Linux** and **Windows** to organize projects, AI tool-to-account matrices, to-dos, and next project ideas — with **no login**, **no encryption**, **no external database server**, and a built-in **SQLite** database.

---

## Features

- **Projects**: Create, edit, delete, search, duplicate setup (copies the project and its full AI Tool Matrix), and export/import full JSON backups.
- **AI Tool Matrix per Project**: Map each role (`role_label`), AI tool (`tool_name`), account (`account_label`), and notes with **one-click copy** (per row or full matrix).
  - Includes **reusable Account Presets** (`Personal`, `Office`, `Sample`, `Team`, `Client`, plus custom presets) so you never have to retype account labels.
  - Seeds a clearly labeled **"Sample Project"** on first launch when the database is empty.
- **To-Do List**: Global to-dos and per-project to-dos with priority levels (`low`, `medium`, `high`), toggle done, and delete.
- **Next Project Ideas**: Capture ideas with title, summary, and tags, and click **Promote to Project** to convert an idea directly into an active project.
- **Clean UI & In-App Help**: Dark and light mode support, left sidebar navigation, card grid, non-blocking `F11` fullscreen hint, and an in-app Usage Guide ([`docs/USAGE.md`](docs/USAGE.md)).

---

## Local SQLite Database Path

Aminosoft BenchPilot automatically creates the database directory and tables on startup (preserving existing paths):

- **Linux**: `~/.benchpilot/data.db`
- **Windows**: `%APPDATA%\BenchPilot\data.db`

No external database server is required. You can back up your data anytime using **Export** in the sidebar (writes a portable `.json` file) or by copying `data.db` directly.

### Resetting or Regenerating the Local Seed Database

On startup, Aminosoft BenchPilot automatically removes any stale legacy preset labels from existing local databases and ensures default generic presets (`Personal`, `Office`, `Sample`, `Team`, `Client`) are available. If you want to completely reset your local database and regenerate the fresh first-run sample data, close the app and delete `data.db`:

- **Linux**: `rm ~/.benchpilot/data.db`
- **Windows (PowerShell)**: `Remove-Item "$env:APPDATA\BenchPilot\data.db"`

---

## Tech Stack & Project Structure

- **Electron** + **React** + **TypeScript** + **Tailwind CSS** + **better-sqlite3**

```text
├── core/
│   ├── db/             # Platform DB path resolution, SQLite schema, first-run seed
│   ├── repositories/   # Typed SQLite data access (projects, toolMatrix, presets, todos, ideas, backup)
│   └── types/          # Shared TypeScript interfaces for main, preload, and renderer
├── electron/
│   ├── ipc/            # IPC handlers bridging renderer calls to core repositories
│   ├── main.ts         # Electron main process & window lifecycle
│   └── preload.ts      # Context-isolated window.benchpilot API
├── app/
│   ├── components/     # Sidebar, modals, toast notifications
│   ├── pages/          # Projects, To-Do List, Next Ideas, Account Presets
│   └── App.tsx         # Root layout and theme state
├── packaging/
│   └── electron-builder.yml
└── .github/workflows/
    └── release.yml     # Automated Linux & Windows builds on v* tag push
```

---

## Development Setup

For a complete step-by-step Linux Mint guide (`.deb`, `.AppImage`, source build, and troubleshooting), see [`docs/LINUX_MINT_INSTALL.md`](docs/LINUX_MINT_INSTALL.md).

### Prerequisites

- **Node.js** 20+ (tested with Node 22/24)
- Native build toolchain for `better-sqlite3` (`python3`, `make`, `g++` on Linux; Visual Studio Build Tools on Windows)

### Install & Run

```bash
npm install
npm run rebuild:electron
npm run dev
```

### Troubleshooting Installation & Native Modules

- **Network timeouts (`ETIMEDOUT`) during `npm install`**: Node.js can stall on IPv6 when fetching Electron binaries from GitHub. Force IPv4-first DNS resolution or use an Electron mirror:
  ```bash
  NODE_OPTIONS=--dns-result-order=ipv4first npm install --foreground-scripts
  # Optional mirror fallback if GitHub Releases is slow or blocked:
  # ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install
  ```
- **Corrupted or skipped Electron binary (`Error: Electron failed to install correctly`)**: Delete `node_modules/electron` (or `node_modules`) and run a clean install without `ELECTRON_SKIP_BINARY_DOWNLOAD=1`, then run `npm run rebuild:electron`.
- **`better-sqlite3` ABI mismatch between Node (`npm test`) and Electron (`npm run dev`)**:
  - For Electron (`npm run dev` / `npm run dist:*`), run `npm run rebuild:electron`.
  - For Node (`npm test`), run `npm rebuild better-sqlite3`.
- **Launching from an Electron-based IDE terminal**: `npm run dev` clears `ELECTRON_RUN_AS_NODE=` via `cross-env` so Electron opens as a desktop window instead of running in Node mode.

### Typecheck, Tests & Production Build

```bash
npm run typecheck
npm test
npm run build
```

---

## Installers & Distribution Options

### Option A: Download Prebuilt Installers from GitHub Releases (Recommended)

This repository includes [`.github/workflows/release.yml`](.github/workflows/release.yml), which automatically builds Windows (`.exe` NSIS) and Linux (`.AppImage` and `.deb`) installers whenever a version tag is pushed:

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions compiles the app on `ubuntu-latest` and `windows-latest` and attaches the binaries directly to the GitHub Release. End users can download the installer from the **Releases** page without bloating the Git repository.

### Option B: Committing Installers Directly to Git (Caveats)

If you build locally (`npm run dist:linux` or `npm run dist:win`) and want to commit installers from `release/` directly into a Git repo:

- **File size limits**: Electron + Chromium bundles are typically **80–150 MB per installer**. GitHub warns on files over **50 MB** and blocks pushes containing files over **100 MB** unless **Git LFS** is configured.
- **Repository bloat**: Binary installers cannot be delta-compressed effectively, which slows down `git clone` for contributors over time.
- If you still prefer committed binaries, track `*.exe`, `*.AppImage`, and `*.deb` with `git lfs track` before committing, or prefer **Option A (GitHub Releases)**.
