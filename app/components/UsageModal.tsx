import React, { useEffect, useState } from 'react';
import { X, BookOpen } from 'lucide-react';

interface UsageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs text-indigo-700 dark:text-indigo-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const UsageModal: React.FC<UsageModalProps> = ({ isOpen, onClose }) => {
  const [markdown, setMarkdown] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    window.benchpilot.system
      .getUsageDoc()
      .then(setMarkdown)
      .catch(() => setMarkdown('# Usage Guide\n\nUnable to load usage guide.'));
  }, [isOpen]);

  if (!isOpen) return null;

  const lines = markdown.split(/\r?\n/);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[82vh] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Usage Guide
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Close usage guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {lines.map((line, idx) => {
            const trimmed = line.trim();
            if (!trimmed) {
              return <div key={idx} className="h-1" />;
            }
            if (trimmed.startsWith('# ')) {
              return (
                <h1 key={idx} className="text-lg font-bold text-slate-900 dark:text-white pt-1">
                  {trimmed.slice(2)}
                </h1>
              );
            }
            if (trimmed.startsWith('## ')) {
              return (
                <h2
                  key={idx}
                  className="text-sm font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 pt-3"
                >
                  {trimmed.slice(3)}
                </h2>
              );
            }
            if (trimmed.startsWith('### ')) {
              return (
                <h3 key={idx} className="text-sm font-semibold text-slate-900 dark:text-white pt-2">
                  {trimmed.slice(4)}
                </h3>
              );
            }
            if (trimmed.startsWith('- ')) {
              return (
                <div key={idx} className="flex gap-2 pl-2">
                  <span className="text-indigo-500">•</span>
                  <div>{renderInlineMarkdown(trimmed.slice(2))}</div>
                </div>
              );
            }
            return <p key={idx}>{renderInlineMarkdown(trimmed)}</p>;
          })}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
