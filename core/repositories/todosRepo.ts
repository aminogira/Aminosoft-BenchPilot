import type Database from 'better-sqlite3';
import type { CreateTodoInput, TodoFilter, TodoItem, TodoPriority } from '../types/models';

interface RawTodoRow {
  id: number;
  project_id: number | null;
  project_name: string | null;
  title: string;
  is_done: number;
  priority: TodoPriority;
  created_at: string;
  updated_at: string;
}

function mapTodoRow(row: RawTodoRow): TodoItem {
  return {
    ...row,
    is_done: row.is_done === 1,
  };
}

const TODO_SELECT = `
  SELECT
    t.id,
    t.project_id,
    p.name AS project_name,
    t.title,
    t.is_done,
    t.priority,
    t.created_at,
    t.updated_at
  FROM todos t
  LEFT JOIN projects p ON p.id = t.project_id
`;

export function listTodos(db: Database.Database, filter: TodoFilter = {}): TodoItem[] {
  const scope = filter.scope ?? 'all';

  let rows: RawTodoRow[];
  if (scope === 'global') {
    rows = db
      .prepare(
        `${TODO_SELECT} WHERE t.project_id IS NULL ORDER BY t.is_done ASC, t.id DESC`
      )
      .all() as RawTodoRow[];
  } else if (scope === 'project' && filter.projectId !== undefined) {
    rows = db
      .prepare(
        `${TODO_SELECT} WHERE t.project_id = ? ORDER BY t.is_done ASC, t.id DESC`
      )
      .all(filter.projectId) as RawTodoRow[];
  } else {
    rows = db
      .prepare(`${TODO_SELECT} ORDER BY t.is_done ASC, t.id DESC`)
      .all() as RawTodoRow[];
  }

  return rows.map(mapTodoRow);
}

export function createTodo(db: Database.Database, input: CreateTodoInput): TodoItem {
  const title = input.title.trim();
  if (!title) {
    throw new Error('To-do title is required.');
  }
  const projectId = input.project_id ?? null;
  const priority: TodoPriority = input.priority ?? 'medium';

  const result = db
    .prepare('INSERT INTO todos (project_id, title, is_done, priority) VALUES (?, ?, 0, ?)')
    .run(projectId, title, priority);

  const row = db
    .prepare(`${TODO_SELECT} WHERE t.id = ?`)
    .get(Number(result.lastInsertRowid)) as RawTodoRow;
  return mapTodoRow(row);
}

export function toggleTodo(db: Database.Database, id: number): TodoItem {
  const existing = db
    .prepare('SELECT is_done FROM todos WHERE id = ?')
    .get(id) as { is_done: number } | undefined;
  if (!existing) {
    throw new Error(`To-do ${id} not found.`);
  }

  const nextDone = existing.is_done === 1 ? 0 : 1;
  db.prepare(`UPDATE todos SET is_done = ?, updated_at = datetime('now') WHERE id = ?`).run(
    nextDone,
    id
  );

  const row = db.prepare(`${TODO_SELECT} WHERE t.id = ?`).get(id) as RawTodoRow;
  return mapTodoRow(row);
}

export function deleteTodo(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM todos WHERE id = ?').run(id);
}
