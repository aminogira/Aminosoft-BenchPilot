import fs from 'fs';
import path from 'path';
import { app, BrowserWindow, clipboard, dialog, ipcMain, shell } from 'electron';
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
} from '../../core/repositories/ideasRepo';
import {
  createProject,
  deleteProject,
  duplicateProject,
  getProjectById,
  listProjects,
  updateProject,
} from '../../core/repositories/projectsRepo';
import { createTodo, deleteTodo, listTodos, toggleTodo } from '../../core/repositories/todosRepo';
import {
  createToolMatrixEntry,
  deleteToolMatrixEntry,
  listToolMatrixByProject,
  updateToolMatrixEntry,
} from '../../core/repositories/toolMatrixRepo';
import type {
  CreateAccountPresetInput,
  CreateIdeaInput,
  CreateProjectInput,
  CreateTodoInput,
  CreateToolMatrixInput,
  TodoFilter,
  UpdateAccountPresetInput,
  UpdateProjectInput,
  UpdateToolMatrixInput,
} from '../../core/types/models';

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
  ipcMain.handle('system:getAppVersion', () => app.getVersion());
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
  ipcMain.handle('ideas:delete', (_event, id: number) => deleteIdea(db, id));
  ipcMain.handle('ideas:promoteToProject', (_event, id: number) =>
    promoteIdeaToProject(db, id)
  );

  // Backup Export / Import
  ipcMain.handle('backup:exportJson', async () => {
    const win = BrowserWindow.getFocusedWindow();
    const defaultName = `benchpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const result = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Export BenchPilot Backup',
      defaultPath: defaultName,
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    const payload = buildBackupPayload(db);
    fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf-8');
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('backup:importJson', async (_event, mode: 'merge' | 'replace') => {
    const win = BrowserWindow.getFocusedWindow();
    const result = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Import BenchPilot Backup',
      properties: ['openFile'],
      filters: [{ name: 'JSON Files', extensions: ['json'] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return {
        canceled: true,
        projectsImported: 0,
        todosImported: 0,
        presetsImported: 0,
        ideasImported: 0,
      };
    }

    const raw = fs.readFileSync(result.filePaths[0], 'utf-8');
    const parsed = JSON.parse(raw);
    return importBackupPayload(db, parsed, mode);
  });
}
