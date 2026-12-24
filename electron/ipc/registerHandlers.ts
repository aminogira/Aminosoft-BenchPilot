import fs from 'fs';
import path from 'path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
import QRCode from 'qrcode';
import { getActiveDbPath, getDatabase } from '../../core/db';
import {
  createAccountPreset,
  deleteAccountPreset,
  listAccountPresets,
  updateAccountPreset,
} from '../../core/repositories/accountPresetsRepo';
import { buildBackupPayload, importBackupPayload } from '../../core/repositories/backupRepo';
import {
  createIdea,
  deleteIdea,
  listIdeas,
  promoteIdeaToProject,
  updateIdea,
} from '../../core/repositories/ideasRepo';
import {
  createProject,
  deleteProject,
  duplicateProject,
  getProjectById,
  listProjects,
  updateProject,
} from '../../core/repositories/projectsRepo';
import {
  confirmTotpSetup,
  disableAppLock,
  disableTotp,
  enableAppLock,
  getLockStatus,
  getSecuritySettings,
  getTheme,
  saveEncryptionKey,
  setEncryptionEnabled,
  setTheme,
  verifySecurityChallenge,
} from '../../core/repositories/settingsRepo';
import { createTodo, deleteTodo, listTodos, toggleTodo } from '../../core/repositories/todosRepo';
import {
  createToolMatrixEntry,
  deleteToolMatrixEntry,
  listToolMatrixByProject,
  updateToolMatrixEntry,
} from '../../core/repositories/toolMatrixRepo';
import {
  createVaultEntry,
  deleteVaultEntry,
  listUpcomingRenewals,
  listVaultEntries,
  updateVaultEntry,
} from '../../core/repositories/vaultRepo';
import type {
  CreateAccountPresetInput,
  CreateIdeaInput,
  CreateProjectInput,
  CreateTodoInput,
  CreateToolMatrixInput,
  CreateVaultEntryInput,
  TodoFilter,
  UpdateAccountPresetInput,
  UpdateIdeaInput,
  UpdateProjectInput,
  UpdateToolMatrixInput,
  UpdateVaultEntryInput,
  VaultFilter,
} from '../../core/types/models';
import {
  buildTotpUri,
  decryptBackupJson,
  encryptBackupJson,
  generateEncryptionKey,
  generateTotpSecret,
  isEncryptedBackupEnvelope,
} from '../../core/utils/security';

let pendingEncryptedImportPath: string | null = null;

