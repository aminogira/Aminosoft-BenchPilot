# Installing Aminosoft BenchPilot on Linux Mint

This guide covers installing **Aminosoft BenchPilot** on **Linux Mint** (Cinnamon, MATE, or Xfce) either from a prebuilt release package (`.deb` or `.AppImage`) or by building from source.

---

## 1. Prerequisites & Checkpoints

### System Packages (Both Paths)

Update your package index and install `sqlite3` (optional, for inspecting the database from terminal) plus `libfuse2` / `libfuse2t64` (needed only if you run `.AppImage` files on Linux Mint 21/22):

```bash
sudo apt update
sudo apt install -y sqlite3
```

If you plan to use the `.AppImage` build:
- **Linux Mint 21.x**:
  ```bash
  sudo apt install -y libfuse2
  ```
- **Linux Mint 22.x**:
  ```bash
  sudo apt install -y libfuse2t64
  ```

### Additional Build Tools (Source Build Only)

If you are building from source (Option B), you also need **Node.js 20+** (tested on Node 22/24), `npm`, and the native build toolchain for `better-sqlite3`:

```bash
sudo apt install -y build-essential python3 make g++
```

### Verification Checkpoint

Run these commands to confirm your environment before continuing:

```bash
node -v
npm -v
python3 --version
make --version | head -n 1
g++ --version | head -n 1
```

Expected output (versions may be newer):
- `node -v` → `v20.x.x`, `v22.x.x`, or `v24.x.x`
- `npm -v` → `10.x.x` or `11.x.x`
- `python3 --version` → `Python 3.10+`
- `make --version` → `GNU Make ...`
- `g++ --version` → `g++ (...) ...`

---

## 2. Installation Paths

### Option A: Install from a Prebuilt Release Artifact

Download the Linux installer from the GitHub **Releases** page (built by `.github/workflows/release.yml` into `release/`):
- **`.deb` package** (recommended for Linux Mint — integrates directly with `apt` and the Cinnamon/MATE/Xfce application menu)
- **`.AppImage` binary** (portable single-file executable)

#### A1. Install via `.deb` (Recommended)

From the folder where you downloaded the `.deb` file:

```bash
sudo apt install -y ./Aminosoft*.deb ./benchpilot*.deb 2>/dev/null || sudo apt install -y ./*.deb
```

> Note: `packaging/electron-builder.yml` sets `executableName: benchpilot` and `desktop.entry.Name: Aminosoft BenchPilot`, so the `.deb` installs the `benchpilot` command and registers **Aminosoft BenchPilot** in the **Accessories / Utility** application menu with the custom icon from `packaging/icons/`.

Verify the installation, desktop entry, and icon cache:

```bash
which benchpilot
cat /usr/share/applications/benchpilot.desktop
ls -la /usr/share/icons/hicolor/*/apps/benchpilot.png
```

If Cinnamon/MATE still shows a generic gear icon after installing or upgrading, refresh the icon cache and desktop database:

```bash
sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor
sudo update-desktop-database /usr/share/applications
```

You can also verify the running window's X11 class matches `StartupWMClass=benchpilot` by launching `benchpilot` and running:

```bash
xprop | grep WM_CLASS
```

Launch from the terminal or open your **Menu → Accessories → Aminosoft BenchPilot**:

```bash
benchpilot
```

#### A2. Run via `.AppImage`

Make the downloaded `.AppImage` executable and run it:

```bash
chmod +x ./*BenchPilot*.AppImage
./*BenchPilot*.AppImage
```

*(Optional)* If you want `.AppImage` files to appear in your Linux Mint application menu automatically, consider installing **AppImageLauncher** or creating a `.desktop` file pointing to the `.AppImage` path.

---

### Option B: Build and Run from Source

Clone or open the repository at `~/Projects/Aminosoft-BenchPilot`:

```bash
cd ~/Projects/Aminosoft-BenchPilot
```

#### 1. Clean Install (Ensuring Electron Binary Downloads)

```bash
rm -rf node_modules package-lock.json
NODE_OPTIONS=--dns-result-order=ipv4first npm install --foreground-scripts
```

Verify Electron's binary was downloaded:

```bash
ls -lh node_modules/electron/dist/electron
npx cross-env ELECTRON_RUN_AS_NODE= npx electron --version
```

Expected output:
- `node_modules/electron/dist/electron` exists (~180 MB executable)
- `npx electron --version` prints `v34.5.8` (or the installed Electron 34.x version)

