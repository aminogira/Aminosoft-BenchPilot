import type Database from 'better-sqlite3';

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  client_name TEXT NOT NULL DEFAULT '',
  client_contact TEXT NOT NULL DEFAULT '',
  client_notes TEXT NOT NULL DEFAULT '',
  domain_owner TEXT NOT NULL DEFAULT '',
  hosting_owner TEXT NOT NULL DEFAULT '',
  repo_owner TEXT NOT NULL DEFAULT '',
  overview_notes TEXT NOT NULL DEFAULT '',
  prompts_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tool_matrix (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL,
  role_label TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  account_label TEXT NOT NULL,
  renewal_date TEXT NULL,
  notes TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS account_presets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL UNIQUE,
  provider_hint TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS todos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NULL,
  title TEXT NOT NULL,
  is_done INTEGER NOT NULL DEFAULT 0 CHECK (is_done IN (0, 1)),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS project_ideas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  references_text TEXT NOT NULL DEFAULT '',
  prompt_notes TEXT NOT NULL DEFAULT '',
  prompts_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vault_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NULL,
  scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'project', 'personal')),
  category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('hosting', 'email', 'social', 'ai', 'api_key', 'test_user', 'database', 'domain', 'other')),
  environment TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL,
  service_name TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL DEFAULT '',
  secret_value TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  renewal_date TEXT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_tool_matrix_project_id ON tool_matrix(project_id);
CREATE INDEX IF NOT EXISTS idx_todos_project_id ON todos(project_id);
CREATE INDEX IF NOT EXISTS idx_vault_entries_project_id ON vault_entries(project_id);
CREATE INDEX IF NOT EXISTS idx_vault_entries_scope ON vault_entries(scope);
`;

function ensureColumn(
  db: Database.Database,
  table: string,
  column: string,
  definition: string
): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function initializeSchema(db: Database.Database): void {
  db.exec(SCHEMA_SQL);

  // Idempotent migrations for existing local SQLite databases
  ensureColumn(db, 'projects', 'client_name', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'client_contact', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'client_notes', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'domain_owner', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'hosting_owner', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'repo_owner', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'overview_notes', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'projects', 'prompts_json', "TEXT NOT NULL DEFAULT '[]'");

  ensureColumn(db, 'tool_matrix', 'renewal_date', 'TEXT NULL');

  ensureColumn(db, 'project_ideas', 'details', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'project_ideas', 'references_text', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'project_ideas', 'prompt_notes', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'project_ideas', 'prompts_json', "TEXT NOT NULL DEFAULT '[]'");

  // Migrate vault_entries CHECK constraints for existing databases to allow 'personal' scope and 'social'/'ai' categories
  const vaultTable = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'vault_entries'")
    .get() as { sql?: string } | undefined;
  if (
    vaultTable?.sql &&
    (!vaultTable.sql.includes("'personal'") ||
      !vaultTable.sql.includes("'social'") ||
      !vaultTable.sql.includes("'ai'"))
  ) {
    db.pragma('foreign_keys = OFF');
    db.transaction(() => {
      db.exec(`
        CREATE TABLE vault_entries_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          project_id INTEGER NULL,
          scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'project', 'personal')),
          category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('hosting', 'email', 'social', 'ai', 'api_key', 'test_user', 'database', 'domain', 'other')),
          environment TEXT NOT NULL DEFAULT '',
          label TEXT NOT NULL,
          service_name TEXT NOT NULL DEFAULT '',
          username TEXT NOT NULL DEFAULT '',
          secret_value TEXT NOT NULL DEFAULT '',
          url TEXT NOT NULL DEFAULT '',
          renewal_date TEXT NULL,
          notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
        );
        INSERT INTO vault_entries_new (
          id, project_id, scope, category, environment, label, service_name,
          username, secret_value, url, renewal_date, notes, created_at, updated_at
        )
        SELECT
          id, project_id, scope, category, environment, label, service_name,
          username, secret_value, url, renewal_date, notes, created_at, updated_at
        FROM vault_entries;
        DROP TABLE vault_entries;
        ALTER TABLE vault_entries_new RENAME TO vault_entries;
        CREATE INDEX IF NOT EXISTS idx_vault_entries_project_id ON vault_entries(project_id);
        CREATE INDEX IF NOT EXISTS idx_vault_entries_scope ON vault_entries(scope);
      `);
    })();
    db.pragma('foreign_keys = ON');
  }
}