export function registerIpcHandlers(): void {
  const db = getDatabase();

  // System
  ipcMain.handle('system:getDbPath', () => getActiveDbPath());
  ipcMain.handle('system:copyText', (_event, text: string) => {
    clipboard.writeText(String(text ?? ''));
  });
  ipcMain.handle('system:getUsageDoc', () => {
    const usagePath = path.join(__dirname, '../../../docs/USAGE.md');
    if (fs.existsSync(usagePath)) {
      return fs.readFileSync(usagePath, 'utf-8');
    }
    return '# Usage Guide\n\nUsage documentation file (`docs/USAGE.md`) was not found.';
  });
  ipcMain.handle('system:getAppVersion', () => {
    try {
      const pkgPath = path.join(__dirname, '../../../package.json');
      if (fs.existsSync(pkgPath)) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as { version?: string };
        if (pkg.version) return pkg.version;
      }
    } catch {
      // fallback to app.getVersion()
    }
    return app.getVersion();
  });
  ipcMain.handle('system:openExternal', async (_event, url: string) => {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Only HTTP/HTTPS external URLs are allowed.');
    }
    await shell.openExternal(parsed.toString());
  });

  // Projects
  ipcMain.handle('projects:list', (_event, search?: string) => listProjects(db, search));
  ipcMain.handle('projects:get', (_event, id: number) => getProjectById(db, id));
  ipcMain.handle('projects:create', (_event, input: CreateProjectInput) =>
    createProject(db, input)
  );
  ipcMain.handle('projects:update', (_event, id: number, input: UpdateProjectInput) =>
    updateProject(db, id, input)
  );
  ipcMain.handle('projects:delete', (_event, id: number) => deleteProject(db, id));
  ipcMain.handle('projects:duplicate', (_event, id: number) => duplicateProject(db, id));

  // Tool Matrix
  ipcMain.handle('toolMatrix:listByProject', (_event, projectId: number) =>
    listToolMatrixByProject(db, projectId)
  );
  ipcMain.handle('toolMatrix:create', (_event, input: CreateToolMatrixInput) =>
    createToolMatrixEntry(db, input)
  );
  ipcMain.handle('toolMatrix:update', (_event, id: number, input: UpdateToolMatrixInput) =>
    updateToolMatrixEntry(db, id, input)
  );
  ipcMain.handle('toolMatrix:delete', (_event, id: number) => deleteToolMatrixEntry(db, id));

  // Account Presets
  ipcMain.handle('presets:list', () => listAccountPresets(db));
  ipcMain.handle('presets:create', (_event, input: CreateAccountPresetInput) =>
    createAccountPreset(db, input)
  );
  ipcMain.handle('presets:update', (_event, id: number, input: UpdateAccountPresetInput) =>
    updateAccountPreset(db, id, input)
  );
  ipcMain.handle('presets:delete', (_event, id: number) => deleteAccountPreset(db, id));

  // Todos
  ipcMain.handle('todos:list', (_event, filter?: TodoFilter) => listTodos(db, filter));
  ipcMain.handle('todos:create', (_event, input: CreateTodoInput) => createTodo(db, input));
  ipcMain.handle('todos:toggle', (_event, id: number) => toggleTodo(db, id));
  ipcMain.handle('todos:delete', (_event, id: number) => deleteTodo(db, id));

  // Ideas
  ipcMain.handle('ideas:list', () => listIdeas(db));
  ipcMain.handle('ideas:create', (_event, input: CreateIdeaInput) => createIdea(db, input));
  ipcMain.handle('ideas:update', (_event, id: number, input: UpdateIdeaInput) =>
    updateIdea(db, id, input)
  );
  ipcMain.handle('ideas:delete', (_event, id: number) => deleteIdea(db, id));
  ipcMain.handle('ideas:promoteToProject', (_event, id: number) =>
    promoteIdeaToProject(db, id)
  );

  // Vault
  ipcMain.handle('vault:list', (_event, filter?: VaultFilter) => listVaultEntries(db, filter));
  ipcMain.handle('vault:create', (_event, input: CreateVaultEntryInput) =>
    createVaultEntry(db, input)
  );
  ipcMain.handle('vault:update', (_event, id: number, input: UpdateVaultEntryInput) =>
    updateVaultEntry(db, id, input)
  );
  ipcMain.handle('vault:delete', (_event, id: number) => deleteVaultEntry(db, id));
  ipcMain.handle('vault:upcomingRenewals', (_event, withinDays?: number) =>
    listUpcomingRenewals(db, withinDays)
  );

  // Settings & Security
  ipcMain.handle('settings:getTheme', () => getTheme(db));
  ipcMain.handle('settings:setTheme', (_event, theme: 'light' | 'dark') => setTheme(db, theme));
  ipcMain.handle('settings:getSecurity', () => getSecuritySettings(db));
  ipcMain.handle('settings:getLockStatus', () => getLockStatus(db));
  ipcMain.handle(
    'settings:verifyUnlock',
    (_event, input: { password?: string; totpCode?: string }) =>
      verifySecurityChallenge(db, input)
  );
  ipcMain.handle('settings:generateEncryptionKey', () => generateEncryptionKey());
  ipcMain.handle('settings:saveEncryptionKey', (_event, key: string, lockKey: boolean) =>
    saveEncryptionKey(db, key, lockKey)
  );
  ipcMain.handle(
    'settings:setEncryptionEnabled',
    (
      _event,
      enabled: boolean,
      verification?: { password?: string; totpCode?: string }
    ) => setEncryptionEnabled(db, enabled, verification)
  );
  ipcMain.handle('settings:enableAppLock', (_event, password: string) =>
    enableAppLock(db, password)
  );
  ipcMain.handle(
    'settings:disableAppLock',
    (_event, verification: { password?: string; totpCode?: string }) =>
      disableAppLock(db, verification)
  );
  ipcMain.handle('settings:beginTotpSetup', async () => {
    const secret = generateTotpSecret();
    const otpauthUri = buildTotpUri(secret, 'Workspace', 'Aminosoft BenchPilot');
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
      width: 200,
      margin: 2,
    });
    return {
      secret,
      otpauth_uri: otpauthUri,
      qr_data_url: qrDataUrl,
    };
  });
  ipcMain.handle('settings:confirmTotpSetup', (_event, secret: string, code: string) =>
    confirmTotpSetup(db, secret, code)
  );
  ipcMain.handle(
    'settings:disableTotp',
    (_event, verification: { password?: string; totpCode?: string }) =>
      disableTotp(db, verification)
  );

  // Backup Export / Import
  ipcMain.handle(
    'backup:exportJson',
    async (_event, options?: { includeVaultSecrets?: boolean }) => {
      const win = BrowserWindow.getFocusedWindow();
      const security = getSecuritySettings(db);
      const isEncrypted =
        security.backup_encryption_enabled && security.backup_encryption_key.trim().length > 0;
      const defaultName = `benchpilot-backup-${new Date().toISOString().slice(0, 10)}${
        isEncrypted ? '.encrypted' : ''
      }.json`;

      const result = await dialog.showSaveDialog(win ?? undefined!, {
        title: isEncrypted ? 'Export Encrypted BenchPilot Backup' : 'Export BenchPilot Backup',
        defaultPath: defaultName,
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
      });

      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }

      const payload = buildBackupPayload(db, {
        includeVaultSecrets: options?.includeVaultSecrets === true,
      });
      const jsonText = JSON.stringify(payload, null, 2);

      if (isEncrypted) {
        const envelope = encryptBackupJson(jsonText, security.backup_encryption_key);
        fs.writeFileSync(result.filePath, JSON.stringify(envelope, null, 2), 'utf-8');
        return { canceled: false, encrypted: true, filePath: result.filePath };
      }

      fs.writeFileSync(result.filePath, jsonText, 'utf-8');
      return { canceled: false, encrypted: false, filePath: result.filePath };
    }
  );

  ipcMain.handle(
    'backup:importJson',
    async (_event, mode: 'merge' | 'replace', decryptionKey?: string) => {
      let targetPath = decryptionKey ? pendingEncryptedImportPath : null;

      if (!targetPath) {
        const win = BrowserWindow.getFocusedWindow();
        const result = await dialog.showOpenDialog(win ?? undefined!, {
          title: 'Import BenchPilot Backup',
          properties: ['openFile'],
          filters: [{ name: 'JSON Files', extensions: ['json'] }],
        });

        if (result.canceled || result.filePaths.length === 0) {
          pendingEncryptedImportPath = null;
          return {
            canceled: true,
            projectsImported: 0,
            todosImported: 0,
            presetsImported: 0,
            ideasImported: 0,
            vaultImported: 0,
          };
        }
        targetPath = result.filePaths[0];
      }

      const raw = fs.readFileSync(targetPath, 'utf-8');
      const parsed = JSON.parse(raw);

      if (isEncryptedBackupEnvelope(parsed)) {
        if (!decryptionKey || !decryptionKey.trim()) {
          pendingEncryptedImportPath = targetPath;
          return {
            needsKey: true,
            projectsImported: 0,
            todosImported: 0,
            presetsImported: 0,
            ideasImported: 0,
            vaultImported: 0,
          };
        }

        let decryptedJson: string;
        try {
          decryptedJson = decryptBackupJson(parsed, decryptionKey);
        } catch {
          throw new Error('Failed to decrypt backup. Check your encryption key and try again.');
        }

        pendingEncryptedImportPath = null;
        return importBackupPayload(db, JSON.parse(decryptedJson), mode);
      }

      pendingEncryptedImportPath = null;
      return importBackupPayload(db, parsed, mode);
    }
  );
}
