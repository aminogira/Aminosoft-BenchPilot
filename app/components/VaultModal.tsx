import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Wand2, X } from 'lucide-react';
import type {
  CreateVaultEntryInput,
  ProjectWithStats,
  VaultCategory,
  VaultEntry,
  VaultScope,
} from '@core/types/models';
import { PasswordGeneratorModal } from '@app/components/PasswordGeneratorModal';

interface VaultModalProps {
  isOpen: boolean;
  initialEntry?: VaultEntry | null;
  projects: ProjectWithStats[];
  defaultScope?: VaultScope;
  defaultProjectId?: number | null;
  onClose: () => void;
  onSave: (data: CreateVaultEntryInput) => Promise<void>;
}

const CATEGORIES: Array<{ value: VaultCategory; label: string }> = [
  { value: 'hosting', label: 'Hosting Server' },
  { value: 'email', label: 'Email Service / Account' },
  { value: 'social', label: 'Social Media (Facebook, X, etc.)' },
  { value: 'ai', label: 'AI Account (ChatGPT, Claude, Gemini)' },
  { value: 'api_key', label: 'API Key / Token' },
  { value: 'test_user', label: 'Test User Credential' },
  { value: 'database', label: 'Database' },
  { value: 'domain', label: 'Domain / DNS' },
  { value: 'other', label: 'Other' },
];

const ENVIRONMENTS = ['Dev', 'Sandbox', 'Staging', 'Live', 'Production', 'QA'];

export const VaultModal: React.FC<VaultModalProps> = ({
  isOpen,
  initialEntry,
  projects,
  defaultScope = 'global',
  defaultProjectId = null,
  onClose,
  onSave,
}) => {
  const [scope, setScope] = useState<VaultScope>(defaultScope);
  const [projectId, setProjectId] = useState<number | null>(defaultProjectId);
  const [category, setCategory] = useState<VaultCategory>('hosting');
  const [environment, setEnvironment] = useState('');
  const [label, setLabel] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [username, setUsername] = useState('');
  const [secretValue, setSecretValue] = useState('');
  const [url, setUrl] = useState('');
  const [renewalDate, setRenewalDate] = useState('');
  const [notes, setNotes] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setScope(initialEntry?.scope ?? defaultScope);
      setProjectId(
        initialEntry?.project_id ??
          defaultProjectId ??
          (projects.length > 0 ? projects[0].id : null)
      );
      setCategory(
        initialEntry?.category ?? (defaultScope === 'personal' ? 'email' : 'hosting')
      );
      setEnvironment(initialEntry?.environment ?? '');
      setLabel(initialEntry?.label ?? '');
      setServiceName(initialEntry?.service_name ?? '');
      setUsername(initialEntry?.username ?? '');
      setSecretValue(initialEntry?.secret_value ?? '');
      setUrl(initialEntry?.url ?? '');
      setRenewalDate(initialEntry?.renewal_date ?? '');
      setNotes(initialEntry?.notes ?? '');
      setShowSecret(false);
    }
  }, [isOpen, initialEntry, defaultScope, defaultProjectId, projects]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    if (scope === 'project' && projectId === null) return;
    setSaving(true);
    try {
      await onSave({
        scope,
        project_id: scope === 'project' ? projectId : null,
        category,
        environment: environment.trim(),
        label: label.trim(),
        service_name: serviceName.trim(),
        username: username.trim(),
        secret_value: secretValue,
        url: url.trim(),
        renewal_date: renewalDate.trim() || null,
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {initialEntry ? 'Edit Credential' : 'Add Vault Credential'}
            </h2>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Scope
                </label>
                <select
                  value={scope}
                  onChange={(e) => {
                    const nextScope = e.target.value as VaultScope;
                    setScope(nextScope);
                    if (!initialEntry && nextScope === 'personal' && category === 'hosting') {
                      setCategory('email');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="global">Global (Shared)</option>
                  <option value="personal">Personal Account</option>
                  <option value="project">Project-Scoped</option>
                </select>
              </div>

              {scope === 'project' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Project *
                  </label>
                  <select
                    value={projectId ?? ''}
                    onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {projects.length === 0 ? (
                      <option value="">No projects available</option>
                    ) : (
                      projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VaultCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {scope === 'project' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as VaultCategory)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Environment (Dev / Sandbox / Live)
                  </label>
                  <input
                    type="text"
                    value={environment}
                    onChange={(e) => setEnvironment(e.target.value)}
                    list="vault-env-list"
                    placeholder="e.g. Dev, Sandbox, Live"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <datalist id="vault-env-list">
                    {ENVIRONMENTS.map((env) => (
                      <option key={env} value={env} />
                    ))}
                  </datalist>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Label *
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={
                    scope === 'personal'
                      ? 'e.g. Personal Gmail, Facebook, ChatGPT, X'
                      : 'e.g. Primary VPS Root / Sandbox Admin'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Service / Provider
                </label>
                <input
                  type="text"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  placeholder={
                    scope === 'personal'
                      ? 'e.g. Google, Meta, OpenAI, X'
                      : 'e.g. Hetzner, Resend, OpenAI'
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Username / Email
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. admin@example.com"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Renewal Date (Optional)
                </label>
                <input
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Password / API Key / Token
                </label>
                <button
                  type="button"
                  onClick={() => setGeneratorOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Generate Password</span>
                </button>
              </div>
              <div className="relative">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={secretValue}
                  onChange={(e) => setSecretValue(e.target.value)}
                  placeholder="Enter password, token, or API key..."
                  className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  title={showSecret ? 'Hide secret' : 'Reveal secret'}
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                URL / Endpoint (Optional)
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes, SSH port, recovery hints..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !label.trim() || (scope === 'project' && projectId === null)}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white"
              >
                {saving ? 'Saving...' : initialEntry ? 'Save Changes' : 'Save Credential'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <PasswordGeneratorModal
        isOpen={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onUsePassword={(pwd) => setSecretValue(pwd)}
      />
    </>
  );
};
