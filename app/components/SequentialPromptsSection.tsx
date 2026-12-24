import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { IdeaPromptEntry } from '@core/types/models';

interface SequentialPromptsSectionProps {
  prompts: IdeaPromptEntry[];
  onChange: (nextPrompts: IdeaPromptEntry[]) => void | Promise<void>;
  onNotify?: (text: string, type?: 'success' | 'error') => void;
  subtitle?: string;
}

export const SequentialPromptsSection: React.FC<SequentialPromptsSectionProps> = ({
  prompts,
  onChange,
  onNotify,
  subtitle,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const handleAppend = async () => {
    if (!newTitle.trim() && !newContent.trim()) return;
    const next: IdeaPromptEntry = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: newTitle.trim() || `Step ${prompts.length + 1}`,
      content: newContent.trim(),
      proceeded: false,
    };
    await onChange([...prompts, next]);
    setNewTitle('');
    setNewContent('');
  };

  const handleCopy = async (prompt: IdeaPromptEntry) => {
    await window.benchpilot.system.copyText(prompt.content);
    setCopiedId(prompt.id);
    onNotify?.(`Copied prompt "${prompt.title}"`);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === prompt.id ? null : prev));
    }, 1800);
  };

  const handleToggleProceeded = async (index: number) => {
    const updated = prompts.map((p, idx) =>
      idx === index ? { ...p, proceeded: !p.proceeded } : p
    );
    await onChange(updated);
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= prompts.length) return;
    const copy = [...prompts];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    await onChange(copy);
  };

  const handleStartEdit = (prompt: IdeaPromptEntry) => {
    setEditingId(prompt.id);
    setEditTitle(prompt.title);
    setEditContent(prompt.content);
  };

  const handleSaveEdit = async (index: number) => {
    if (!editTitle.trim() && !editContent.trim()) return;
    const updated = prompts.map((p, idx) =>
      idx === index
        ? {
            ...p,
            title: editTitle.trim() || `Step ${index + 1}`,
            content: editContent.trim(),
          }
        : p
    );
    await onChange(updated);
    setEditingId(null);
  };

  const handleDelete = async (index: number) => {
    const target = prompts[index];
    if (!window.confirm(`Delete prompt "#${index + 1} · ${target.title}"?`)) {
      return;
    }
    await onChange(prompts.filter((_, i) => i !== index));
    if (editingId === target.id) {
      setEditingId(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListOrdered className="w-4 h-4 text-indigo-500" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Sequential Prompts ({prompts.length})
          </span>
        </div>
        {subtitle && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</span>
        )}
      </div>

      {prompts.length > 0 && (
        <div className="space-y-2">
          {prompts.map((p, idx) => {
            const isCopied = copiedId === p.id;
            const isEditing = editingId === p.id;

            return (
              <div
                key={p.id}
                className={`rounded-lg border p-3 space-y-2 transition-colors ${
                  p.proceeded
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder={`Prompt #${idx + 1} title`}
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <textarea
                      rows={3}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      placeholder="Prompt content..."
                      className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 rounded text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(idx)}
                        className="px-2.5 py-1 rounded text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
                      >
                        Save Prompt
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          #{idx + 1} · {p.title}
                        </span>
                        {p.proceeded && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            Proceeded
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <label
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer px-1.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800"
                          title="Mark whether this prompt has been proceeded"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(p.proceeded)}
                            onChange={() => handleToggleProceeded(idx)}
                            className="rounded accent-emerald-600"
                          />
                          <span>Proceeded</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => handleCopy(p)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium border transition-colors ${
                            isCopied
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                          title="Copy prompt content"
                        >
                          {isCopied ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{isCopied ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStartEdit(p)}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          title="Edit prompt"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMove(idx, 1)}
                          disabled={idx === prompts.length - 1}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(idx)}
                          className="p-1 rounded text-slate-400 hover:text-red-500"
                          title="Delete prompt"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                      {p.content}
                    </p>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Append Prompt One by One */}
      <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-3 space-y-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={`Prompt #${prompts.length + 1} title (e.g. Scaffold API & DB)`}
          className="w-full px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <textarea
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Paste or write prompt content..."
          className="w-full px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAppend}
            disabled={!newTitle.trim() && !newContent.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Append Prompt</span>
          </button>
        </div>
      </div>
    </div>
  );
};
