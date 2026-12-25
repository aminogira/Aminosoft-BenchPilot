import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface UsernameFieldProps {
  value: string;
  label?: string;
  onCopy?: (value: string) => void;
  compact?: boolean;
}

export const UsernameField: React.FC<UsernameFieldProps> = ({
  value,
  label = 'username',
  onCopy,
  compact = false,
}) => {
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await window.benchpilot.system.copyText(value);
    setCopied(true);
    onCopy?.(value);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
      <span>User:</span>
      <code className="font-mono text-slate-700 dark:text-slate-200">{value}</code>
      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1 rounded-md font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shrink-0 transition-colors ${
          compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
        }`}
        title={`Copy username for ${label}`}
      >
        {copied ? (
          <Check className="w-3 h-3 text-emerald-500" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </span>
  );
};
