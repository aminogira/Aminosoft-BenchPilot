# BenchPilot

A simple, standalone, open-source desktop workspace for **Linux** and **Windows** to organize projects, AI tool-to-account matrices, to-dos, and next project ideas — with **no login**, **no encryption**, **no external database server**, and a built-in **SQLite** database.

---

## Features

- **Projects**: Create, edit, delete, search, duplicate setup (copies the project and its full AI Tool Matrix), and export/import full JSON backups.
- **AI Tool Matrix per Project**: Map each role (`role_label`), AI tool (`tool_name`), account (`account_label`), and notes with **one-click copy** (per row or full matrix).
  - Includes **reusable Account Presets** so you never have to retype account labels.
  - Seeds a sample project **"Artha"** on first launch when the database is empty:
    - `Design` → `Gemini` (`aminogira` account)
    - `Marketing Photo` → `Gemini` (`kanishka` account)
    - `Marketing Video` → `Flow` (`aminosoft` account)
    - `Development` → `Antigravity` (`aminogira` account)
    - `Code Review` → `GitHub Copilot` (`bandara` account)
- **To-Do List**: Global to-dos and per-project to-dos with priority levels (`low`, `medium`, `high`), toggle done, and delete.
- **Next Project Ideas**: Capture ideas with title, summary, and tags, and click **Promote to Project** to convert an idea directly into an active project.
- **Clean UI**: Dark and light mode support, left sidebar navigation, card grid, and zero clutter.

---

## Local SQLite Database Path

BenchPilot automatically creates the database directory and tables on startup:

- **Linux**: `~/.benchpilot/data.db`
- **Windows**: `%APPDATA%\BenchPilot\data.db`

No external database server is required. You can back up your data anytime using **Export** in the sidebar (writes a portable `.json` file) or by copying `data.db` directly.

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

### Prerequisites

- **Node.js** 20+ (tested with Node 22/24)
- Native build toolchain for `better-sqlite3` (`python3`, `make`, `g++` on Linux; Visual Studio Build Tools on Windows)

### Install & Run

```bash
npm install
npm run rebuild:electron
npm run dev
```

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
