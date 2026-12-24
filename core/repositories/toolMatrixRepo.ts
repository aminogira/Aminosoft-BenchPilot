import type Database from 'better-sqlite3';
import type {
  CreateToolMatrixInput,
  ToolMatrixEntry,
  UpdateToolMatrixInput,
} from '../types/models';

function normalizeRenewalDate(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

export function listToolMatrixByProject(
  db: Database.Database,
  projectId: number
): ToolMatrixEntry[] {
  return db
    .prepare(
      `SELECT id, project_id, role_label, tool_name, account_label, renewal_date, notes, sort_order, created_at, updated_at
       FROM tool_matrix
       WHERE project_id = ?
       ORDER BY sort_order ASC, id ASC`
    )
    .all(projectId) as ToolMatrixEntry[];
}

export function createToolMatrixEntry(
  db: Database.Database,
  input: CreateToolMatrixInput
): ToolMatrixEntry {
  const roleLabel = input.role_label.trim();
  const toolName = input.tool_name.trim();
  const accountLabel = input.account_label.trim();
  if (!roleLabel || !toolName || !accountLabel) {
    throw new Error('Role, tool name, and account label are required.');
  }

  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM tool_matrix WHERE project_id = ?')
    .get(input.project_id) as { max_order: number };
  const sortOrder = input.sort_order ?? maxOrderRow.max_order + 1;

  const result = db
    .prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, renewal_date, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.project_id,
      roleLabel,
      toolName,
      accountLabel,
      normalizeRenewalDate(input.renewal_date),
      (input.notes ?? '').trim(),
      sortOrder
    );

  db.prepare(`UPDATE projects SET updated_at = datetime('now') WHERE id = ?`).run(input.project_id);

  return db
    .prepare('SELECT * FROM tool_matrix WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as ToolMatrixEntry;
}

export function updateToolMatrixEntry(
  db: Database.Database,
  id: number,
  input: UpdateToolMatrixInput
): ToolMatrixEntry {
  const existing = db
    .prepare('SELECT * FROM tool_matrix WHERE id = ?')
    .get(id) as ToolMatrixEntry | undefined;
  if (!existing) {
    throw new Error(`Tool matrix entry ${id} not found.`);
  }

  const roleLabel =
    input.role_label !== undefined ? input.role_label.trim() : existing.role_label;
  const toolName = input.tool_name !== undefined ? input.tool_name.trim() : existing.tool_name;
  const accountLabel =
    input.account_label !== undefined ? input.account_label.trim() : existing.account_label;
  if (!roleLabel || !toolName || !accountLabel) {
    throw new Error('Role, tool name, and account label cannot be empty.');
  }

  const notes = input.notes !== undefined ? input.notes.trim() : existing.notes;
  const sortOrder = input.sort_order !== undefined ? input.sort_order : existing.sort_order;
  const renewalDate =
    input.renewal_date !== undefined
      ? normalizeRenewalDate(input.renewal_date)
      : existing.renewal_date;

  db.prepare(
    `UPDATE tool_matrix
     SET role_label = ?, tool_name = ?, account_label = ?, renewal_date = ?, notes = ?, sort_order = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(roleLabel, toolName, accountLabel, renewalDate, notes, sortOrder, id);

  db.prepare(`UPDATE projects SET updated_at = datetime('now') WHERE id = ?`).run(
    existing.project_id
  );

  return db.prepare('SELECT * FROM tool_matrix WHERE id = ?').get(id) as ToolMatrixEntry;
}

export function deleteToolMatrixEntry(db: Database.Database, id: number): void {
  const existing = db
    .prepare('SELECT project_id FROM tool_matrix WHERE id = ?')
    .get(id) as { project_id: number } | undefined;
  db.prepare('DELETE FROM tool_matrix WHERE id = ?').run(id);
  if (existing) {
    db.prepare(`UPDATE projects SET updated_at = datetime('now') WHERE id = ?`).run(
      existing.project_id
    );
  }
}
