import type Database from 'better-sqlite3';
import type {
  CreateVaultEntryInput,
  UpcomingRenewal,
  UpdateVaultEntryInput,
  VaultCategory,
  VaultEntry,
  VaultFilter,
  VaultScope,
} from '../types/models';

const VAULT_SELECT = `
  SELECT
    v.id,
    v.project_id,
    p.name AS project_name,
    v.scope,
    v.category,
    v.environment,
    v.label,
    v.service_name,
    v.username,
    v.secret_value,
    v.url,
    v.renewal_date,
    v.notes,
    v.created_at,
    v.updated_at
  FROM vault_entries v
  LEFT JOIN projects p ON p.id = v.project_id
`;

function normalizeRenewalDate(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export function listVaultEntries(db: Database.Database, filter?: VaultFilter): VaultEntry[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filter?.scope && filter.scope !== 'all') {
    conditions.push('v.scope = ?');
    params.push(filter.scope);
  }
  if (filter?.projectId !== undefined) {
    conditions.push('v.project_id = ?');
    params.push(filter.projectId);
  }
  if (filter?.category && filter.category !== 'all') {
    conditions.push('v.category = ?');
    params.push(filter.category);
  }
  if (filter?.search?.trim()) {
    const pattern = `%${filter.search.trim()}%`;
    conditions.push(
      '(v.label LIKE ? OR v.service_name LIKE ? OR v.username LIKE ? OR v.environment LIKE ? OR v.notes LIKE ?)'
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(`${VAULT_SELECT} ${where} ORDER BY v.scope ASC, v.updated_at DESC, v.id DESC`)
    .all(...params) as VaultEntry[];
}

export function createVaultEntry(
  db: Database.Database,
  input: CreateVaultEntryInput
): VaultEntry {
  const label = input.label.trim();
  if (!label) {
    throw new Error('Credential label is required.');
  }
  const scope: VaultScope =
    input.scope === 'project'
      ? 'project'
      : input.scope === 'personal'
        ? 'personal'
        : 'global';
  const projectId = scope === 'project' ? input.project_id ?? null : null;
  if (scope === 'project' && projectId === null) {
    throw new Error('Project is required for project-scoped credentials.');
  }

  const category: VaultCategory = input.category ?? 'other';
  const result = db
    .prepare(
      `INSERT INTO vault_entries (
        project_id, scope, category, environment, label, service_name,
        username, secret_value, url, renewal_date, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      projectId,
      scope,
      category,
      (input.environment ?? '').trim(),
      label,
      (input.service_name ?? '').trim(),
      (input.username ?? '').trim(),
      input.secret_value ?? '',
      (input.url ?? '').trim(),
      normalizeRenewalDate(input.renewal_date),
      (input.notes ?? '').trim()
    );

  return db
    .prepare(`${VAULT_SELECT} WHERE v.id = ?`)
    .get(Number(result.lastInsertRowid)) as VaultEntry;
}

export function updateVaultEntry(
  db: Database.Database,
  id: number,
  input: UpdateVaultEntryInput
): VaultEntry {
  const existing = db
    .prepare(`${VAULT_SELECT} WHERE v.id = ?`)
    .get(id) as VaultEntry | undefined;
  if (!existing) {
    throw new Error(`Vault entry ${id} not found.`);
  }

  const label = input.label !== undefined ? input.label.trim() : existing.label;
  if (!label) {
    throw new Error('Credential label cannot be empty.');
  }

  const scope: VaultScope = input.scope ?? existing.scope;
  const projectId =
    scope === 'project'
      ? input.project_id !== undefined
        ? input.project_id
        : existing.project_id
      : null;
  if (scope === 'project' && projectId === null) {
    throw new Error('Project is required for project-scoped credentials.');
  }

  db.prepare(
    `UPDATE vault_entries
     SET project_id = ?,
         scope = ?,
         category = ?,
         environment = ?,
         label = ?,
         service_name = ?,
         username = ?,
         secret_value = ?,
         url = ?,
         renewal_date = ?,
         notes = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    projectId,
    scope,
    input.category ?? existing.category,
    input.environment !== undefined ? input.environment.trim() : existing.environment,
    label,
    input.service_name !== undefined ? input.service_name.trim() : existing.service_name,
    input.username !== undefined ? input.username.trim() : existing.username,
    input.secret_value !== undefined ? input.secret_value : existing.secret_value,
    input.url !== undefined ? input.url.trim() : existing.url,
    input.renewal_date !== undefined
      ? normalizeRenewalDate(input.renewal_date)
      : existing.renewal_date,
    input.notes !== undefined ? input.notes.trim() : existing.notes,
    id
  );

  return db.prepare(`${VAULT_SELECT} WHERE v.id = ?`).get(id) as VaultEntry;
}

export function deleteVaultEntry(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM vault_entries WHERE id = ?').run(id);
}

function daysUntilDate(dateStr: string): number {
  const today = new Date();
  const todayMidnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 9999;
  return Math.round((parsed.getTime() - todayMidnight) / 86_400_000);
}

/**
 * Surfaces upcoming (and overdue) account/service renewals across both
 * Project AI Tool Matrix entries and Password Vault entries.
 */
export function listUpcomingRenewals(
  db: Database.Database,
  withinDays = 45
): UpcomingRenewal[] {
  const toolRows = db
    .prepare(
      `SELECT tm.id, tm.project_id, p.name AS project_name, tm.role_label, tm.tool_name, tm.account_label, tm.renewal_date
       FROM tool_matrix tm
       INNER JOIN projects p ON p.id = tm.project_id
       WHERE tm.renewal_date IS NOT NULL AND trim(tm.renewal_date) != ''`
    )
    .all() as Array<{
    id: number;
    project_id: number;
    project_name: string;
    role_label: string;
    tool_name: string;
    account_label: string;
    renewal_date: string;
  }>;

  const vaultRows = db
    .prepare(
      `SELECT v.id, v.project_id, p.name AS project_name, v.scope, v.label, v.service_name, v.renewal_date
       FROM vault_entries v
       LEFT JOIN projects p ON p.id = v.project_id
       WHERE v.renewal_date IS NOT NULL AND trim(v.renewal_date) != ''`
    )
    .all() as Array<{
    id: number;
    project_id: number | null;
    project_name: string | null;
    scope: VaultScope;
    label: string;
    service_name: string;
    renewal_date: string;
  }>;

  const items: UpcomingRenewal[] = [];

  for (const row of toolRows) {
    const days = daysUntilDate(row.renewal_date);
    if (days <= withinDays) {
      items.push({
        id: `tool-${row.id}`,
        source: 'tool_matrix',
        project_id: row.project_id,
        project_name: row.project_name,
        label: `${row.tool_name} (${row.account_label})`,
        detail: `${row.project_name} · ${row.role_label}`,
        renewal_date: row.renewal_date,
        days_until: days,
      });
    }
  }

  for (const row of vaultRows) {
    const days = daysUntilDate(row.renewal_date);
    if (days <= withinDays) {
      items.push({
        id: `vault-${row.id}`,
        source: 'vault',
        project_id: row.project_id,
        project_name: row.project_name,
        label: row.label,
        detail:
          row.scope === 'project' && row.project_name
            ? `${row.project_name}${row.service_name ? ` · ${row.service_name}` : ''}`
            : row.scope === 'personal'
              ? `Personal Account${row.service_name ? ` · ${row.service_name}` : ''}`
              : `Global Vault${row.service_name ? ` · ${row.service_name}` : ''}`,
        renewal_date: row.renewal_date,
        days_until: days,
      });
    }
  }

  return items.sort((a, b) => a.days_until - b.days_until);
}
