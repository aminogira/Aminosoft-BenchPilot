import React, { useState, useEffect, useCallback } from 'react';
import { FileText, ListOrdered, Pencil, Plus, Rocket, Tag, Trash2 } from 'lucide-react';
import type { ProjectIdea, UpdateIdeaInput } from '@core/types/models';
import { IdeaEditorModal } from '@app/components/IdeaEditorModal';

interface IdeasPageProps {
  onPromoted: (projectId: number, projectName: string) => void;
  onNotify: (text: string, type?: 'success' | 'error') => void;
  refreshSignal: number;
}

export const IdeasPage: React.FC<IdeasPageProps> = ({
  onPromoted,
  onNotify,
  refreshSignal,
}) => {
  const [ideas, setIdeas] = useState<ProjectIdea[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [editingIdea, setEditingIdea] = useState<ProjectIdea | null>(null);

  const loadIdeas = useCallback(async () => {
    try {
      const list = await window.benchpilot.ideas.list();
      setIdeas(list);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load ideas', 'error');
    }
  }, [onNotify]);

  useEffect(() => {
    loadIdeas();
  }, [loadIdeas, refreshSignal]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    await window.benchpilot.ideas.create({
      title: title.trim(),
      summary: summary.trim(),
      tags,
    });
    setTitle('');
    setSummary('');
    setTagsInput('');
    onNotify('Added project idea');
    await loadIdeas();
  };

  const handleSaveEdit = async (id: number, data: UpdateIdeaInput) => {
    await window.benchpilot.ideas.update(id, data);
    onNotify('Updated idea');
    await loadIdeas();
  };

  const handleDelete = async (id: number) => {
    await window.benchpilot.ideas.delete(id);
    onNotify('Deleted idea');
    await loadIdeas();
  };

  const handlePromote = async (idea: ProjectIdea) => {
    const project = await window.benchpilot.ideas.promoteToProject(idea.id);
    await loadIdeas();
    onPromoted(project.id, project.name);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Next Project Ideas
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Capture concepts, refine details & sequential prompts, and promote them into active
          projects
        </p>
      </div>

      {/* Add Idea Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Idea title *"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Tags (comma-separated, e.g. ai, desktop, cli)"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Short summary of the idea..."
            className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white"
          >
            <Plus className="w-4 h-4" />
            <span>Add Idea</span>
          </button>
        </div>
      </form>

      {/* Ideas Card Grid */}
      {ideas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
          No ideas in the backlog yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {ideas.map((idea) => (
            <div
              key={idea.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {idea.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {idea.summary || 'No summary provided.'}
                </p>

                {(idea.details || idea.prompts.length > 0 || idea.references_text) && (
                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {idea.prompts.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-medium">
                        <ListOrdered className="w-3 h-3" />
                        {idea.prompts.length} {idea.prompts.length === 1 ? 'prompt' : 'prompts'}
                      </span>
                    )}
                    {(idea.details || idea.prompt_notes || idea.references_text) && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                        <FileText className="w-3 h-3" />
                        Rich notes attached
                      </span>
                    )}
                  </div>
                )}

                {idea.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {idea.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <Tag className="w-2.5 h-2.5" />
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  onClick={() => handlePromote(idea)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Promote to Project</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setEditingIdea(idea)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Edit details & prompts"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => handleDelete(idea.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Delete idea"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <IdeaEditorModal
        isOpen={editingIdea !== null}
        idea={editingIdea}
        onClose={() => setEditingIdea(null)}
        onSave={handleSaveEdit}
        onNotify={onNotify}
      />
    </div>
  );
};
