import type Database from 'better-sqlite3';
import type { CreateIdeaInput, ProjectIdea, ProjectWithStats } from '../types/models';
import { createProject } from './projectsRepo';

interface RawIdeaRow {
  id: number;
  title: string;
  summary: string;
  tags_json: string;
  created_at: string;
}

function parseTags(tagsJson: string): string[] {
  try {
    const parsed = JSON.parse(tagsJson);
    if (Array.isArray(parsed)) {
      return parsed.map((t) => String(t).trim()).filter(Boolean);
    }
    return [];
  } catch {
    return [];
  }
}

function mapIdeaRow(row: RawIdeaRow): ProjectIdea {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    tags: parseTags(row.tags_json),
    created_at: row.created_at,
  };
}

export function listIdeas(db: Database.Database): ProjectIdea[] {
  const rows = db
    .prepare('SELECT * FROM project_ideas ORDER BY id DESC')
    .all() as RawIdeaRow[];
  return rows.map(mapIdeaRow);
}

export function createIdea(db: Database.Database, input: CreateIdeaInput): ProjectIdea {
  const title = input.title.trim();
  if (!title) {
    throw new Error('Idea title is required.');
  }
  const summary = (input.summary ?? '').trim();
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);

  const result = db
    .prepare('INSERT INTO project_ideas (title, summary, tags_json) VALUES (?, ?, ?)')
    .run(title, summary, JSON.stringify(tags));

  const row = db
    .prepare('SELECT * FROM project_ideas WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as RawIdeaRow;
  return mapIdeaRow(row);
}

export function deleteIdea(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM project_ideas WHERE id = ?').run(id);
}

/**
 * Promotes an idea into a full Project and removes it from the ideas backlog.
 */
export function promoteIdeaToProject(db: Database.Database, id: number): ProjectWithStats {
  const row = db.prepare('SELECT * FROM project_ideas WHERE id = ?').get(id) as
    | RawIdeaRow
    | undefined;
  if (!row) {
    throw new Error(`Idea ${id} not found.`);
  }

  const idea = mapIdeaRow(row);
  const tagNote = idea.tags.length > 0 ? `\n\nTags: ${idea.tags.join(', ')}` : '';
  const description = `${idea.summary}${tagNote}`.trim();

  return db.transaction(() => {
    const project = createProject(db, {
      name: idea.title,
      description,
      status: 'active',
    });
    db.prepare('DELETE FROM project_ideas WHERE id = ?').run(id);
    return project;
  })();
}
