import type Database from 'better-sqlite3';
import type {
  CreateProjectInput,
  ProjectStatus,
  ProjectWithStats,
  UpdateProjectInput,
} from '../types/models';

const PROJECT_WITH_STATS_SELECT = `
  SELECT
    p.id,
    p.name,
    p.description,
    p.status,
    p.created_at,
    p.updated_at,
    (SELECT COUNT(*) FROM tool_matrix tm WHERE tm.project_id = p.id) AS tool_count,
    (SELECT COUNT(*) FROM todos t WHERE t.project_id = p.id AND t.is_done = 0) AS todo_open_count,
    (SELECT COUNT(*) FROM todos t WHERE t.project_id = p.id) AS todo_total_count
  FROM projects p
`;

export function listProjects(db: Database.Database, search?: string): ProjectWithStats[] {
  const query = search?.trim();
  if (query) {
    const pattern = `%${query}%`;
    return db
      .prepare(
        `${PROJECT_WITH_STATS_SELECT}
         WHERE p.name LIKE ? OR p.description LIKE ?
         ORDER BY p.updated_at DESC, p.id DESC`
      )
      .all(pattern, pattern) as ProjectWithStats[];
  }

  return db
    .prepare(`${PROJECT_WITH_STATS_SELECT} ORDER BY p.updated_at DESC, p.id DESC`)
    .all() as ProjectWithStats[];
}

export function getProjectById(db: Database.Database, id: number): ProjectWithStats | null {
  const row = db
    .prepare(`${PROJECT_WITH_STATS_SELECT} WHERE p.id = ?`)
    .get(id) as ProjectWithStats | undefined;
  return row ?? null;
}

export function createProject(db: Database.Database, input: CreateProjectInput): ProjectWithStats {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Project name is required.');
  }
  const description = (input.description ?? '').trim();
  const status: ProjectStatus = input.status ?? 'active';

  const result = db
    .prepare('INSERT INTO projects (name, description, status) VALUES (?, ?, ?)')
    .run(name, description, status);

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

  db.prepare(
    `UPDATE projects
     SET name = ?, description = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(name, description, status, id);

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
      .prepare('INSERT INTO projects (name, description, status) VALUES (?, ?, ?)')
      .run(copyName, source.description, source.status);
    const targetId = Number(result.lastInsertRowid);

    const tools = db
      .prepare(
        `SELECT role_label, tool_name, account_label, notes, sort_order
         FROM tool_matrix
         WHERE project_id = ?
         ORDER BY sort_order ASC, id ASC`
      )
      .all(id) as Array<{
      role_label: string;
      tool_name: string;
      account_label: string;
      notes: string;
      sort_order: number;
    }>;

    const insertTool = db.prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    for (const tool of tools) {
      insertTool.run(
        targetId,
        tool.role_label,
        tool.tool_name,
        tool.account_label,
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
