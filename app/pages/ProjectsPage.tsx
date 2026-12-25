import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  Copy,
  CopyPlus,
  Pencil,
  Trash2,
  ArrowLeft,
  Check,
  CheckSquare,
  Square,
  Cpu,
  CalendarClock,
  Globe,
  Server,
  GitBranch,
  Shield,
  User,
} from 'lucide-react';
import type {
  AccountPreset,
  CreateVaultEntryInput,
  IdeaPromptEntry,
  ProjectStatus,
  ProjectWithStats,
  TodoItem,
  ToolMatrixEntry,
  UpcomingRenewal,
  VaultEntry,
} from '@core/types/models';
import { ProjectModal } from '@app/components/ProjectModal';
import { ToolMatrixModal } from '@app/components/ToolMatrixModal';
import { VaultModal } from '@app/components/VaultModal';
import { SecretField } from '@app/components/SecretField';
import { UsernameField } from '@app/components/UsernameField';
import { SequentialPromptsSection } from '@app/components/SequentialPromptsSection';

interface ProjectsPageProps {
  presets: AccountPreset[];
  selectedProjectId: number | null;
  onSelectProject: (id: number | null) => void;
  onNotify: (text: string, type?: 'success' | 'error') => void;
  refreshSignal: number;
}

const STATUS_BADGE: Record<ProjectStatus, string> = {
  active:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  paused:
    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  archived:
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
};

function formatDaysUntil(days: number): string {
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `In ${days}d`;
}

