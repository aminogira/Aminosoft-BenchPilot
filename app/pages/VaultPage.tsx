import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  Globe,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  CreateVaultEntryInput,
  ProjectWithStats,
  VaultCategory,
  VaultEntry,
  VaultScope,
} from '@core/types/models';
import { SecretField } from '@app/components/SecretField';
import { VaultModal } from '@app/components/VaultModal';
import { PasswordGeneratorModal } from '@app/components/PasswordGeneratorModal';

interface VaultPageProps {
  onNotify: (text: string, type?: 'success' | 'error') => void;
  refreshSignal: number;
}

const CATEGORY_LABELS: Record<VaultCategory, string> = {
  hosting: 'Hosting',
  email: 'Email',
  api_key: 'API Key',
  test_user: 'Test User',
  database: 'Database',
  domain: 'Domain',
  other: 'Other',
};

function getRenewalBadgeClass(renewalDate: string): string {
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

export const VaultPage: React.FC<VaultPageProps> = ({ onNotify, refreshSignal }) => {
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [projects, setProjects] = useState<ProjectWithStats[]>([]);
  const [scope, setScope] = useState<'all' | VaultScope>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<number | 'all'>('all');
  const [category, setCategory] = useState<VaultCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<VaultEntry | null>(null);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [copiedUserKey, setCopiedUserKey] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [projList, vaultList] = await Promise.all([
        window.benchpilot.projects.list(),
        window.benchpilot.vault.list({
          scope,
          projectId:
            scope === 'project' && selectedProjectId !== 'all' ? selectedProjectId : undefined,
          category,
          search,
        }),
      ]);
      setProjects(projList);
      setEntries(vaultList);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load Password Vault', 'error');
    } finally {
      setLoading(false);
    }
  }, [scope, selectedProjectId, category, search, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const handleSave = async (data: CreateVaultEntryInput) => {
    if (editingEntry) {
      await window.benchpilot.vault.update(editingEntry.id, data);
      onNotify(`Updated "${data.label}"`);
    } else {
      await window.benchpilot.vault.create(data);
      onNotify(`Saved "${data.label}"`);
    }
    await loadData();
  };

  const handleDelete = async (entry: VaultEntry) => {
    if (!window.confirm(`Delete credential "${entry.label}"?`)) return;
    await window.benchpilot.vault.delete(entry.id);
    onNotify(`Deleted "${entry.label}"`);
    await loadData();
  };

  const handleCopyUsername = async (key: string, value: string) => {
    if (!value) return;
    await window.benchpilot.system.copyText(value);
    setCopiedUserKey(key);
    onNotify('Copied username');
    setTimeout(() => setCopiedUserKey((prev) => (prev === key ? null : prev)), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Password Vault
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Global shared infrastructure and project-scoped credentials with masked secrets
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setGeneratorOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <Wand2 className="w-4 h-4 text-indigo-500" />
            <span>Generator</span>
          </button>
          <button
            onClick={() => {
              setEditingEntry(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add Credential</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'global', label: 'Global Credentials' },
              { id: 'project', label: 'Project Credentials' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setScope(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                scope === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {scope === 'project' && (
          <select
            value={selectedProjectId}
            onChange={(e) =>
              setSelectedProjectId(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as VaultCategory | 'all')}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="all">All Categories</option>
          {Object.entries(CATEGORY_LABELS).map(([val, text]) => (
            <option key={val} value={val}>
              {text}
            </option>
          ))}
        </select>

        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search label, service, username, environment..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Vault List */}
      {loading ? (
        <div className="text-sm text-slate-500 dark:text-slate-400 py-8">Loading vault...</div>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
          <Shield className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No credentials found. Add Global credentials (shared hosting, email, API keys) or
            Project-scoped credentials (including Dev/Sandbox/Live test users).
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
            >
              <div className="space-y-1.5 min-w-[260px] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {entry.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${
                      entry.scope === 'global'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                    }`}
                  >
                    {entry.scope === 'global' ? (
                      <Globe className="w-3 h-3" />
                    ) : (
                      <FolderKanban className="w-3 h-3" />
                    )}
                    {entry.scope === 'global' ? 'Global' : entry.project_name ?? 'Project'}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {CATEGORY_LABELS[entry.category]}
                  </span>
                  {entry.environment && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30">
                      {entry.environment}
                    </span>
                  )}
                  {entry.renewal_date && (
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${getRenewalBadgeClass(
                        entry.renewal_date
                      )}`}
                    >
                      <CalendarClock className="w-3 h-3" />
                      Renews {entry.renewal_date}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {entry.service_name && <span>Service: {entry.service_name}</span>}
                  {entry.username && (
                    <span className="inline-flex items-center gap-1">
                      <span>User:</span>
                      <code className="font-mono text-slate-700 dark:text-slate-200">
                        {entry.username}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopyUsername(`u-${entry.id}`, entry.username)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        title="Copy username"
                      >
                        {copiedUserKey === `u-${entry.id}` ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </span>
                  )}
                  {entry.url && (
                    <span className="truncate max-w-[220px] font-mono text-[11px]">
                      {entry.url}
                    </span>
                  )}
                </div>

                {entry.notes && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">{entry.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <SecretField
                  value={entry.secret_value}
                  label={entry.label}
                  onCopy={() => onNotify(`Copied secret for "${entry.label}"`)}
                />
                <button
                  onClick={() => {
                    setEditingEntry(entry);
                    setModalOpen(true);
                  }}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Edit credential"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(entry)}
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

      <VaultModal
        isOpen={modalOpen}
        initialEntry={editingEntry}
        projects={projects}
        defaultScope={scope === 'project' ? 'project' : 'global'}
        defaultProjectId={selectedProjectId === 'all' ? null : selectedProjectId}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <PasswordGeneratorModal
        isOpen={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onNotify={onNotify}
      />
    </div>
  );
};
