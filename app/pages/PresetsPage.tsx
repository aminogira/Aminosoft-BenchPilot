import React, { useState } from 'react';
import { Plus, Trash2, Copy, Check } from 'lucide-react';
import type { AccountPreset } from '@core/types/models';

interface PresetsPageProps {
  presets: AccountPreset[];
  onRefreshPresets: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

export const PresetsPage: React.FC<PresetsPageProps> = ({
  presets,
  onRefreshPresets,
  onNotify,
}) => {
  const [label, setLabel] = useState('');
  const [providerHint, setProviderHint] = useState('');
  const [notes, setNotes] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    try {
      await window.benchpilot.presets.create({
        label: label.trim(),
        provider_hint: providerHint.trim(),
        notes: notes.trim(),
      });
      setLabel('');
      setProviderHint('');
      setNotes('');
      onNotify('Added account preset');
      await onRefreshPresets();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add preset', 'error');
    }
  };

  const handleDelete = async (preset: AccountPreset) => {
    await window.benchpilot.presets.delete(preset.id);
    onNotify(`Deleted preset "${preset.label}"`);
    await onRefreshPresets();
  };

  const handleCopy = async (preset: AccountPreset) => {
    await window.benchpilot.system.copyText(preset.label);
    setCopiedId(preset.id);
    onNotify(`Copied "${preset.label}"`);
    setTimeout(() => setCopiedId((prev) => (prev === preset.id ? null : prev)), 1500);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Account Presets
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Reusable account labels for one-click selection in any project&apos;s AI Tool Matrix
        </p>
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-center"
      >
        <input
          type="text"
          required
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Account label * (e.g. aminogira)"
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <input
          type="text"
          value={providerHint}
          onChange={(e) => setProviderHint(e.target.value)}
          placeholder="Provider (e.g. Google, GitHub)"
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional)"
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={!label.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white"
        >
          <Plus className="w-4 h-4" />
          <span>Add Preset</span>
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {presets.map((preset) => (
          <div
            key={preset.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                  {preset.label}
                </span>
                {preset.provider_hint && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                    {preset.provider_hint}
                  </span>
                )}
              </div>
              {preset.notes && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {preset.notes}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => handleCopy(preset)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Copy account label"
              >
                {copiedId === preset.id ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                onClick={() => handleDelete(preset)}
                className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Delete preset"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
