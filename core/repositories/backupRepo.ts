import type Database from 'better-sqlite3';
import type {
  BackupProject,
  BackupVaultEntry,
  BenchPilotBackup,
  ImportResult,
  ProjectStatus,
  TodoPriority,
  VaultCategory,
  VaultScope,
} from '../types/models';
import { listAccountPresets } from './accountPresetsRepo';
import { listIdeas } from './ideasRepo';
import { listProjects, parsePromptsJson } from './projectsRepo';
import { listTodos } from './todosRepo';
import { listToolMatrixByProject } from './toolMatrixRepo';
import { listVaultEntries } from './vaultRepo';

export interface BuildBackupOptions {
  includeVaultSecrets?: boolean;
}

export function buildBackupPayload(
  db: Database.Database,
  options: BuildBackupOptions = {}
): BenchPilotBackup {
  const includeVaultSecrets = options.includeVaultSecrets === true;
  const projects = listProjects(db);
  const backupProjects: BackupProject[] = projects.map((project) => {
    const tools = listToolMatrixByProject(db, project.id);
    const todos = listTodos(db, { scope: 'project', projectId: project.id });
    return {
      name: project.name,
      description: project.description,
      status: project.status,
      client_name: project.client_name,
      client_contact: project.client_contact,
      client_notes: project.client_notes,
      domain_owner: project.domain_owner,
      hosting_owner: project.hosting_owner,
      repo_owner: project.repo_owner,
      overview_notes: project.overview_notes,
      prompts: project.prompts,
      created_at: project.created_at,
      updated_at: project.updated_at,
      tool_matrix: tools.map((t) => ({
        role_label: t.role_label,
        tool_name: t.tool_name,
        account_label: t.account_label,
        renewal_date: t.renewal_date,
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
    details: i.details,
    references_text: i.references_text,
    prompt_notes: i.prompt_notes,
    prompts: i.prompts,
    tags: i.tags,
  }));

  const payload: BenchPilotBackup = {
    version: 2,
    exported_at: new Date().toISOString(),
    includes_vault_secrets: includeVaultSecrets,
    projects: backupProjects,
    global_todos: globalTodos,
    account_presets: presets,
    ideas,
  };

  if (includeVaultSecrets) {
    const vaultEntries: BackupVaultEntry[] = listVaultEntries(db).map((v) => ({
      project_name: v.project_name,
      scope: v.scope,
      category: v.category,
      environment: v.environment,
      label: v.label,
      service_name: v.service_name,
      username: v.username,
      secret_value: v.secret_value,
      url: v.url,
      renewal_date: v.renewal_date,
      notes: v.notes,
    }));
    payload.vault_entries = vaultEntries;
  }

  return payload;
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

function validateScope(scope: unknown): VaultScope {
  if (scope === 'project' || scope === 'personal') {
    return scope;
  }
  return 'global';
}

function validateCategory(category: unknown): VaultCategory {
  if (
    category === 'hosting' ||
    category === 'email' ||
    category === 'social' ||
    category === 'ai' ||
    category === 'api_key' ||
    category === 'test_user' ||
    category === 'database' ||
    category === 'domain' ||
    category === 'other'
  ) {
    return category;
  }
  return 'other';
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
  let vaultImported = 0;

  db.transaction(() => {
    if (mode === 'replace') {
      db.prepare('DELETE FROM vault_entries').run();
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

    const projectNameToId = new Map<string, number>();
    const existingProjects = db
      .prepare('SELECT id, name FROM projects')
      .all() as Array<{ id: number; name: string }>;
    for (const ep of existingProjects) {
      projectNameToId.set(ep.name, ep.id);
    }

    const insertProject = db.prepare(
      `INSERT INTO projects (
        name, description, status, client_name, client_contact, client_notes,
        domain_owner, hosting_owner, repo_owner, overview_notes, prompts_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertTool = db.prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, renewal_date, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    const insertTodo = db.prepare(
      'INSERT INTO todos (project_id, title, is_done, priority) VALUES (?, ?, ?, ?)'
    );

    for (const proj of data.projects ?? []) {
      const name = String(proj?.name ?? '').trim();
      if (!name) continue;
      const prompts = Array.isArray(proj?.prompts)
        ? parsePromptsJson(JSON.stringify(proj.prompts))
        : [];
      const projRes = insertProject.run(
        name,
        String(proj?.description ?? '').trim(),
        validateStatus(proj?.status),
        String(proj?.client_name ?? '').trim(),
        String(proj?.client_contact ?? '').trim(),
        String(proj?.client_notes ?? '').trim(),
        String(proj?.domain_owner ?? '').trim(),
        String(proj?.hosting_owner ?? '').trim(),
        String(proj?.repo_owner ?? '').trim(),
        String(proj?.overview_notes ?? '').trim(),
        JSON.stringify(prompts)
      );
      const projectId = Number(projRes.lastInsertRowid);
      projectNameToId.set(name, projectId);
      projectsImported++;

      if (Array.isArray(proj.tool_matrix)) {
        proj.tool_matrix.forEach((tool, idx) => {
          const role = String(tool?.role_label ?? '').trim();
          const toolName = String(tool?.tool_name ?? '').trim();
          const account = String(tool?.account_label ?? '').trim();
          if (!role || !toolName || !account) return;
          const renewal = tool?.renewal_date ? String(tool.renewal_date).trim() || null : null;
          insertTool.run(
            projectId,
            role,
            toolName,
            account,
            renewal,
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
      `INSERT INTO project_ideas (
        title, summary, details, references_text, prompt_notes, prompts_json, tags_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    if (Array.isArray(data.ideas)) {
      for (const idea of data.ideas) {
        const title = String(idea?.title ?? '').trim();
        if (!title) continue;
        const tags = Array.isArray(idea?.tags)
          ? idea.tags.map((t) => String(t).trim()).filter(Boolean)
          : [];
        const prompts = Array.isArray(idea?.prompts)
          ? parsePromptsJson(JSON.stringify(idea.prompts))
          : [];
        insertIdea.run(
          title,
          String(idea?.summary ?? '').trim(),
          String(idea?.details ?? '').trim(),
          String(idea?.references_text ?? '').trim(),
          String(idea?.prompt_notes ?? '').trim(),
          JSON.stringify(prompts),
          JSON.stringify(tags)
        );
        ideasImported++;
      }
    }

    if (Array.isArray(data.vault_entries)) {
      const insertVault = db.prepare(
        `INSERT INTO vault_entries (
          project_id, scope, category, environment, label, service_name,
          username, secret_value, url, renewal_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const entry of data.vault_entries) {
        const label = String(entry?.label ?? '').trim();
        if (!label) continue;
        let scope = validateScope(entry?.scope);
        let projectId: number | null = null;
        if (scope === 'project' && entry?.project_name) {
          projectId = projectNameToId.get(String(entry.project_name)) ?? null;
          if (projectId === null) {
            scope = 'global';
          }
        } else if (scope === 'project') {
          scope = 'global';
        }
        const renewal = entry?.renewal_date ? String(entry.renewal_date).trim() || null : null;
        insertVault.run(
          projectId,
          scope,
          validateCategory(entry?.category),
          String(entry?.environment ?? '').trim(),
          label,
          String(entry?.service_name ?? '').trim(),
          String(entry?.username ?? '').trim(),
          String(entry?.secret_value ?? ''),
          String(entry?.url ?? '').trim(),
          renewal,
          String(entry?.notes ?? '').trim()
        );
        vaultImported++;
      }
    }
  })();

  return {
    projectsImported,
    todosImported,
    presetsImported,
    ideasImported,
    vaultImported,
  };
}