#### 2. Rebuild Native `better-sqlite3` for Electron

```bash
npm run rebuild:electron
```

Expected output:
- `✔ Rebuild Complete`

#### 3. Launch in Development Mode

```bash
npm run dev
```

This starts the Vite dev server (`http://localhost:5173`), compiles `tsconfig.electron.json` to `dist-electron/`, clears `ELECTRON_RUN_AS_NODE`, and opens the **Aminosoft BenchPilot** desktop window.

#### 4. Package Linux Installers Locally (`.AppImage` and `.deb`)

To build production installers into `release/`:

```bash
npm run dist:linux
```

Verify the generated artifacts:

```bash
ls -lh release/*.AppImage release/*.deb
```

You can then install the generated `.deb` on your Linux Mint system:

```bash
sudo apt install -y ./release/*.deb
```

---

## 3. Upgrading from a Previous Version

Follow these steps when upgrading Aminosoft BenchPilot on Linux Mint (whether you previously installed a `.deb` package or a manual `.AppImage` under `/opt/Aminosoft-BenchPilot/`). Your SQLite data in `~/.benchpilot/` is preserved across upgrades.

### Step 1: Close BenchPilot & Back Up Your SQLite Database

Close any running BenchPilot window first so SQLite checkpoints its Write-Ahead Log (`-wal` / `-shm`):

```bash
pkill -f benchpilot || true
```

Back up `~/.benchpilot/data.db` along with any WAL/SHM/journal files (`data.db-wal`, `data.db-shm`, `data.db-journal`) into a timestamped backup directory:

```bash
BACKUP_DIR="$HOME/.benchpilot-backups/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"
cp -a ~/.benchpilot/data.db* "$BACKUP_DIR/"
ls -la "$BACKUP_DIR"
```

### Step 2: Remove Any Previous Installation & Conflicting Menu Entries

Remove any previously installed `.deb` package (this does **not** touch `~/.benchpilot/`):

```bash
sudo apt remove -y benchpilot || true
```

Remove any legacy manual AppImage installation or conflicting `.desktop` / icon files that would otherwise create duplicate menu entries:

```bash
sudo rm -rf /opt/Aminosoft-BenchPilot
sudo rm -f /usr/share/applications/aminosoft-benchpilot.desktop
sudo rm -f /usr/share/applications/*benchpilot*.desktop
sudo rm -f /usr/share/icons/hicolor/*/apps/*benchpilot*.png
rm -f ~/.local/share/applications/*benchpilot*.desktop ~/.local/share/applications/appimagekit_*BenchPilot*.desktop
```

### Step 3: Build & Install the New Version

From your repository directory (`~/Projects/Aminosoft-BenchPilot`):

```bash
cd ~/Projects/Aminosoft-BenchPilot
npm run rebuild:electron
npm run dist:linux
```

Install the newly built `.deb` package (recommended):

```bash
sudo apt install -y ./release/benchpilot_*.deb
```

*(Optional `.AppImage` fallback if you prefer not to install the `.deb`)*:

```bash
chmod +x ./release/"Aminosoft BenchPilot-"*.AppImage
./release/"Aminosoft BenchPilot-"*.AppImage
```

### Step 4: Refresh Desktop & Icon Caches

`packaging/linux/after-install.sh` runs these automatically during `.deb` installation, but running them explicitly ensures Cinnamon/MATE/Xfce picks up the updated `.desktop` entry and icons immediately:

```bash
sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor
sudo update-desktop-database /usr/share/applications
```

### Step 5: Post-Upgrade Verification Checklist

Launch BenchPilot from your terminal (`benchpilot`) or **Menu → Accessories → Aminosoft BenchPilot** and verify:

1. **Schema Migrations & Data Integrity**: Existing projects, tool matrix rows, vault entries, to-dos, and ideas load cleanly (`initializeSchema()` runs idempotent `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE ... ADD COLUMN` migrations automatically on first launch).
2. **Version Check**: Open **Help → About Aminosoft BenchPilot** and confirm the expected version (`0.1.0` or newer) is displayed.
3. **Theme Persistence**: Confirm your previously selected theme (Light, Dark, or System) from **Settings** is preserved across restart.
4. **Usage Guide**: Open **Help → Usage Guide** and confirm the in-app guide modal renders cleanly.
5. **Taskbar & Menu Icon**: Confirm the panel/taskbar, Alt+Tab switcher, and application menu show a single **Aminosoft BenchPilot** entry with the custom icon (no generic gear icon and no duplicate launcher).

