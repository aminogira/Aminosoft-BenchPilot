import React, { useEffect, useState } from 'react';
import { X, ExternalLink } from 'lucide-react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  const [version, setVersion] = useState('0.1.0');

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
                Version {version} · MIT Open Source
              </div>
            </div>
          </div>

          <p className="leading-relaxed">
            A standalone, offline-first desktop workspace for managing projects, AI tool matrices,
            to-dos, and project ideas using a local SQLite database — with no login and no external
            server required.
          </p>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Maintained as an open-source project with contributions from Aminosoft Global.
            </p>
            <button
              type="button"
              onClick={handleOpenWebsite}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              <span>https://aminosoftglobal.com/</span>
              <ExternalLink className="w-3 h-3" />
            </button>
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
