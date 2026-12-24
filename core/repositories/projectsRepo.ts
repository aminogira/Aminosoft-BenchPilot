import type Database from 'better-sqlite3';
import type {
  CreateProjectInput,
  IdeaPromptEntry,
  ProjectStatus,
  ProjectWithStats,
  UpdateProjectInput,
} from '../types/models';

interface RawProjectWithStatsRow {
  id: number;
  name: string;
  description: string;
  status: ProjectStatus;
  client_name: string;
  client_contact: string;
  client_notes: string;
  domain_owner: string;
  hosting_owner: string;
  repo_owner: string;
  overview_notes: string;
  prompts_json: string;
  created_at: string;
  updated_at: string;
  tool_count: number;
  todo_open_count: number;
  todo_total_count: number;
  vault_count: number;
}

const PROJECT_WITH_STATS_SELECT = `
  SELECT
    p.id,
    p.name,
    p.description,
    p.status,
    p.client_name,
    p.client_contact,
    p.client_notes,
    p.domain_owner,
    p.hosting_owner,
    p.repo_owner,
    p.overview_notes,
    p.prompts_json,
    p.created_at,
    p.updated_at,
    (SELECT COUNT(*) FROM tool_matrix tm WHERE tm.project_id = p.id) AS tool_count,
    (SELECT COUNT(*) FROM todos t WHERE t.project_id = p.id AND t.is_done = 0) AS todo_open_count,
    (SELECT COUNT(*) FROM todos t WHERE t.project_id = p.id) AS todo_total_count,
    (SELECT COUNT(*) FROM vault_entries v WHERE v.project_id = p.id) AS vault_count
  FROM projects p
`;

export function parsePromptsJson(raw: string): IdeaPromptEntry[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item, index) => ({
        id: String(item?.id ?? `prompt-${index + 1}`),
        title: String(item?.title ?? '').trim(),
        content: String(item?.content ?? ''),
        notes: item?.notes ? String(item.notes) : undefined,
        proceeded: Boolean(item?.proceeded),
      }))
      .filter((p) => p.title || p.content);
  } catch {
    return [];
  }
}

function mapProjectRow(row: RawProjectWithStatsRow): ProjectWithStats {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    client_name: row.client_name ?? '',
    client_contact: row.client_contact ?? '',
    client_notes: row.client_notes ?? '',
    domain_owner: row.domain_owner ?? '',
    hosting_owner: row.hosting_owner ?? '',
    repo_owner: row.repo_owner ?? '',
    overview_notes: row.overview_notes ?? '',
    prompts: parsePromptsJson(row.prompts_json ?? '[]'),
    created_at: row.created_at,
    updated_at: row.updated_at,
    tool_count: row.tool_count,
    todo_open_count: row.todo_open_count,
    todo_total_count: row.todo_total_count,
    vault_count: row.vault_count ?? 0,
  };
}

export function listProjects(db: Database.Database, search?: string): ProjectWithStats[] {
  const query = search?.trim();
  const rows = query
    ? (db
        .prepare(
          `${PROJECT_WITH_STATS_SELECT}
           WHERE p.name LIKE ? OR p.description LIKE ? OR p.client_name LIKE ? OR p.domain_owner LIKE ? OR p.hosting_owner LIKE ? OR p.repo_owner LIKE ?
           ORDER BY p.updated_at DESC, p.id DESC`
        )
        .all(
          `%${query}%`,
          `%${query}%`,
          `%${query}%`,
          `%${query}%`,
          `%${query}%`,
          `%${query}%`
        ) as RawProjectWithStatsRow[])
    : (db
        .prepare(`${PROJECT_WITH_STATS_SELECT} ORDER BY p.updated_at DESC, p.id DESC`)
        .all() as RawProjectWithStatsRow[]);

  return rows.map(mapProjectRow);
}

export function getProjectById(db: Database.Database, id: number): ProjectWithStats | null {
  const row = db
    .prepare(`${PROJECT_WITH_STATS_SELECT} WHERE p.id = ?`)
    .get(id) as RawProjectWithStatsRow | undefined;
  return row ? mapProjectRow(row) : null;
}