function getRenewalPillClass(renewalDate: string): string {
  const today = new Date();
  const midnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const parsed = new Date(`${renewalDate}T00:00:00Z`);
  const days = Math.round((parsed.getTime() - midnight) / 86_400_000);
  if (days < 0) {
    return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30';
  }
  if (days <= 30) {
    return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
  }
  return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
}

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  presets,
  selectedProjectId,
  onSelectProject,
  onNotify,
  refreshSignal,
}) => {
  const [projects, setProjects] = useState<ProjectWithStats[]>([]);
  const [upcomingRenewals, setUpcomingRenewals] = useState<UpcomingRenewal[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectWithStats | null>(null);

  // Detail view state
  const [activeProject, setActiveProject] = useState<ProjectWithStats | null>(null);
  const [toolMatrix, setToolMatrix] = useState<ToolMatrixEntry[]>([]);
  const [projectTodos, setProjectTodos] = useState<TodoItem[]>([]);
  const [projectVault, setProjectVault] = useState<VaultEntry[]>([]);
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [copiedId, setCopiedId] = useState<string | number | null>(null);

  const [toolModalOpen, setToolModalOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<ToolMatrixEntry | null>(null);

  const [vaultModalOpen, setVaultModalOpen] = useState(false);
  const [editingVault, setEditingVault] = useState<VaultEntry | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const [list, renewals] = await Promise.all([
        window.benchpilot.projects.list(search),
        window.benchpilot.vault.upcomingRenewals(45),
      ]);
      setProjects(list);
      setUpcomingRenewals(renewals);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, onNotify]);

  const loadProjectDetail = useCallback(
    async (id: number) => {
      try {
        const [proj, tools, todos, vault] = await Promise.all([
          window.benchpilot.projects.get(id),
          window.benchpilot.toolMatrix.listByProject(id),
          window.benchpilot.todos.list({ scope: 'project', projectId: id }),
          window.benchpilot.vault.list({ scope: 'project', projectId: id }),
        ]);
        if (!proj) {
          onSelectProject(null);
          return;
        }
        setActiveProject(proj);
        setToolMatrix(tools);
        setProjectTodos(todos);
        setProjectVault(vault);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to load project details', 'error');
      }
    },
    [onNotify, onSelectProject]
  );

  useEffect(() => {
    loadProjects();
  }, [loadProjects, refreshSignal]);

  useEffect(() => {
    if (selectedProjectId !== null) {
      loadProjectDetail(selectedProjectId);
    } else {
      setActiveProject(null);
    }
  }, [selectedProjectId, loadProjectDetail, refreshSignal]);

  const handleSaveProject = async (data: {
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
  }) => {
    if (editingProject) {
      await window.benchpilot.projects.update(editingProject.id, data);
      onNotify(`Updated "${data.name}"`);
      if (selectedProjectId === editingProject.id) {
        await loadProjectDetail(editingProject.id);
      }
    } else {
      const created = await window.benchpilot.projects.create(data);
      onNotify(`Created "${created.name}"`);
      onSelectProject(created.id);
    }
    await loadProjects();
  };

  const handleDuplicate = async (project: ProjectWithStats, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const copy = await window.benchpilot.projects.duplicate(project.id);
    onNotify(`Duplicated "${project.name}" setup`);
    await loadProjects();
    if (selectedProjectId !== null) {
      onSelectProject(copy.id);
    }
  };

  const handleDeleteProject = async (project: ProjectWithStats, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!window.confirm(`Delete project "${project.name}" and its tool matrix & to-dos?`)) {
      return;
    }
    await window.benchpilot.projects.delete(project.id);
    onNotify(`Deleted "${project.name}"`);
    if (selectedProjectId === project.id) {
      onSelectProject(null);
    }
    await loadProjects();
  };

  const handleCopyEntry = async (entry: ToolMatrixEntry) => {
    const text = `${entry.role_label} -> ${entry.tool_name} (${entry.account_label})${
      entry.notes ? ` — ${entry.notes}` : ''
    }`;
    await window.benchpilot.system.copyText(text);
    setCopiedId(entry.id);
    onNotify(`Copied ${entry.role_label}: ${entry.account_label}`);
    setTimeout(() => setCopiedId((prev) => (prev === entry.id ? null : prev)), 1500);
  };

  const handleCopyFullMatrix = async () => {
    if (!activeProject || toolMatrix.length === 0) return;
    const lines = toolMatrix.map(
      (t) =>
        `- ${t.role_label} -> ${t.tool_name} (${t.account_label} account)${
          t.notes ? ` | ${t.notes}` : ''
        }`
    );
    await window.benchpilot.system.copyText(
      `${activeProject.name} AI Tool Matrix:\n${lines.join('\n')}`
    );
    setCopiedId('all');
    onNotify('Copied full AI Tool Matrix');
    setTimeout(() => setCopiedId((prev) => (prev === 'all' ? null : prev)), 1500);
  };

  const handleUpdateProjectPrompts = async (nextPrompts: IdeaPromptEntry[]) => {
    if (!activeProject) return;
    const updated = await window.benchpilot.projects.update(activeProject.id, {
      prompts: nextPrompts,
    });
    setActiveProject(updated);
    await loadProjects();
  };

  const handleSaveToolEntry = async (data: {
    role_label: string;
    tool_name: string;
    account_label: string;
    renewal_date: string | null;
    notes: string;
  }) => {
    if (!activeProject) return;
    if (editingTool) {
      await window.benchpilot.toolMatrix.update(editingTool.id, data);
      onNotify(`Updated ${data.role_label}`);
    } else {
      await window.benchpilot.toolMatrix.create({
        project_id: activeProject.id,
        ...data,
      });
      onNotify(`Added ${data.role_label}`);
    }
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  const handleDeleteToolEntry = async (entry: ToolMatrixEntry) => {
    if (!activeProject) return;
    await window.benchpilot.toolMatrix.delete(entry.id);
    onNotify(`Removed ${entry.role_label}`);
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  const handleSaveVaultEntry = async (data: CreateVaultEntryInput) => {
    if (!activeProject) return;
    if (editingVault) {
      await window.benchpilot.vault.update(editingVault.id, data);
      onNotify(`Updated "${data.label}"`);
    } else {
      await window.benchpilot.vault.create({
        ...data,
        scope: 'project',
        project_id: activeProject.id,
      });
      onNotify(`Added credential "${data.label}"`);
    }
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  const handleDeleteVaultEntry = async (entry: VaultEntry) => {
    if (!activeProject) return;
    if (!window.confirm(`Delete credential "${entry.label}"?`)) return;
    await window.benchpilot.vault.delete(entry.id);
    onNotify(`Deleted "${entry.label}"`);
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  const handleAddProjectTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !newTodoTitle.trim()) return;
    await window.benchpilot.todos.create({
      project_id: activeProject.id,
      title: newTodoTitle.trim(),
      priority: 'medium',
    });
    setNewTodoTitle('');
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  const handleToggleTodo = async (todoId: number) => {
    if (!activeProject) return;
    await window.benchpilot.todos.toggle(todoId);
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  const handleDeleteTodo = async (todoId: number) => {
    if (!activeProject) return;
    await window.benchpilot.todos.delete(todoId);
    await loadProjectDetail(activeProject.id);
    await loadProjects();
  };

  // Detail View
  if (activeProject) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <button
              onClick={() => onSelectProject(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Projects</span>
            </button>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {activeProject.name}
              </h2>
              <span
                className={`text-xs font-medium px-2.5 py-0.5 rounded-full border capitalize ${
                  STATUS_BADGE[activeProject.status]
                }`}
              >
                {activeProject.status}
              </span>
            </div>
            {activeProject.description && (
              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                {activeProject.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleDuplicate(activeProject)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>Duplicate Setup</span>
            </button>
            <button
              onClick={() => {
                setEditingProject(activeProject);
                setProjectModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              onClick={() => handleDeleteProject(activeProject)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/40 text-red-700 dark:text-red-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        {/* Client Info (Optional) */}
        {(activeProject.client_name ||
          activeProject.client_contact ||
          activeProject.client_notes) && (
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-indigo-500" />
                <span>Client Info</span>
              </h3>
              <button
                onClick={() => {
                  setEditingProject(activeProject);
                  setProjectModalOpen(true);
                }}
                className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Edit Client
              </button>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {activeProject.client_name && (
                <div>
                  <span className="text-slate-400">Name: </span>
                  <span className="font-semibold">{activeProject.client_name}</span>
                </div>
              )}
              {activeProject.client_contact && (
                <div>
                  <span className="text-slate-400">Contact: </span>
                  <span className="font-mono">{activeProject.client_contact}</span>
                </div>
              )}
              {activeProject.client_notes && (
                <div className="w-full text-slate-500 dark:text-slate-400">
                  {activeProject.client_notes}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Client Handoff Metadata */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Client Handoff Ownership
            </h3>
            <button
              onClick={() => {
                setEditingProject(activeProject);
                setProjectModalOpen(true);
              }}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Update Ownership
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
              <Globe className="w-4 h-4 text-indigo-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400">Domain</div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {activeProject.domain_owner || 'Unassigned'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
              <Server className="w-4 h-4 text-emerald-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400">Hosting</div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {activeProject.hosting_owner || 'Unassigned'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 px-3 py-2">
              <GitBranch className="w-4 h-4 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400">Repository</div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {activeProject.repo_owner || 'Unassigned'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Overview Notes & Sequential Prompts (parity with Next Ideas) */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {activeProject.overview_notes && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Workspace Overview & Notes
                </h3>
                <button
                  onClick={() => {
                    setEditingProject(activeProject);
                    setProjectModalOpen(true);
                  }}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Edit Notes
                </button>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed bg-slate-50 dark:bg-slate-950 rounded-lg border border-slate-200/80 dark:border-slate-800 p-3.5">
                {activeProject.overview_notes}
              </div>
            </div>
          )}

          <SequentialPromptsSection
            prompts={activeProject.prompts}
            onChange={handleUpdateProjectPrompts}
            onNotify={onNotify}
            subtitle="Add, edit, reorder, copy, or mark prompts as proceeded"
          />
        </section>

        {/* AI Tool Matrix */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                AI Tool Matrix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Role-to-tool, account mapping, and optional renewal dates with one-click copy
              </p>
            </div>
            <div className="flex items-center gap-2">
              {toolMatrix.length > 0 && (
                <button
                  onClick={handleCopyFullMatrix}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {copiedId === 'all' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'all' ? 'Copied' : 'Copy Matrix'}</span>
                </button>
              )}
              <button
                onClick={() => {
                  setEditingTool(null);
                  setToolModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Role</span>
              </button>
            </div>
          </div>

          {toolMatrix.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No AI tools mapped yet. Add a role to track which tool and account this project uses.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {toolMatrix.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 flex-1 min-w-[260px]">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                        Role
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {entry.role_label}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                        Tool
                      </div>
                      <div className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
                        {entry.tool_name}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                        Account
                      </div>
                      <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200">
                        {entry.account_label}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                        Renewal
                      </div>
                      {entry.renewal_date ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${getRenewalPillClass(
                            entry.renewal_date
                          )}`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {entry.renewal_date}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </div>
                    {entry.notes && (
                      <div className="sm:col-span-4 text-xs text-slate-500 dark:text-slate-400">
                        {entry.notes}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleCopyEntry(entry)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                      title="One-click copy"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === entry.id ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setEditingTool(entry);
                        setToolModalOpen(true);
                      }}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit entry"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteToolEntry(entry)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Delete entry"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Project Credentials (Vault Scoped to Project) */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-500" />
                <span>Project Credentials</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hosting, email, API keys, and environment test users (Dev, Sandbox, Live)
              </p>
            </div>
            <button
              onClick={() => {
                setEditingVault(null);
                setVaultModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Credential</span>
            </button>
          </div>

          {projectVault.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No project-scoped credentials yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {projectVault.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="space-y-1 min-w-[240px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {entry.label}
                      </span>
                      {entry.environment && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30">
                          {entry.environment}
                        </span>
                      )}
                      {entry.renewal_date && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${getRenewalPillClass(
                            entry.renewal_date
                          )}`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {entry.renewal_date}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                      {entry.service_name && <span>{entry.service_name}</span>}
                      {entry.username && (
                        <UsernameField
                          value={entry.username}
                          label={entry.label}
                          compact
                          onCopy={() => onNotify(`Copied username for "${entry.label}"`)}
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <SecretField
                      value={entry.secret_value}
                      label={entry.label}
                      compact
                      onCopy={() => onNotify(`Copied secret for "${entry.label}"`)}
                    />
                    <button
                      onClick={() => {
                        setEditingVault(entry);
                        setVaultModalOpen(true);
                      }}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit credential"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteVaultEntry(entry)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Delete credential"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Project To-Dos */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Project To-Dos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tasks scoped to {activeProject.name}
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddProjectTodo}
            className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={newTodoTitle}
              onChange={(e) => setNewTodoTitle(e.target.value)}
              placeholder={`Add a task for ${activeProject.name}...`}
              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              disabled={!newTodoTitle.trim()}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white"
            >
              Add Task
            </button>
          </form>

          {projectTodos.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks for this project yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {projectTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <button
                    onClick={() => handleToggleTodo(todo.id)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                  >
                    {todo.is_done ? (
                      <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span
                      className={`text-sm truncate ${
                        todo.is_done
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {todo.title}
                    </span>
                  </button>
                  <button
                    onClick={() => handleDeleteTodo(todo.id)}
                    className="p-1 rounded text-slate-400 hover:text-red-500"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <ProjectModal
          isOpen={projectModalOpen}
          initialProject={editingProject}
          onClose={() => setProjectModalOpen(false)}
          onSave={handleSaveProject}
        />

        <ToolMatrixModal
          isOpen={toolModalOpen}
          initialEntry={editingTool}
          presets={presets}
          onClose={() => setToolModalOpen(false)}
          onSave={handleSaveToolEntry}
        />

        <VaultModal
          isOpen={vaultModalOpen}
          initialEntry={editingVault}
          projects={projects}
          defaultScope="project"
          defaultProjectId={activeProject.id}
          onClose={() => setVaultModalOpen(false)}
          onSave={handleSaveVaultEntry}
        />
      </div>
    );
  }

  // Card Grid View
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Projects
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage project setups, client handoff ownership, AI tool matrices, and credentials
          </p>
        </div>

        <button
          onClick={() => {
            setEditingProject(null);
            setProjectModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Upcoming Renewals Banner (independent of To-Dos) */}
      {upcomingRenewals.length > 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <CalendarClock className="w-4 h-4" />
            <span>Upcoming & Overdue Renewals ({upcomingRenewals.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {upcomingRenewals.slice(0, 8).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.project_id) onSelectProject(item.project_id);
                }}
                className={`text-left px-3 py-1.5 rounded-lg border text-xs transition-colors ${
                  item.days_until < 0
                    ? 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-900/60 dark:text-red-200'
                    : 'bg-white border-amber-200 text-slate-800 dark:bg-slate-900 dark:border-amber-800/50 dark:text-slate-200'
                }`}
              >
                <div className="font-semibold">{item.label}</div>
                <div className="text-[11px] opacity-80">
                  {item.detail} · {item.renewal_date} ({formatDaysUntil(item.days_until)})
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects by name, description, or owner..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 dark:text-slate-400 py-8">Loading projects...</div>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {search ? 'No projects match your search.' : 'No projects yet. Create your first project.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((project) => (
            <div
              key={project.id}
              onClick={() => onSelectProject(project.id)}
              className="group cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {project.name}
                  </h3>
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full border capitalize shrink-0 ${
                      STATUS_BADGE[project.status]
                    }`}
                  >
                    {project.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[2rem]">
                  {project.description || 'No description provided.'}
                </p>

                {(project.client_name ||
                  project.domain_owner ||
                  project.hosting_owner ||
                  project.repo_owner) && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px]">
                    {project.client_name && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-medium">
                        <User className="w-2.5 h-2.5" />
                        {project.client_name}
                      </span>
                    )}
                    {project.domain_owner && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        Domain: {project.domain_owner}
                      </span>
                    )}
                    {project.hosting_owner && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        Host: {project.hosting_owner}
                      </span>
                    )}
                    {project.repo_owner && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        Repo: {project.repo_owner}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5" />
                    {project.tool_count} {project.tool_count === 1 ? 'tool' : 'tools'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5" />
                    {project.todo_open_count} open
                  </span>
                  {project.vault_count > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" />
                      {project.vault_count}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => handleDuplicate(project, e)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Duplicate setup"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingProject(project);
                      setProjectModalOpen(true);
                    }}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Edit project"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => handleDeleteProject(project, e)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Delete project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ProjectModal
        isOpen={projectModalOpen}
        initialProject={editingProject}
        onClose={() => setProjectModalOpen(false)}
        onSave={handleSaveProject}
      />
    </div>
  );
};
