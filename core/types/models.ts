export type ProjectStatus = 'active' | 'paused' | 'archived';
export type TodoPriority = 'low' | 'medium' | 'high';
export type VaultScope = 'global' | 'project' | 'personal';
export type VaultCategory =
  | 'hosting'
  | 'email'
  | 'social'
  | 'ai'
  | 'api_key'
  | 'test_user'
  | 'database'
  | 'domain'
  | 'other';

export interface IdeaPromptEntry {
  id: string;
  title: string;
  content: string;
  notes?: string;
  proceeded?: boolean;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  status: ProjectStatus;
  client_name: string;
  client_contact: string;
  client_notes: string;
  domain_owner: string;
  hosting_owner: string;
  repo_owner: string;
  overview_notes: string;
  prompts: IdeaPromptEntry[];
  created_at: string;
  updated_at: string;
}

export interface ProjectWithStats extends Project {
  tool_count: number;
  todo_open_count: number;
  todo_total_count: number;
  vault_count: number;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  status?: ProjectStatus;
  client_name?: string;
  client_contact?: string;
  client_notes?: string;
  domain_owner?: string;
  hosting_owner?: string;
  repo_owner?: string;
  overview_notes?: string;
  prompts?: IdeaPromptEntry[];
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  client_name?: string;
  client_contact?: string;
  client_notes?: string;
  domain_owner?: string;
  hosting_owner?: string;
  repo_owner?: string;
  overview_notes?: string;
  prompts?: IdeaPromptEntry[];
}

export interface ToolMatrixEntry {
  id: number;
  project_id: number;
  role_label: string;
  tool_name: string;
  account_label: string;
  renewal_date: string | null;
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
  renewal_date?: string | null;
  notes?: string;
  sort_order?: number;
}

export interface UpdateToolMatrixInput {
  role_label?: string;
  tool_name?: string;
  account_label?: string;
  renewal_date?: string | null;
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
  details: string;
  references_text: string;
  prompt_notes: string;
  prompts: IdeaPromptEntry[];
  tags: string[];
  created_at: string;
}

export interface CreateIdeaInput {
  title: string;
  summary?: string;
  details?: string;
  references_text?: string;
  prompt_notes?: string;
  prompts?: IdeaPromptEntry[];
  tags?: string[];
}

export interface UpdateIdeaInput {
  title?: string;
  summary?: string;
  details?: string;
  references_text?: string;
  prompt_notes?: string;
  prompts?: IdeaPromptEntry[];
  tags?: string[];
}

export interface VaultEntry {
  id: number;
  project_id: number | null;
  project_name: string | null;
  scope: VaultScope;
  category: VaultCategory;
  environment: string;
  label: string;
  service_name: string;
  username: string;
  secret_value: string;
  url: string;
  renewal_date: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface VaultFilter {
  scope?: 'all' | VaultScope;
  projectId?: number;
  category?: VaultCategory | 'all';
  search?: string;
}

export interface CreateVaultEntryInput {
  project_id?: number | null;
  scope: VaultScope;
  category: VaultCategory;
  environment?: string;
  label: string;
  service_name?: string;
  username?: string;
  secret_value?: string;
  url?: string;
  renewal_date?: string | null;
  notes?: string;
}

export interface UpdateVaultEntryInput {
  project_id?: number | null;
  scope?: VaultScope;
  category?: VaultCategory;
  environment?: string;
  label?: string;
  service_name?: string;
  username?: string;
  secret_value?: string;
  url?: string;
  renewal_date?: string | null;
  notes?: string;
}

export interface UpcomingRenewal {
  id: string;
  source: 'tool_matrix' | 'vault';
  project_id: number | null;
  project_name: string | null;
  label: string;
  detail: string;
  renewal_date: string;
  days_until: number;
}

export interface SecuritySettings {
  backup_encryption_enabled: boolean;
  backup_encryption_key: string;
  backup_encryption_key_locked: boolean;
  app_lock_enabled: boolean;
  totp_enabled: boolean;
}

export interface LockStatus {
  locked: boolean;
  app_lock_enabled: boolean;
  totp_enabled: boolean;
}

export interface TotpSetupInfo {
  secret: string;
  otpauth_uri: string;
  qr_data_url: string;
}

export interface BackupVaultEntry {
  project_name: string | null;
  scope: VaultScope;
  category: VaultCategory;
  environment: string;
  label: string;
  service_name: string;
  username: string;
  secret_value: string;
  url: string;
  renewal_date: string | null;
  notes: string;
}

export interface BackupProject {
  name: string;
  description: string;
  status: ProjectStatus;
  client_name?: string;
  client_contact?: string;
  client_notes?: string;
  domain_owner: string;
  hosting_owner: string;
  repo_owner: string;
  overview_notes: string;
  prompts: IdeaPromptEntry[];
  created_at: string;
  updated_at: string;
  tool_matrix: Array<{
    role_label: string;
    tool_name: string;
    account_label: string;
    renewal_date: string | null;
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
  includes_vault_secrets?: boolean;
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
    details?: string;
    references_text?: string;
    prompt_notes?: string;
    prompts?: IdeaPromptEntry[];
    tags: string[];
  }>;
  vault_entries?: BackupVaultEntry[];
}

export interface ImportResult {
  canceled?: boolean;
  needsKey?: boolean;
  projectsImported: number;
  todosImported: number;
  presetsImported: number;
  ideasImported: number;
  vaultImported: number;
}

export interface ExportResult {
  canceled?: boolean;
  encrypted?: boolean;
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
    update: (id: number, input: UpdateIdeaInput) => Promise<ProjectIdea>;
    delete: (id: number) => Promise<void>;
    promoteToProject: (id: number) => Promise<ProjectWithStats>;
  };
  vault: {
    list: (filter?: VaultFilter) => Promise<VaultEntry[]>;
    create: (input: CreateVaultEntryInput) => Promise<VaultEntry>;
    update: (id: number, input: UpdateVaultEntryInput) => Promise<VaultEntry>;
    delete: (id: number) => Promise<void>;
    upcomingRenewals: (withinDays?: number) => Promise<UpcomingRenewal[]>;
  };
  settings: {
    getTheme: () => Promise<'light' | 'dark' | null>;
    setTheme: (theme: 'light' | 'dark') => Promise<'light' | 'dark'>;
    getSecurity: () => Promise<SecuritySettings>;
    getLockStatus: () => Promise<LockStatus>;
    verifyUnlock: (input: { password?: string; totpCode?: string }) => Promise<{ ok: boolean; error?: string }>;
    generateEncryptionKey: () => Promise<string>;
    saveEncryptionKey: (key: string, lockKey: boolean) => Promise<SecuritySettings>;
    setEncryptionEnabled: (
      enabled: boolean,
      verification?: { password?: string; totpCode?: string }
    ) => Promise<SecuritySettings>;
    enableAppLock: (password: string) => Promise<SecuritySettings>;
    disableAppLock: (verification: { password?: string; totpCode?: string }) => Promise<SecuritySettings>;
    beginTotpSetup: () => Promise<TotpSetupInfo>;
    confirmTotpSetup: (secret: string, code: string) => Promise<SecuritySettings>;
    disableTotp: (verification: { password?: string; totpCode?: string }) => Promise<SecuritySettings>;
  };
  backup: {
    exportJson: (options?: { includeVaultSecrets?: boolean }) => Promise<ExportResult>;
    importJson: (mode: 'merge' | 'replace', decryptionKey?: string) => Promise<ImportResult>;
  };
}
