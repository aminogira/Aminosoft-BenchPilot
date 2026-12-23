import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { initializeSchema } from '../db/schema';
import { sanitizeLegacySeedData, seedInitialData } from '../db/seed';
import {
  createProject,
  deleteProject,
  duplicateProject,
  listProjects,
  updateProject,
} from '../repositories/projectsRepo';
import {
  createToolMatrixEntry,
  listToolMatrixByProject,
} from '../repositories/toolMatrixRepo';
import { listAccountPresets, createAccountPreset } from '../repositories/accountPresetsRepo';
import { createTodo, listTodos, toggleTodo } from '../repositories/todosRepo';
import { createIdea, listIdeas, promoteIdeaToProject } from '../repositories/ideasRepo';
import { buildBackupPayload, importBackupPayload } from '../repositories/backupRepo';

describe('BenchPilot SQLite repositories', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = new Database(':memory:');
    initializeSchema(db);
  });

  afterEach(() => {
    db.close();
  });

  it('seeds generic sample project and account presets on first run', () => {
    seedInitialData(db);
    // Calling seed a second time should be a no-op
    seedInitialData(db);

    const projects = listProjects(db);
    expect(projects).toHaveLength(1);
    expect(projects[0].name).toBe('Sample Project');
    expect(projects[0].tool_count).toBe(5);

    const matrix = listToolMatrixByProject(db, projects[0].id);
    expect(matrix.map((m) => [m.role_label, m.tool_name, m.account_label])).toEqual([
      ['Design', 'Gemini', 'Personal'],
      ['Marketing Photo', 'Gemini', 'Office'],
      ['Marketing Video', 'Flow', 'Team'],
      ['Development', 'Antigravity', 'Personal'],
      ['Code Review', 'GitHub Copilot', 'Client'],
    ]);

    const presets = listAccountPresets(db);
    expect(presets.map((p) => p.label)).toEqual([
      'Client',
      'Office',
      'Personal',
      'Sample',
      'Team',
    ]);
  });

  it('sanitizes stale legacy presets on existing databases', () => {
    createAccountPreset(db, { label: 'aminogira' });
    createAccountPreset(db, { label: 'bandara' });
    createAccountPreset(db, { label: 'kanishka' });
    createAccountPreset(db, { label: 'aminosoft' });

    sanitizeLegacySeedData(db);

    const labels = listAccountPresets(db).map((p) => p.label);
    expect(labels).not.toContain('aminogira');
    expect(labels).not.toContain('bandara');
    expect(labels).not.toContain('kanishka');
    expect(labels).not.toContain('aminosoft');
    expect(labels).toEqual(['Client', 'Office', 'Personal', 'Sample', 'Team']);
  });

  it('supports project CRUD, search, and duplicate setup', () => {
    seedInitialData(db);
    const [sample] = listProjects(db);

    const duplicated = duplicateProject(db, sample.id);
    expect(duplicated.name).toBe('Sample Project (Copy)');
    expect(duplicated.tool_count).toBe(5);

    const filtered = listProjects(db, 'Copy');
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(duplicated.id);

    const updated = updateProject(db, duplicated.id, { status: 'paused', name: 'Project v2' });
    expect(updated.status).toBe('paused');
    expect(updated.name).toBe('Project v2');

    deleteProject(db, duplicated.id);
    expect(listProjects(db)).toHaveLength(1);
  });

  it('supports global and project-scoped to-dos', () => {
    const project = createProject(db, { name: 'Alpha' });
    const globalTodo = createTodo(db, { title: 'Global task', priority: 'high' });
    const projectTodo = createTodo(db, {
      project_id: project.id,
      title: 'Project task',
      priority: 'low',
    });

    expect(listTodos(db, { scope: 'global' })).toHaveLength(1);
    expect(listTodos(db, { scope: 'project', projectId: project.id })).toHaveLength(1);

    const toggled = toggleTodo(db, globalTodo.id);
    expect(toggled.is_done).toBe(true);
    expect(projectTodo.is_done).toBe(false);
  });

  it('promotes a project idea into a full project', () => {
    const idea = createIdea(db, {
      title: 'PromptBench',
      summary: 'Evaluate local prompts',
      tags: ['ai', 'eval'],
    });

    const promoted = promoteIdeaToProject(db, idea.id);
    expect(promoted.name).toBe('PromptBench');
    expect(promoted.description).toContain('Evaluate local prompts');
    expect(listIdeas(db)).toHaveLength(0);
  });

  it('exports and imports JSON backups cleanly', () => {
    seedInitialData(db);
    createAccountPreset(db, { label: 'extra-acct', provider_hint: 'Claude' });
    const customProj = createProject(db, { name: 'Beta' });
    createToolMatrixEntry(db, {
      project_id: customProj.id,
      role_label: 'QA',
      tool_name: 'Playwright',
      account_label: 'extra-acct',
    });

    const backup = buildBackupPayload(db);
    expect(backup.version).toBe(1);
    expect(backup.projects).toHaveLength(2);

    const targetDb = new Database(':memory:');
    initializeSchema(targetDb);
    const result = importBackupPayload(targetDb, backup, 'replace');
    expect(result.projectsImported).toBe(2);
    expect(listProjects(targetDb)).toHaveLength(2);
    targetDb.close();
  });
});
