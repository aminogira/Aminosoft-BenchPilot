import { contextBridge, ipcRenderer } from 'electron';
import type {
  BenchPilotApi,
  CreateAccountPresetInput,
  CreateIdeaInput,
  CreateProjectInput,
  CreateTodoInput,
  CreateToolMatrixInput,
  TodoFilter,
  UpdateAccountPresetInput,
  UpdateProjectInput,
  UpdateToolMatrixInput,
} from '../core/types/models';

const api: BenchPilotApi = {
  system: {
    getDbPath: () => ipcRenderer.invoke('system:getDbPath'),
    copyText: (text: string) => ipcRenderer.invoke('system:copyText', text),
    getUsageDoc: () => ipcRenderer.invoke('system:getUsageDoc'),
    getAppVersion: () => ipcRenderer.invoke('system:getAppVersion'),
    openExternal: (url: string) => ipcRenderer.invoke('system:openExternal', url),
  },
  events: {
    onFullscreenChange: (callback: (isFullscreen: boolean) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, isFullscreen: boolean) =>
        callback(isFullscreen);
      ipcRenderer.on('app:fullscreen-changed', listener);
      return () => ipcRenderer.removeListener('app:fullscreen-changed', listener);
    },
    onOpenUsage: (callback: () => void) => {
      const listener = () => callback();
      ipcRenderer.on('app:open-usage', listener);
      return () => ipcRenderer.removeListener('app:open-usage', listener);
    },
    onOpenAbout: (callback: () => void) => {
      const listener = () => callback();
      ipcRenderer.on('app:open-about', listener);
      return () => ipcRenderer.removeListener('app:open-about', listener);
    },
  },
  projects: {
    list: (search?: string) => ipcRenderer.invoke('projects:list', search),
    get: (id: number) => ipcRenderer.invoke('projects:get', id),
    create: (input: CreateProjectInput) => ipcRenderer.invoke('projects:create', input),
    update: (id: number, input: UpdateProjectInput) =>
      ipcRenderer.invoke('projects:update', id, input),
    delete: (id: number) => ipcRenderer.invoke('projects:delete', id),
    duplicate: (id: number) => ipcRenderer.invoke('projects:duplicate', id),
  },
  toolMatrix: {
    listByProject: (projectId: number) =>
      ipcRenderer.invoke('toolMatrix:listByProject', projectId),
    create: (input: CreateToolMatrixInput) => ipcRenderer.invoke('toolMatrix:create', input),
    update: (id: number, input: UpdateToolMatrixInput) =>
      ipcRenderer.invoke('toolMatrix:update', id, input),
    delete: (id: number) => ipcRenderer.invoke('toolMatrix:delete', id),
  },
  presets: {
    list: () => ipcRenderer.invoke('presets:list'),
    create: (input: CreateAccountPresetInput) => ipcRenderer.invoke('presets:create', input),
    update: (id: number, input: UpdateAccountPresetInput) =>
      ipcRenderer.invoke('presets:update', id, input),
    delete: (id: number) => ipcRenderer.invoke('presets:delete', id),
  },
  todos: {
    list: (filter?: TodoFilter) => ipcRenderer.invoke('todos:list', filter),
    create: (input: CreateTodoInput) => ipcRenderer.invoke('todos:create', input),
    toggle: (id: number) => ipcRenderer.invoke('todos:toggle', id),
    delete: (id: number) => ipcRenderer.invoke('todos:delete', id),
  },
  ideas: {
    list: () => ipcRenderer.invoke('ideas:list'),
    create: (input: CreateIdeaInput) => ipcRenderer.invoke('ideas:create', input),
    delete: (id: number) => ipcRenderer.invoke('ideas:delete', id),
    promoteToProject: (id: number) => ipcRenderer.invoke('ideas:promoteToProject', id),
  },
  backup: {
    exportJson: () => ipcRenderer.invoke('backup:exportJson'),
    importJson: (mode: 'merge' | 'replace') => ipcRenderer.invoke('backup:importJson', mode),
  },
};

contextBridge.exposeInMainWorld('benchpilot', api);
