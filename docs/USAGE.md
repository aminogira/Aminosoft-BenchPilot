# Aminosoft BenchPilot — Usage Guide

Aminosoft BenchPilot is a standalone, offline-first desktop workspace backed by a local SQLite database. There is no login, no cloud sync, and no external database server required.

## Core Workflows

### 1. Projects & AI Tool Matrix
- **Projects**: Create projects, track their status (`Active`, `Paused`, `Archived`), search by name or description, and use **Duplicate Setup** to clone a project along with its entire AI Tool Matrix.
- **AI Tool Matrix**: Open any project to map each workflow role (for example, `Design`, `Development`, `Code Review`) to an AI tool and account label, plus optional notes.
- **One-Click Copy**: Click **Copy** on any row to copy that role/tool/account entry, or **Copy Matrix** to copy the full project matrix to your clipboard.

### 2. Account Presets
- Open **Account Presets** in the left sidebar to maintain reusable account labels (such as `Personal`, `Office`, `Sample`, `Team`, `Client`).
- When adding or editing a row in a project's AI Tool Matrix, click any preset chip to fill in the account label without retyping.

### 3. To-Do List
- Track **Global** tasks (not tied to a project) or **Project** tasks with `Low`, `Medium`, or `High` priority.
- Filter tasks by **All Tasks**, **Global Only**, or **By Project**, or manage a project's tasks directly inside its detail view.

### 4. Next Ideas
- Capture future project concepts with a title, summary, and comma-separated tags.
- Click **Promote to Project** to convert an idea directly into an active project.

### 5. JSON Backup (Export / Import)
- Use **Export** in the sidebar to save a portable `.json` snapshot of all projects, tool matrices, presets, to-dos, and ideas.
- Use **Import** in the sidebar to merge a `.json` backup into your current workspace.

## Keyboard Shortcuts & Tips
- **F11**: Toggle fullscreen mode (`View → Toggle Full Screen`). Press **F11** again anytime to exit.
- **Theme**: Switch between Light and Dark mode at the bottom of the left sidebar.
- **Database Location**: Shown at the bottom of the sidebar (`~/.benchpilot/data.db` on Linux, `%APPDATA%\BenchPilot\data.db` on Windows).