export function createProject(db: Database.Database, input: CreateProjectInput): ProjectWithStats {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Project name is required.');
  }
  const description = (input.description ?? '').trim();
  const status: ProjectStatus = input.status ?? 'active';
  const clientName = (input.client_name ?? '').trim();
  const clientContact = (input.client_contact ?? '').trim();
  const clientNotes = (input.client_notes ?? '').trim();
  const domainOwner = (input.domain_owner ?? '').trim();
  const hostingOwner = (input.hosting_owner ?? '').trim();
  const repoOwner = (input.repo_owner ?? '').trim();
  const overviewNotes = (input.overview_notes ?? '').trim();
  const promptsJson = JSON.stringify(input.prompts ?? []);

  const result = db
    .prepare(
      `INSERT INTO projects (
        name, description, status, client_name, client_contact, client_notes,
        domain_owner, hosting_owner, repo_owner, overview_notes, prompts_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name,
      description,
      status,
      clientName,
      clientContact,
      clientNotes,
      domainOwner,
      hostingOwner,
      repoOwner,
      overviewNotes,
      promptsJson
    );

  const created = getProjectById(db, Number(result.lastInsertRowid));
  if (!created) {
    throw new Error('Failed to retrieve created project.');
  }
  return created;
}

export function updateProject(
  db: Database.Database,
  id: number,
  input: UpdateProjectInput
): ProjectWithStats {
  const existing = getProjectById(db, id);
  if (!existing) {
    throw new Error(`Project ${id} not found.`);
  }

  const name = input.name !== undefined ? input.name.trim() : existing.name;
  if (!name) {
    throw new Error('Project name cannot be empty.');
  }
  const description =
    input.description !== undefined ? input.description.trim() : existing.description;
  const status = input.status ?? existing.status;
  const clientName =
    input.client_name !== undefined ? input.client_name.trim() : existing.client_name;
  const clientContact =
    input.client_contact !== undefined ? input.client_contact.trim() : existing.client_contact;
  const clientNotes =
    input.client_notes !== undefined ? input.client_notes.trim() : existing.client_notes;
  const domainOwner =
    input.domain_owner !== undefined ? input.domain_owner.trim() : existing.domain_owner;
  const hostingOwner =
    input.hosting_owner !== undefined ? input.hosting_owner.trim() : existing.hosting_owner;
  const repoOwner =
    input.repo_owner !== undefined ? input.repo_owner.trim() : existing.repo_owner;
  const overviewNotes =
    input.overview_notes !== undefined ? input.overview_notes.trim() : existing.overview_notes;
  const promptsJson = JSON.stringify(
    input.prompts !== undefined ? input.prompts : existing.prompts
  );

  db.prepare(
    `UPDATE projects
     SET name = ?,
         description = ?,
         status = ?,
         client_name = ?,
         client_contact = ?,
         client_notes = ?,
         domain_owner = ?,
         hosting_owner = ?,
         repo_owner = ?,
         overview_notes = ?,
         prompts_json = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    name,
    description,
    status,
    clientName,
    clientContact,
    clientNotes,
    domainOwner,
    hostingOwner,
    repoOwner,
    overviewNotes,
    promptsJson,
    id
  );

  const updated = getProjectById(db, id);
  if (!updated) {
    throw new Error('Failed to retrieve updated project.');
  }
  return updated;
}

export function deleteProject(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}

/**
 * Duplicates a project along with its entire AI tool matrix setup.
 */
export function duplicateProject(db: Database.Database, id: number): ProjectWithStats {
  const source = getProjectById(db, id);
  if (!source) {
    throw new Error(`Project ${id} not found.`);
  }

  const newProjectId = db.transaction(() => {
    const copyName = `${source.name} (Copy)`;
    const result = db
      .prepare(
        `INSERT INTO projects (
          name, description, status, client_name, client_contact, client_notes,
          domain_owner, hosting_owner, repo_owner, overview_notes, prompts_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        copyName,
        source.description,
        source.status,
        source.client_name,
        source.client_contact,
        source.client_notes,
        source.domain_owner,
        source.hosting_owner,
        source.repo_owner,
        source.overview_notes,
        JSON.stringify(source.prompts)
      );
    const targetId = Number(result.lastInsertRowid);

    const tools = db
      .prepare(
        `SELECT role_label, tool_name, account_label, renewal_date, notes, sort_order
         FROM tool_matrix
         WHERE project_id = ?
         ORDER BY sort_order ASC, id ASC`
      )
      .all(id) as Array<{
      role_label: string;
      tool_name: string;
      account_label: string;
      renewal_date: string | null;
      notes: string;
      sort_order: number;
    }>;

    const insertTool = db.prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, renewal_date, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    for (const tool of tools) {
      insertTool.run(
        targetId,
        tool.role_label,
        tool.tool_name,
        tool.account_label,
        tool.renewal_date,
        tool.notes,
        tool.sort_order
      );
    }

    return targetId;
  })();

  const duplicated = getProjectById(db, newProjectId);
  if (!duplicated) {
    throw new Error('Failed to retrieve duplicated project.');
  }
  return duplicated;
}
