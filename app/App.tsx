import React, { useState, useEffect, useCallback } from 'react';
import type { AccountPreset } from '@core/types/models';
import { Sidebar, type NavTab } from '@app/components/Sidebar';
import { ToastContainer, type ToastMessage } from '@app/components/Toast';
import { ProjectsPage } from '@app/pages/ProjectsPage';
import { TodosPage } from '@app/pages/TodosPage';
import { IdeasPage } from '@app/pages/IdeasPage';
import { PresetsPage } from '@app/pages/PresetsPage';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('projects');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [presets, setPresets] = useState<AccountPreset[]>([]);
  const [dbPath, setDbPath] = useState('');
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('benchpilot-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('benchpilot-theme', theme);
  }, [theme]);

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
    loadPresets();
    window.benchpilot.system
      .getDbPath()
      .then(setDbPath)
      .catch(() => {});
  }, [loadPresets]);

  const handleExportBackup = async () => {
    try {
      const res = await window.benchpilot.backup.exportJson();
      if (!res.canceled) {
        notify('Exported JSON backup');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Export failed', 'error');
    }
  };

  const handleImportBackup = async (mode: 'merge' | 'replace') => {
    try {
      const res = await window.benchpilot.backup.importJson(mode);
      if (!res.canceled) {
        notify(
          `Imported ${res.projectsImported} projects, ${res.todosImported} to-dos, ${res.ideasImported} ideas`
        );
        await loadPresets();
        setRefreshSignal((s) => s + 1);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Import failed', 'error');
    }
  };

  const handleIdeaPromoted = (projectId: number, projectName: string) => {
    notify(`Promoted "${projectName}" to Projects`);
    setSelectedProjectId(projectId);
    setActiveTab('projects');
    setRefreshSignal((s) => s + 1);
  };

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
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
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

        {activeTab === 'presets' && (
          <PresetsPage presets={presets} onRefreshPresets={loadPresets} onNotify={notify} />
        )}
      </main>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};
