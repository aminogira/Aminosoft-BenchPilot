export type ProjectStatus = 'active' | 'paused' | 'archived';
export type TodoPriority = 'low' | 'medium' | 'high';

export interface Project {
  id: number;
  name: string;
  description: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface ProjectWithStats extends Project {
  tool_count: number;
  todo_open_count: number;
  todo_total_count: number;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  status?: ProjectStatus;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  status?: ProjectStatus;
}

export interface ToolMatrixEntry {
  id: number;
  project_id: number;
  role_label: string;
  tool_name: string;
  account_label: string;
  notes: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CreateToolMatrixInput {
  project_id: number;
  role_label: string;
  tool_name: string;
  account_label: string;
  notes?: string;
  sort_order?: number;
}

export interface UpdateToolMatrixInput {
  role_label?: string;
  tool_name?: string;
  account_label?: string;
  notes?: string;
  sort_order?: number;
}

export interface AccountPreset {
  id: number;
  label: string;
  provider_hint: string;
  notes: string;
  created_at: string;
}

export interface CreateAccountPresetInput {
  label: string;
  provider_hint?: string;
  notes?: string;
}

export interface UpdateAccountPresetInput {
  label?: string;
  provider_hint?: string;
  notes?: string;
}

export interface TodoItem {
  id: number;
  project_id: number | null;
  project_name: string | null;
  title: string;
  is_done: boolean;
  priority: TodoPriority;
  created_at: string;
  updated_at: string;
}

export interface TodoFilter {
  scope?: 'all' | 'global' | 'project';
  projectId?: number;
}

export interface CreateTodoInput {
  project_id?: number | null;
  title: string;
  priority?: TodoPriority;
}

export interface ProjectIdea {
  id: number;
  title: string;
  summary: string;
  tags: string[];
  created_at: string;
}

export interface CreateIdeaInput {
  title: string;
  summary?: string;
  tags?: string[];
}

export interface BackupProject {
  name: string;
  description: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
  tool_matrix: Array<{
    role_label: string;
    tool_name: string;
    account_label: string;
    notes: string;
    sort_order: number;
  }>;
  todos: Array<{
    title: string;
    is_done: boolean;
    priority: TodoPriority;
  }>;
}

export interface BenchPilotBackup {
  version: number;
  exported_at: string;
  projects: BackupProject[];
  global_todos: Array<{
    title: string;
    is_done: boolean;
    priority: TodoPriority;
  }>;
  account_presets: Array<{
    label: string;
    provider_hint: string;
    notes: string;
  }>;
  ideas: Array<{
    title: string;
    summary: string;
    tags: string[];
  }>;
}

export interface ImportResult {
  canceled?: boolean;
  projectsImported: number;
  todosImported: number;
  presetsImported: number;
  ideasImported: number;
}

export interface ExportResult {
  canceled?: boolean;
  filePath?: string;
}

export interface BenchPilotApi {
  system: {
    getDbPath: () => Promise<string>;
    copyText: (text: string) => Promise<void>;
    getUsageDoc: () => Promise<string>;
    getAppVersion: () => Promise<string>;
    openExternal: (url: string) => Promise<void>;
  };
  events: {
    onFullscreenChange: (callback: (isFullscreen: boolean) => void) => () => void;
    onOpenUsage: (callback: () => void) => () => void;
    onOpenAbout: (callback: () => void) => () => void;
  };
  projects: {
    list: (search?: string) => Promise<ProjectWithStats[]>;
    get: (id: number) => Promise<ProjectWithStats | null>;
    create: (input: CreateProjectInput) => Promise<ProjectWithStats>;
    update: (id: number, input: UpdateProjectInput) => Promise<ProjectWithStats>;
    delete: (id: number) => Promise<void>;
    duplicate: (id: number) => Promise<ProjectWithStats>;
  };
  toolMatrix: {
    listByProject: (projectId: number) => Promise<ToolMatrixEntry[]>;
    create: (input: CreateToolMatrixInput) => Promise<ToolMatrixEntry>;
    update: (id: number, input: UpdateToolMatrixInput) => Promise<ToolMatrixEntry>;
    delete: (id: number) => Promise<void>;
  };
  presets: {
    list: () => Promise<AccountPreset[]>;
    create: (input: CreateAccountPresetInput) => Promise<AccountPreset>;
    update: (id: number, input: UpdateAccountPresetInput) => Promise<AccountPreset>;
    delete: (id: number) => Promise<void>;
  };
  todos: {
    list: (filter?: TodoFilter) => Promise<TodoItem[]>;
    create: (input: CreateTodoInput) => Promise<TodoItem>;
    toggle: (id: number) => Promise<TodoItem>;
    delete: (id: number) => Promise<void>;
  };
  ideas: {
    list: () => Promise<ProjectIdea[]>;
    create: (input: CreateIdeaInput) => Promise<ProjectIdea>;
    delete: (id: number) => Promise<void>;
    promoteToProject: (id: number) => Promise<ProjectWithStats>;
  };
  backup: {
    exportJson: () => Promise<ExportResult>;
    importJson: (mode: 'merge' | 'replace') => Promise<ImportResult>;
  };
}
