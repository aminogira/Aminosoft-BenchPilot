import type Database from 'better-sqlite3';
import type {
  BackupProject,
  BenchPilotBackup,
  ImportResult,
  ProjectStatus,
  TodoPriority,
} from '../types/models';
import { listAccountPresets } from './accountPresetsRepo';
import { listIdeas } from './ideasRepo';
import { listProjects } from './projectsRepo';
import { listTodos } from './todosRepo';
import { listToolMatrixByProject } from './toolMatrixRepo';

export function buildBackupPayload(db: Database.Database): BenchPilotBackup {
  const projects = listProjects(db);
  const backupProjects: BackupProject[] = projects.map((project) => {
    const tools = listToolMatrixByProject(db, project.id);
    const todos = listTodos(db, { scope: 'project', projectId: project.id });
    return {
      name: project.name,
      description: project.description,
      status: project.status,
      created_at: project.created_at,
      updated_at: project.updated_at,
      tool_matrix: tools.map((t) => ({
        role_label: t.role_label,
        tool_name: t.tool_name,
        account_label: t.account_label,
        notes: t.notes,
        sort_order: t.sort_order,
      })),
      todos: todos.map((td) => ({
        title: td.title,
        is_done: td.is_done,
        priority: td.priority,
      })),
    };
  });

  const globalTodos = listTodos(db, { scope: 'global' }).map((td) => ({
    title: td.title,
    is_done: td.is_done,
    priority: td.priority,
  }));

  const presets = listAccountPresets(db).map((p) => ({
    label: p.label,
    provider_hint: p.provider_hint,
    notes: p.notes,
  }));

  const ideas = listIdeas(db).map((i) => ({
    title: i.title,
    summary: i.summary,
    tags: i.tags,
  }));

  return {
    version: 1,
    exported_at: new Date().toISOString(),
    projects: backupProjects,
    global_todos: globalTodos,
    account_presets: presets,
    ideas,
  };
}

function validateStatus(status: unknown): ProjectStatus {
  if (status === 'active' || status === 'paused' || status === 'archived') {
    return status;
  }
  return 'active';
}

function validatePriority(priority: unknown): TodoPriority {
  if (priority === 'low' || priority === 'medium' || priority === 'high') {
    return priority;
  }
  return 'medium';
}

export function importBackupPayload(
  db: Database.Database,
  payload: unknown,
  mode: 'merge' | 'replace'
): ImportResult {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid backup file: expected a JSON object.');
  }

  const data = payload as Partial<BenchPilotBackup>;
  if (!Array.isArray(data.projects)) {
    throw new Error('Invalid backup file: missing projects array.');
  }

  let projectsImported = 0;
  let todosImported = 0;
  let presetsImported = 0;
  let ideasImported = 0;

  db.transaction(() => {
    if (mode === 'replace') {
      db.prepare('DELETE FROM todos').run();
      db.prepare('DELETE FROM tool_matrix').run();
      db.prepare('DELETE FROM projects').run();
      db.prepare('DELETE FROM account_presets').run();
      db.prepare('DELETE FROM project_ideas').run();
    }

    const insertPreset = db.prepare(
      'INSERT OR IGNORE INTO account_presets (label, provider_hint, notes) VALUES (?, ?, ?)'
    );
    if (Array.isArray(data.account_presets)) {
      for (const preset of data.account_presets) {
        const label = String(preset?.label ?? '').trim();
        if (!label) continue;
        const info = insertPreset.run(
          label,
          String(preset?.provider_hint ?? '').trim(),
          String(preset?.notes ?? '').trim()
        );
        if (info.changes > 0) presetsImported++;
      }
    }

    const insertProject = db.prepare(
      'INSERT INTO projects (name, description, status) VALUES (?, ?, ?)'
    );
    const insertTool = db.prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertTodo = db.prepare(
      'INSERT INTO todos (project_id, title, is_done, priority) VALUES (?, ?, ?, ?)'
    );

    for (const proj of data.projects ?? []) {
      const name = String(proj?.name ?? '').trim();
      if (!name) continue;
      const projRes = insertProject.run(
        name,
        String(proj?.description ?? '').trim(),
        validateStatus(proj?.status)
      );
      const projectId = Number(projRes.lastInsertRowid);
      projectsImported++;

      if (Array.isArray(proj.tool_matrix)) {
        proj.tool_matrix.forEach((tool, idx) => {
          const role = String(tool?.role_label ?? '').trim();
          const toolName = String(tool?.tool_name ?? '').trim();
          const account = String(tool?.account_label ?? '').trim();
          if (!role || !toolName || !account) return;
          insertTool.run(
            projectId,
            role,
            toolName,
            account,
            String(tool?.notes ?? '').trim(),
            typeof tool?.sort_order === 'number' ? tool.sort_order : idx
          );
        });
      }

      if (Array.isArray(proj.todos)) {
        for (const todo of proj.todos) {
          const title = String(todo?.title ?? '').trim();
          if (!title) continue;
          insertTodo.run(
            projectId,
            title,
            todo?.is_done ? 1 : 0,
            validatePriority(todo?.priority)
          );
          todosImported++;
        }
      }
    }

    if (Array.isArray(data.global_todos)) {
      for (const todo of data.global_todos) {
        const title = String(todo?.title ?? '').trim();
        if (!title) continue;
        insertTodo.run(null, title, todo?.is_done ? 1 : 0, validatePriority(todo?.priority));
        todosImported++;
      }
    }

    const insertIdea = db.prepare(
      'INSERT INTO project_ideas (title, summary, tags_json) VALUES (?, ?, ?)'
    );
    if (Array.isArray(data.ideas)) {
      for (const idea of data.ideas) {
        const title = String(idea?.title ?? '').trim();
        if (!title) continue;
        const tags = Array.isArray(idea?.tags)
          ? idea.tags.map((t) => String(t).trim()).filter(Boolean)
          : [];
        insertIdea.run(title, String(idea?.summary ?? '').trim(), JSON.stringify(tags));
        ideasImported++;
      }
    }
  })();

  return {
    projectsImported,
    todosImported,
    presetsImported,
    ideasImported,
  };
}
