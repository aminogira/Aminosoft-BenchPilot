import React, { useState, useEffect, useCallback } from 'react';
import { Check, Copy, RefreshCw, Wand2, X } from 'lucide-react';
import {
  DEFAULT_PASSWORD_OPTIONS,
  estimatePasswordStrength,
  generatePassword,
  type PasswordGeneratorOptions,
} from '@core/utils/passwordGenerator';

interface PasswordGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUsePassword?: (password: string) => void;
  onNotify?: (text: string, type?: 'success' | 'error') => void;
}

export const PasswordGeneratorModal: React.FC<PasswordGeneratorModalProps> = ({
  isOpen,
  onClose,
  onUsePassword,
  onNotify,
}) => {
  const [options, setOptions] = useState<PasswordGeneratorOptions>(DEFAULT_PASSWORD_OPTIONS);
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);

  const regenerate = useCallback((opts: PasswordGeneratorOptions) => {
    setPassword(generatePassword(opts));
    setCopied(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      regenerate(options);
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const strength = estimatePasswordStrength(password);
  const strengthColor =
    strength.label === 'Very Strong'
      ? 'text-emerald-600 dark:text-emerald-400'
      : strength.label === 'Strong'
        ? 'text-indigo-600 dark:text-indigo-400'
        : strength.label === 'Fair'
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-red-600 dark:text-red-400';

  const handleOptionChange = <K extends keyof PasswordGeneratorOptions>(
    key: K,
    value: PasswordGeneratorOptions[K]
  ) => {
    const next = { ...options, [key]: value };
    // Ensure at least one character class stays enabled
    if (!next.uppercase && !next.lowercase && !next.numbers && !next.symbols) {
      next.lowercase = true;
    }
    setOptions(next);
    regenerate(next);
  };

  const handleCopy = async () => {
    if (!password) return;
    await window.benchpilot.system.copyText(password);
    setCopied(true);
    onNotify?.('Copied generated password');
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Wand2 className="w-4 h-4 text-indigo-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Password Generator
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Generated Output */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={password}
                className="flex-1 px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm text-slate-900 dark:text-white select-all focus:outline-none"
              />
              <button
                type="button"
                onClick={() => regenerate(options)}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                title="Generate new password"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Strength:</span>
              <span className={`font-semibold ${strengthColor}`}>{strength.label}</span>
            </div>
          </div>

          {/* Length */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>Length</span>
              <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {options.length}
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={64}
              value={options.length}
              onChange={(e) => handleOptionChange('length', Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          {/* Character options */}
          <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.uppercase}
                onChange={(e) => handleOptionChange('uppercase', e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Uppercase (A-Z)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.lowercase}
                onChange={(e) => handleOptionChange('lowercase', e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Lowercase (a-z)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.numbers}
                onChange={(e) => handleOptionChange('numbers', e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Numbers (0-9)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={options.symbols}
                onChange={(e) => handleOptionChange('symbols', e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Symbols (!@#$...)</span>
            </label>
            <label className="col-span-2 flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={options.excludeAmbiguous}
                onChange={(e) => handleOptionChange('excludeAmbiguous', e.target.checked)}
                className="rounded accent-indigo-600"
              />
              <span>Exclude ambiguous characters (0, O, 1, l, I)</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Close
            </button>
            {onUsePassword && (
              <button
                type="button"
                onClick={() => {
                  onUsePassword(password);
                  onClose();
                }}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Use Password
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
