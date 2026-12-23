import Database from 'better-sqlite3';
import { ensureDbDirectory, resolveDbPath } from './paths';
import { initializeSchema } from './schema';
import { sanitizeLegacySeedData, seedInitialData } from './seed';

let dbInstance: Database.Database | null = null;
let activeDbPath: string | null = null;

export interface InitDatabaseOptions {
  dbPath?: string;
  skipSeed?: boolean;
}

export function initDatabase(options: InitDatabaseOptions = {}): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = resolveDbPath(options.dbPath);
  ensureDbDirectory(dbPath);

  const db = new Database(dbPath);
  initializeSchema(db);

  if (!options.skipSeed) {
    seedInitialData(db);
    sanitizeLegacySeedData(db);
  }

  dbInstance = db;
  activeDbPath = dbPath;
  return db;
}

export function getDatabase(): Database.Database {
  if (!dbInstance) {
    return initDatabase();
  }
  return dbInstance;
}

export function getActiveDbPath(): string {
  return activeDbPath ?? resolveDbPath();
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    activeDbPath = null;
  }
}
