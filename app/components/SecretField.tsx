import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff } from 'lucide-react';

interface SecretFieldProps {
  value: string;
  label?: string;
  onCopy?: (value: string) => void;
  compact?: boolean;
}

export const SecretField: React.FC<SecretFieldProps> = ({
  value,
  label = 'secret',
  onCopy,
  compact = false,
}) => {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!value) return;
    await window.benchpilot.system.copyText(value);
    setCopied(true);
    onCopy?.(value);
    setTimeout(() => setCopied(false), 1500);
  };

  if (!value) {
    return <span className="text-xs text-slate-400 italic">Not set</span>;
  }

  return (
    <div className="inline-flex items-center gap-1.5 max-w-full">
      <div
        className={`inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ${
          compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1 text-xs'
        } font-mono text-slate-800 dark:text-slate-200 min-w-0`}
      >
        <span className="truncate max-w-[180px] sm:max-w-[240px]">
          {revealed ? value : '••••••••••••'}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setRevealed((r) => !r);
          }}
          className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          title={revealed ? `Hide ${label}` : `Reveal ${label}`}
        >
          {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
        </button>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0 transition-colors"
        title={`Copy ${label}`}
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-500" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
};
