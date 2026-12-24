import React, { useEffect, useState } from 'react';
import { X, ExternalLink } from 'lucide-react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  const [version, setVersion] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    window.benchpilot.system
      .getAppVersion()
      .then(setVersion)
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleOpenWebsite = () => {
    window.benchpilot.system.openExternal('https://aminosoftglobal.com/').catch(() => {});
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            About Aminosoft BenchPilot
          </h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label="Close about dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
              BP
            </div>
            <div>
              <div className="text-base font-semibold text-slate-900 dark:text-white">
                Aminosoft BenchPilot
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {version ? `Version ${version} · ` : ''}MIT Open Source
              </div>
            </div>
          </div>

          <p className="leading-relaxed">
            A standalone, offline-first desktop workspace backed by local SQLite for managing
            projects, client info and handoff ownership, AI tool matrices, renewal dates, global
            and project-scoped password vaults, sequential prompts, to-dos, and next project ideas
            — with optional app lock, TOTP 2FA, and encrypted backups.
          </p>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              MIT Open Source License
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              You are free to use, copy, modify, and share this software—including for commercial
              projects—as long as you keep the original copyright and license notice. It is
              provided &ldquo;AS IS&rdquo; with no warranty.
            </p>
            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Maintained by Aminosoft Global
              </span>
              <button
                type="button"
                onClick={handleOpenWebsite}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                <span>aminosoftglobal.com</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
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
