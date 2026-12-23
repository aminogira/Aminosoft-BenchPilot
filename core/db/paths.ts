import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Resolve the platform-specific SQLite database path:
 * - Windows: %APPDATA%\BenchPilot\data.db
 * - Linux / macOS: ~/.benchpilot/data.db
 */
export function resolveDbPath(customPath?: string): string {
  if (customPath) {
    return customPath;
  }

  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'BenchPilot', 'data.db');
  }

  return path.join(os.homedir(), '.benchpilot', 'data.db');
}

/**
 * Ensure the parent directory of the SQLite database exists.
 */
export function ensureDbDirectory(dbPath: string): void {
  if (dbPath === ':memory:') {
    return;
  }
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}
