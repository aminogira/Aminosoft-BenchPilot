import React, { useState, useEffect, useCallback, useRef } from 'react';
import type { AccountPreset, LockStatus } from '@core/types/models';
import { Sidebar, type NavTab } from '@app/components/Sidebar';
import { ToastContainer, type ToastMessage } from '@app/components/Toast';
import { FullscreenHint } from '@app/components/FullscreenHint';
import { UsageModal } from '@app/components/UsageModal';
import { AboutModal } from '@app/components/AboutModal';
import { PasswordGeneratorModal } from '@app/components/PasswordGeneratorModal';
import { LockScreen } from '@app/components/LockScreen';
import { DecryptBackupModal } from '@app/components/DecryptBackupModal';
import { ProjectsPage } from '@app/pages/ProjectsPage';
import { TodosPage } from '@app/pages/TodosPage';
import { IdeasPage } from '@app/pages/IdeasPage';
import { PresetsPage } from '@app/pages/PresetsPage';
import { VaultPage } from '@app/pages/VaultPage';
import { SettingsPage } from '@app/pages/SettingsPage';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('projects');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [presets, setPresets] = useState<AccountPreset[]>([]);
  const [dbPath, setDbPath] = useState('');
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [usageOpen, setUsageOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [showFullscreenHint, setShowFullscreenHint] = useState(false);
  const fullscreenTimerRef = useRef<number | null>(null);

  const [lockStatus, setLockStatus] = useState<LockStatus | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  const [decryptModalMode, setDecryptModalMode] = useState<'merge' | 'replace' | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('benchpilot-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [themeLoaded, setThemeLoaded] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('benchpilot-theme', theme);
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      window.benchpilot.settings.setTheme(next).catch(() => {});
      return next;
    });
  }, []);

  const notify = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const loadPresets = useCallback(async () => {
    try {
      const list = await window.benchpilot.presets.list();
      setPresets(list);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load presets', 'error');
    }
  }, [notify]);

  useEffect(() => {
    window.benchpilot.settings
      .getTheme()
      .then((savedTheme) => {
        if (savedTheme === 'light' || savedTheme === 'dark') {
          setTheme(savedTheme);
        }
      })
      .catch(() => {})
      .finally(() => setThemeLoaded(true));

    window.benchpilot.settings
      .getLockStatus()
      .then((status) => {
        setLockStatus(status);
        if (!status.locked) {
          setUnlocked(true);
        }
      })
      .catch(() => setUnlocked(true));

    loadPresets();
    window.benchpilot.system
      .getDbPath()
      .then(setDbPath)
      .catch(() => {});

    const unsubFullscreen = window.benchpilot.events.onFullscreenChange((isFullscreen) => {
      if (fullscreenTimerRef.current !== null) {
        window.clearTimeout(fullscreenTimerRef.current);
        fullscreenTimerRef.current = null;
      }
      if (isFullscreen) {
        setShowFullscreenHint(true);
        fullscreenTimerRef.current = window.setTimeout(() => {
          setShowFullscreenHint(false);
          fullscreenTimerRef.current = null;
        }, 3000);
      } else {
        setShowFullscreenHint(false);
      }
    });
    const unsubUsage = window.benchpilot.events.onOpenUsage(() => setUsageOpen(true));
    const unsubAbout = window.benchpilot.events.onOpenAbout(() => setAboutOpen(true));

    return () => {
      unsubFullscreen();
      unsubUsage();
      unsubAbout();
      if (fullscreenTimerRef.current !== null) {
        window.clearTimeout(fullscreenTimerRef.current);
      }
    };
  }, [loadPresets]);

  const handleExportBackup = async (includeVaultSecrets = false) => {
    try {
      const res = await window.benchpilot.backup.exportJson({ includeVaultSecrets });
      if (!res.canceled) {
        notify(res.encrypted ? 'Exported encrypted JSON backup' : 'Exported JSON backup');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  const handleImportBackup = async (mode: 'merge' | 'replace', decryptionKey?: string) => {
    try {
      const res = await window.benchpilot.backup.importJson(mode, decryptionKey);
      if (res.needsKey) {
        setDecryptModalMode(mode);
        return;
      }
      if (!res.canceled) {
        notify(
          `Imported ${res.projectsImported} projects, ${res.todosImported} to-dos, ${res.ideasImported} ideas${
            res.vaultImported ? `, ${res.vaultImported} vault entries` : ''
          }`
        );
        await loadPresets();
        setRefreshSignal((s) => s + 1);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Import failed', 'error');
      if (decryptionKey) {
        throw err;
      }
    }
  };

  const handleIdeaPromoted = (projectId: number, projectName: string) => {
    notify(`Promoted "${projectName}" to Projects`);
    setSelectedProjectId(projectId);
    setActiveTab('projects');
    setRefreshSignal((s) => s + 1);
  };

  if (lockStatus === null || !themeLoaded) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950 text-slate-400 text-sm">
        Initializing workspace...
      </div>
    );
  }

  if (lockStatus.locked && !unlocked) {
    return <LockScreen lockStatus={lockStatus} onUnlocked={() => setUnlocked(true)} />;
  }

  return (
    <div className="h-full flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'projects') {
            setSelectedProjectId(null);
          }
        }}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenGenerator={() => setGeneratorOpen(true)}
        onExportBackup={() => handleExportBackup(false)}
        onImportBackup={(mode) => handleImportBackup(mode)}
        dbPath={dbPath}
      />

      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        {activeTab === 'projects' && (
          <ProjectsPage
            presets={presets}
            selectedProjectId={selectedProjectId}
            onSelectProject={setSelectedProjectId}
            onNotify={notify}
            refreshSignal={refreshSignal}
          />
        )}

        {activeTab === 'todos' && <TodosPage onNotify={notify} refreshSignal={refreshSignal} />}

        {activeTab === 'ideas' && (
          <IdeasPage
            onPromoted={handleIdeaPromoted}
            onNotify={notify}
            refreshSignal={refreshSignal}
          />
        )}

        {activeTab === 'vault' && <VaultPage onNotify={notify} refreshSignal={refreshSignal} />}

        {activeTab === 'presets' && (
          <PresetsPage presets={presets} onRefreshPresets={loadPresets} onNotify={notify} />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            onNotify={notify}
            onExportBackup={handleExportBackup}
            onImportBackup={(mode) => handleImportBackup(mode)}
          />
        )}
      </main>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <FullscreenHint visible={showFullscreenHint} />
      <UsageModal isOpen={usageOpen} onClose={() => setUsageOpen(false)} />
      <AboutModal isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
      <PasswordGeneratorModal
        isOpen={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onNotify={notify}
      />
      <DecryptBackupModal
        isOpen={decryptModalMode !== null}
        onClose={() => setDecryptModalMode(null)}
        onSubmitKey={async (key) => {
          if (!decryptModalMode) return;
          await handleImportBackup(decryptModalMode, key);
        }}
      />
    </div>
  );
};
