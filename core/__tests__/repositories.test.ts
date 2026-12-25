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
import {
  createIdea,
  listIdeas,
  promoteIdeaToProject,
  updateIdea,
} from '../repositories/ideasRepo';
import { buildBackupPayload, importBackupPayload } from '../repositories/backupRepo';
import {
  createVaultEntry,
  listUpcomingRenewals,
  listVaultEntries,
} from '../repositories/vaultRepo';
import {
  confirmTotpSetup,
  enableAppLock,
  getLockStatus,
  getSecuritySettings,
  getTheme,
  setEncryptionEnabled,
  setTheme,
  verifySecurityChallenge,
} from '../repositories/settingsRepo';
import {
  decryptBackupJson,
  encryptBackupJson,
  generateTotpCode,
  generateTotpSecret,
} from '../utils/security';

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

  it('exports and imports JSON backups cleanly and omits vault secrets by default', () => {
    seedInitialData(db);
    createAccountPreset(db, { label: 'extra-acct', provider_hint: 'Claude' });
    const customProj = createProject(db, {
      name: 'Beta',
      domain_owner: 'Client',
      hosting_owner: 'Agency/Self',
      repo_owner: 'Client',
    });
    createToolMatrixEntry(db, {
      project_id: customProj.id,
      role_label: 'QA',
      tool_name: 'Playwright',
      account_label: 'extra-acct',
      renewal_date: '2027-01-15',
    });
    createVaultEntry(db, {
      scope: 'global',
      category: 'api_key',
      label: 'Shared OpenAI Key',
      secret_value: 'sk-secret-123',
    });

    const defaultBackup = buildBackupPayload(db);
    expect(defaultBackup.version).toBe(2);
    expect(defaultBackup.projects).toHaveLength(2);
    expect(defaultBackup.vault_entries).toBeUndefined();

    const fullBackup = buildBackupPayload(db, { includeVaultSecrets: true });
    expect(fullBackup.vault_entries).toHaveLength(1);
    expect(fullBackup.vault_entries?.[0].secret_value).toBe('sk-secret-123');

    const envelope = encryptBackupJson(JSON.stringify(fullBackup), 'my-strong-key');
    const decrypted = JSON.parse(decryptBackupJson(envelope, 'my-strong-key'));

    const targetDb = new Database(':memory:');
    initializeSchema(targetDb);
    const result = importBackupPayload(targetDb, decrypted, 'replace');
    expect(result.projectsImported).toBe(2);
    expect(result.vaultImported).toBe(1);
    const importedBeta = listProjects(targetDb, 'Beta')[0];
    expect(importedBeta.domain_owner).toBe('Client');
    expect(listVaultEntries(targetDb)).toHaveLength(1);
    targetDb.close();
  });

  it('tracks vault credentials, environment test users, and upcoming renewals', () => {
    const proj = createProject(db, { name: 'Portal' });
    const todayIso = new Date().toISOString().slice(0, 10);

    createVaultEntry(db, {
      scope: 'global',
      category: 'hosting',
      label: 'Shared Hetzner VPS',
      secret_value: 'root-pass',
      renewal_date: todayIso,
    });
    createVaultEntry(db, {
      scope: 'project',
      project_id: proj.id,
      category: 'test_user',
      environment: 'Sandbox',
      label: 'Sandbox Admin',
      username: 'sandbox@example.com',
      secret_value: 'sandbox-pass',
    });

    expect(listVaultEntries(db, { scope: 'global' })).toHaveLength(1);
    expect(listVaultEntries(db, { scope: 'project', projectId: proj.id })).toHaveLength(1);

    const renewals = listUpcomingRenewals(db, 30);
    expect(renewals).toHaveLength(1);
    expect(renewals[0].label).toBe('Shared Hetzner VPS');
  });

  it('edits ideas with sequential prompts and promotes them richly to projects', () => {
    const idea = createIdea(db, {
      title: 'IdeaOne',
      summary: 'Initial summary',
      tags: ['ai'],
    });

    const updated = updateIdea(db, idea.id, {
      details: 'Detailed architecture',
      prompt_notes: 'Use TypeScript',
      references_text: 'https://example.com',
      prompts: [
        { id: 'p1', title: 'Step 1', content: 'Scaffold app' },
        { id: 'p2', title: 'Step 2', content: 'Add tests' },
      ],
    });
    expect(updated.prompts).toHaveLength(2);

    const promoted = promoteIdeaToProject(db, idea.id);
    expect(promoted.name).toBe('IdeaOne');
    expect(promoted.overview_notes).toContain('Detailed architecture');
    expect(promoted.overview_notes).toContain('Use TypeScript');
    expect(promoted.overview_notes).toContain('https://example.com');
    expect(promoted.prompts).toHaveLength(2);
    expect(listIdeas(db)).toHaveLength(0);
  });

  it('enforces app lock, TOTP 2FA, and encryption disable verification', () => {
    setEncryptionEnabled(db, true);
    expect(getSecuritySettings(db).backup_encryption_enabled).toBe(true);

    enableAppLock(db, 'secret1234');
    const totpSecret = generateTotpSecret();
    const validCode = generateTotpCode(totpSecret);
    confirmTotpSetup(db, totpSecret, validCode);

    const lock = getLockStatus(db);
    expect(lock.locked).toBe(true);
    expect(lock.app_lock_enabled).toBe(true);
    expect(lock.totp_enabled).toBe(true);

    expect(verifySecurityChallenge(db, { password: 'wrong', totpCode: validCode }).ok).toBe(false);
    expect(
      verifySecurityChallenge(db, {
        password: 'secret1234',
        totpCode: generateTotpCode(totpSecret),
      }).ok
    ).toBe(true);

    expect(() => setEncryptionEnabled(db, false, { password: 'wrong' })).toThrow();
    const afterDisable = setEncryptionEnabled(db, false, {
      password: 'secret1234',
      totpCode: generateTotpCode(totpSecret),
    });
    expect(afterDisable.backup_encryption_enabled).toBe(false);
  });

  it('persists theme in SQLite and preserves client info & proceeded prompts', () => {
    expect(getTheme(db)).toBeNull();
    expect(setTheme(db, 'light')).toBe('light');
    expect(getTheme(db)).toBe('light');
    expect(setTheme(db, 'dark')).toBe('dark');
    expect(getTheme(db)).toBe('dark');

    const idea = createIdea(db, {
      title: 'Client Portal',
      summary: 'Portal with client info',
      prompts: [{ id: 'p1', title: 'Step 1', content: 'Init', proceeded: true }],
    });

    const promoted = promoteIdeaToProject(db, idea.id);
    expect(promoted.prompts[0].proceeded).toBe(true);

    const updated = updateProject(db, promoted.id, {
      client_name: 'Acme Corp',
      client_contact: 'ops@acme.com',
      client_notes: 'EU timezone',
      prompts: [
        ...promoted.prompts,
        { id: 'p2', title: 'Step 2', content: 'Deploy', proceeded: false },
      ],
    });

    expect(updated.client_name).toBe('Acme Corp');
    expect(updated.client_contact).toBe('ops@acme.com');
    expect(updated.client_notes).toBe('EU timezone');
    expect(updated.prompts).toHaveLength(2);
    expect(updated.prompts[1].proceeded).toBe(false);
  });

  it('supports personal account credentials and migrates legacy vault constraints', () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    createVaultEntry(db, {
      scope: 'personal',
      category: 'email',
      label: 'Personal Gmail',
      service_name: 'Google',
      username: 'me@gmail.com',
      secret_value: 'gmail-pass',
    });
    createVaultEntry(db, {
      scope: 'personal',
      category: 'social',
      label: 'X Account',
      service_name: 'X',
      username: '@myhandle',
      secret_value: 'x-pass',
    });
    createVaultEntry(db, {
      scope: 'personal',
      category: 'ai',
      label: 'ChatGPT Plus',
      service_name: 'OpenAI',
      username: 'me@gmail.com',
      secret_value: 'ai-pass',
      renewal_date: todayIso,
    });

    const personalEntries = listVaultEntries(db, { scope: 'personal' });
    expect(personalEntries).toHaveLength(3);
    expect(listVaultEntries(db, { scope: 'personal', category: 'social' })).toHaveLength(1);
    expect(listVaultEntries(db, { scope: 'personal', category: 'ai' })).toHaveLength(1);

    const renewals = listUpcomingRenewals(db, 30);
    expect(renewals.some((r) => r.detail.startsWith('Personal Account'))).toBe(true);

    const backup = buildBackupPayload(db, { includeVaultSecrets: true });
    const legacyDb = new Database(':memory:');
    legacyDb.exec(`
      CREATE TABLE projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE vault_entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NULL,
        scope TEXT NOT NULL DEFAULT 'global' CHECK (scope IN ('global', 'project')),
        category TEXT NOT NULL DEFAULT 'other' CHECK (category IN ('hosting', 'email', 'api_key', 'test_user', 'database', 'domain', 'other')),
        environment TEXT NOT NULL DEFAULT '',
        label TEXT NOT NULL,
        service_name TEXT NOT NULL DEFAULT '',
        username TEXT NOT NULL DEFAULT '',
        secret_value TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '',
        renewal_date TEXT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    initializeSchema(legacyDb);
    const imported = importBackupPayload(legacyDb, backup, 'replace');
    expect(imported.vaultImported).toBe(3);
    expect(listVaultEntries(legacyDb, { scope: 'personal' })).toHaveLength(3);
    legacyDb.close();
  });
});
