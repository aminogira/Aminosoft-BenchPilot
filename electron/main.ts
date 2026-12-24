import fs from 'fs';
import path from 'path';
import { app, BrowserWindow, Menu, nativeImage, nativeTheme, type MenuItemConstructorOptions } from 'electron';
import { closeDatabase, getDatabase, initDatabase } from '../core/db';
import { getTheme } from '../core/repositories/settingsRepo';
import { registerIpcHandlers } from './ipc/registerHandlers';

let mainWindow: BrowserWindow | null = null;

function resolveAppIconPath(): string | undefined {
  const unpackedBase = path.join(process.resourcesPath ?? '', 'app.asar.unpacked/packaging');
  const localBase = path.join(__dirname, '../../packaging');

  const candidates =
    process.platform === 'win32'
      ? [
          path.join(unpackedBase, 'icon.ico'),
          path.join(localBase, 'icon.ico'),
          path.join(localBase, 'icon.png'),
        ]
      : [
          path.join(unpackedBase, 'icons/512x512.png'),
          path.join(unpackedBase, 'icons/256x256.png'),
          path.join(unpackedBase, 'icon.png'),
          path.join(localBase, 'icons/512x512.png'),
          path.join(localBase, 'icons/256x256.png'),
          path.join(localBase, 'icon.png'),
        ];

  return candidates.find((p) => fs.existsSync(p));
}

function buildApplicationMenu(): Menu {
  const template: MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [{ role: 'quit' }],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen', accelerator: 'F11' },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'close' }],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Usage Guide',
          click: () => {
            mainWindow?.webContents.send('app:open-usage');
          },
        },
        {
          label: 'About Aminosoft BenchPilot',
          click: () => {
            mainWindow?.webContents.send('app:open-about');
          },
        },
      ],
    },
  ];

  return Menu.buildFromTemplate(template);
}

function createWindow(): void {
  const iconPath = resolveAppIconPath();
  const iconImage = iconPath ? nativeImage.createFromPath(iconPath) : undefined;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'Aminosoft BenchPilot',
    icon: iconImage && !iconImage.isEmpty() ? iconImage : iconPath,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.on('enter-full-screen', () => {
    mainWindow?.webContents.send('app:fullscreen-changed', true);
  });

  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('app:fullscreen-changed', false);
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.setName('Aminosoft BenchPilot');
if (process.platform === 'linux') {
  process.env.CHROME_DESKTOP = 'benchpilot.desktop';
}

app.whenReady().then(() => {
  initDatabase();
  const savedTheme = getTheme(getDatabase());
  if (savedTheme) {
    nativeTheme.themeSource = savedTheme;
  }
  registerIpcHandlers();
  Menu.setApplicationMenu(buildApplicationMenu());
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  closeDatabase();
});
