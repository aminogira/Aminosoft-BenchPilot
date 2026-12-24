import type Database from 'better-sqlite3';
import type {
  CreateIdeaInput,
  IdeaPromptEntry,
  ProjectIdea,
  ProjectWithStats,
  UpdateIdeaInput,
} from '../types/models';
import { createProject, parsePromptsJson } from './projectsRepo';

interface RawIdeaRow {
  id: number;
  title: string;
  summary: string;
  details: string;
  references_text: string;
  prompt_notes: string;
  prompts_json: string;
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

function normalizePrompts(prompts?: IdeaPromptEntry[]): IdeaPromptEntry[] {
  if (!Array.isArray(prompts)) return [];
  return prompts
    .map((p, idx) => ({
      id: String(p?.id ?? `prompt-${idx + 1}`),
      title: String(p?.title ?? '').trim(),
      content: String(p?.content ?? ''),
      notes: p?.notes ? String(p.notes).trim() : undefined,
      proceeded: Boolean(p?.proceeded),
    }))
    .filter((p) => p.title || p.content);
}

function mapIdeaRow(row: RawIdeaRow): ProjectIdea {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    details: row.details ?? '',
    references_text: row.references_text ?? '',
    prompt_notes: row.prompt_notes ?? '',
    prompts: parsePromptsJson(row.prompts_json ?? '[]'),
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
  const details = (input.details ?? '').trim();
  const referencesText = (input.references_text ?? '').trim();
  const promptNotes = (input.prompt_notes ?? '').trim();
  const prompts = normalizePrompts(input.prompts);
  const tags = (input.tags ?? []).map((t) => t.trim()).filter(Boolean);

  const result = db
    .prepare(
      `INSERT INTO project_ideas (
        title, summary, details, references_text, prompt_notes, prompts_json, tags_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      summary,
      details,
      referencesText,
      promptNotes,
      JSON.stringify(prompts),
      JSON.stringify(tags)
    );

  const row = db
    .prepare('SELECT * FROM project_ideas WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as RawIdeaRow;
  return mapIdeaRow(row);
}

export function updateIdea(db: Database.Database, id: number, input: UpdateIdeaInput): ProjectIdea {
  const existingRow = db.prepare('SELECT * FROM project_ideas WHERE id = ?').get(id) as
    | RawIdeaRow
    | undefined;
  if (!existingRow) {
    throw new Error(`Idea ${id} not found.`);
  }
  const existing = mapIdeaRow(existingRow);

  const title = input.title !== undefined ? input.title.trim() : existing.title;
  if (!title) {
    throw new Error('Idea title cannot be empty.');
  }
  const summary = input.summary !== undefined ? input.summary.trim() : existing.summary;
  const details = input.details !== undefined ? input.details.trim() : existing.details;
  const referencesText =
    input.references_text !== undefined ? input.references_text.trim() : existing.references_text;
  const promptNotes =
    input.prompt_notes !== undefined ? input.prompt_notes.trim() : existing.prompt_notes;
  const prompts =
    input.prompts !== undefined ? normalizePrompts(input.prompts) : existing.prompts;
  const tags =
    input.tags !== undefined
      ? input.tags.map((t) => t.trim()).filter(Boolean)
      : existing.tags;

  db.prepare(
    `UPDATE project_ideas
     SET title = ?,
         summary = ?,
         details = ?,
         references_text = ?,
         prompt_notes = ?,
         prompts_json = ?,
         tags_json = ?
     WHERE id = ?`
  ).run(
    title,
    summary,
    details,
    referencesText,
    promptNotes,
    JSON.stringify(prompts),
    JSON.stringify(tags),
    id
  );

  const updated = db.prepare('SELECT * FROM project_ideas WHERE id = ?').get(id) as RawIdeaRow;
  return mapIdeaRow(updated);
}

export function deleteIdea(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM project_ideas WHERE id = ?').run(id);
}

/**
 * Promotes an idea into a full Project, carrying over all details,
 * sequential prompts, prompt-design notes, references, and tags.
 */
export function promoteIdeaToProject(db: Database.Database, id: number): ProjectWithStats {
  const row = db.prepare('SELECT * FROM project_ideas WHERE id = ?').get(id) as
    | RawIdeaRow
    | undefined;
  if (!row) {
    throw new Error(`Idea ${id} not found.`);
  }

  const idea = mapIdeaRow(row);
  const overviewSections: string[] = [];

  if (idea.details) {
    overviewSections.push(`## Details\n${idea.details}`);
  }
  if (idea.prompt_notes) {
    overviewSections.push(`## Prompt-Design Notes\n${idea.prompt_notes}`);
  }
  if (idea.references_text) {
    overviewSections.push(`## References\n${idea.references_text}`);
  }
  if (idea.tags.length > 0) {
    overviewSections.push(`Tags: ${idea.tags.join(', ')}`);
  }

  const overviewNotes = overviewSections.join('\n\n').trim();

  return db.transaction(() => {
    const project = createProject(db, {
      name: idea.title,
      description: idea.summary,
      status: 'active',
      overview_notes: overviewNotes,
      prompts: idea.prompts,
    });
    db.prepare('DELETE FROM project_ideas WHERE id = ?').run(id);
    return project;
  })();
}
