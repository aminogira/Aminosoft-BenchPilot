import React, { useState, useEffect, useCallback } from 'react';
import { CheckSquare, Square, Trash2, Plus } from 'lucide-react';
import type { ProjectWithStats, TodoItem, TodoPriority } from '@core/types/models';

interface TodosPageProps {
  onNotify: (text: string, type?: 'success' | 'error') => void;
  refreshSignal: number;
}

const PRIORITY_STYLE: Record<TodoPriority, string> = {
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  medium: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  high: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
};

export const TodosPage: React.FC<TodosPageProps> = ({ onNotify, refreshSignal }) => {
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [projects, setProjects] = useState<ProjectWithStats[]>([]);
  const [scope, setScope] = useState<'all' | 'global' | 'project'>('all');
  const [filterProjectId, setFilterProjectId] = useState<number | ''>('');

  const [title, setTitle] = useState('');
  const [newProjectId, setNewProjectId] = useState<string>('global');
  const [priority, setPriority] = useState<TodoPriority>('medium');

  const loadData = useCallback(async () => {
    try {
      const [projList, todoList] = await Promise.all([
        window.benchpilot.projects.list(),
        window.benchpilot.todos.list(
          scope === 'project' && filterProjectId !== ''
            ? { scope: 'project', projectId: Number(filterProjectId) }
            : scope === 'global'
              ? { scope: 'global' }
              : { scope: 'all' }
        ),
      ]);
      setProjects(projList);
      setTodos(todoList);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load to-dos', 'error');
    }
  }, [scope, filterProjectId, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await window.benchpilot.todos.create({
      title: title.trim(),
      project_id: newProjectId === 'global' ? null : Number(newProjectId),
      priority,
    });
    setTitle('');
    await loadData();
  };

  const handleToggle = async (id: number) => {
    await window.benchpilot.todos.toggle(id);
    await loadData();
  };

  const handleDelete = async (id: number) => {
    await window.benchpilot.todos.delete(id);
    await loadData();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          To-Do List
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track global tasks and project-specific deliverables
        </p>
      </div>

      {/* Add To-Do Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap gap-2.5 items-center"
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new to-do..."
          className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <select
          value={newProjectId}
          onChange={(e) => setNewProjectId(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
        >
          <option value="global">Global (No Project)</option>
          {projects.map((p) => (
            <option key={p.id} value={String(p.id)}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as TodoPriority)}
          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
        <button
          type="submit"
          disabled={!title.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white"
        >
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'global', 'project'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setScope(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
              scope === tab
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab === 'all' ? 'All Tasks' : tab === 'global' ? 'Global Only' : 'By Project'}
          </button>
        ))}

        {scope === 'project' && (
          <select
            value={filterProjectId}
            onChange={(e) =>
              setFilterProjectId(e.target.value === '' ? '' : Number(e.target.value))
            }
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="">Select a project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800">
        {todos.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No to-dos in this view.
          </div>
        ) : (
          todos.map((todo) => (
            <div
              key={todo.id}
              className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
            >
              <button
                onClick={() => handleToggle(todo.id)}
                className="flex items-center gap-3 flex-1 min-w-0 text-left"
              >
                {todo.is_done ? (
                  <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span
                  className={`text-sm truncate ${
                    todo.is_done
                      ? 'line-through text-slate-400 dark:text-slate-500'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {todo.title}
                </span>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {todo.project_name ?? 'Global'}
                </span>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-md capitalize font-medium ${
                    PRIORITY_STYLE[todo.priority]
                  }`}
                >
                  {todo.priority}
                </span>
                <button
                  onClick={() => handleDelete(todo.id)}
                  className="p-1 rounded text-slate-400 hover:text-red-500"
                  title="Delete to-do"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