---

## 4. First-Run & Database Notes

### Local SQLite Database Location

On Linux, Aminosoft BenchPilot stores its SQLite database at:

```text
~/.benchpilot/data.db
```

Tables (`projects`, `tool_matrix`, `account_presets`, `todos`, `project_ideas`) are auto-created on first launch, and a clearly labeled **"Sample Project"** plus default presets (`Personal`, `Office`, `Sample`, `Team`, `Client`) are seeded when the database is empty.

Verify the database file and tables after launching the app once:

```bash
ls -lh ~/.benchpilot/data.db
sqlite3 ~/.benchpilot/data.db ".tables"
```

Expected output:
```text
account_presets  project_ideas    projects         todos            tool_matrix
```

### Upgrading from an Older Local Database

- On startup, `sanitizeLegacySeedData()` automatically removes any stale legacy preset labels (`aminogira`, `bandara`, `kanishka`, `aminosoft`) from `account_presets` and ensures the generic presets (`Personal`, `Office`, `Sample`, `Team`, `Client`) are present.
- Your existing projects, tool matrix entries, to-dos, and ideas are preserved.
- If you want to back up first, use **Export** in the app sidebar (saves a `.json` backup) or copy the database file:
  ```bash
  cp ~/.benchpilot/data.db ~/.benchpilot/data.db.bak
  ```
- If you want a completely fresh start with the new `"Sample Project"` seed, close the app and delete `data.db`:
  ```bash
  rm ~/.benchpilot/data.db
  ```

### Post-Launch UI Verification Checklist

1. **Taskbar & Window Icon**: Confirm the panel/taskbar and window switcher show the custom indigo/emerald **Aminosoft BenchPilot** icon (not a generic gear/wheel).
2. **F11 Fullscreen Hint**: Press `F11` (or click **View → Toggle Full Screen**). A non-blocking pill banner (`Press F11 to exit fullscreen`) appears at the top center and fades out after ~3 seconds without stealing focus. Press `F11` again to exit.
3. **Help Menu (2 Items Only)**: Open **Help** in the top menu bar and confirm it contains only:
   - **Usage Guide** — opens an in-app modal rendering `docs/USAGE.md`.
   - **About Aminosoft BenchPilot** — opens the About modal with version, MIT open-source note, and clickable `https://aminosoftglobal.com/` link.

---

## 5. Troubleshooting (Linux Mint)

### `Error: Electron failed to install correctly, please delete node_modules/electron and try installing again`
Electron's `postinstall` script (`node install.js`) was skipped or interrupted. Fix it with:

```bash
rm -rf node_modules/electron
NODE_OPTIONS=--dns-result-order=ipv4first npm install --foreground-scripts
npm run rebuild:electron
```

### `ETIMEDOUT` or `TAR_ENTRY_ERROR` During `npm install`
Node.js can time out on IPv6 connections to GitHub Release assets, or leave partial directories in `node_modules/`. Clean and retry with IPv4-first DNS (or an Electron mirror if needed):

```bash
rm -rf node_modules package-lock.json
NODE_OPTIONS=--dns-result-order=ipv4first npm install --foreground-scripts
```

If GitHub Releases is blocked or throttled on your network:

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install --foreground-scripts
```

### `better-sqlite3` ABI Mismatch (`NODE_MODULE_VERSION` Error)
`npm test` (`vitest`) runs on system Node, while `npm run dev` runs on Electron:
- Before running `npm run dev` or `npm run dist:linux`:
  ```bash
  npm run rebuild:electron
  ```
- Before running `npm test`:
  ```bash
  npm rebuild better-sqlite3
  ```

### AppImage Fails to Launch (`dlopen(): error loading libfuse.so.2` or Sandbox Error)
1. Install FUSE (`libfuse2` on Mint 21, `libfuse2t64` on Mint 22).
2. If your kernel restricts unprivileged user namespaces for Chromium's sandbox, run with `--no-sandbox` as a fallback:
   ```bash
   ./*BenchPilot*.AppImage --no-sandbox
   ```

### `.deb` Dependency Errors
If `dpkg -i` was used instead of `apt install`, fix missing dependencies with:

```bash
sudo apt --fix-broken install -y
```
