import type Database from 'better-sqlite3';

interface SeedToolEntry {
  role_label: string;
  tool_name: string;
  account_label: string;
  notes: string;
}

const SAMPLE_PROJECT_TOOLS: SeedToolEntry[] = [
  {
    role_label: 'Design',
    tool_name: 'Gemini',
    account_label: 'Personal',
    notes: 'UI concepts, layout exploration, and design copy',
  },
  {
    role_label: 'Marketing Photo',
    tool_name: 'Gemini',
    account_label: 'Office',
    notes: 'Social creatives and campaign visual assets',
  },
  {
    role_label: 'Marketing Video',
    tool_name: 'Flow',
    account_label: 'Team',
    notes: 'Promo reels and product walkthrough clips',
  },
  {
    role_label: 'Development',
    tool_name: 'Antigravity',
    account_label: 'Personal',
    notes: 'Core implementation, refactoring, and tests',
  },
  {
    role_label: 'Code Review',
    tool_name: 'GitHub Copilot',
    account_label: 'Client',
    notes: 'PR review and diff sanity checks',
  },
];

const DEFAULT_ACCOUNT_PRESETS = [
  { label: 'Personal', provider_hint: 'Personal', notes: 'Personal AI tools and experiments' },
  { label: 'Office', provider_hint: 'Work', notes: 'Workstation or company-managed account' },
  { label: 'Sample', provider_hint: 'Demo', notes: 'Placeholder account label for templates' },
  { label: 'Team', provider_hint: 'Shared', notes: 'Shared team or organization seat' },
  { label: 'Client', provider_hint: 'External', notes: 'Client-owned workspace or repository' },
];

const LEGACY_PRESET_LABELS = ['aminogira', 'bandara', 'kanishka', 'aminosoft'];

/**
 * Removes stale legacy preset labels from existing local databases and ensures
 * generic presets exist if those legacy presets were removed or the table is empty.
 */
export function sanitizeLegacySeedData(db: Database.Database): void {
  const placeholders = LEGACY_PRESET_LABELS.map(() => '?').join(', ');
  const deleteResult = db
    .prepare(`DELETE FROM account_presets WHERE lower(label) IN (${placeholders})`)
    .run(...LEGACY_PRESET_LABELS);

  const presetCount = (
    db.prepare('SELECT COUNT(*) as count FROM account_presets').get() as { count: number }
  ).count;

  if (deleteResult.changes > 0 || presetCount === 0) {
    const insertPreset = db.prepare(
      'INSERT OR IGNORE INTO account_presets (label, provider_hint, notes) VALUES (?, ?, ?)'
    );
    for (const preset of DEFAULT_ACCOUNT_PRESETS) {
      insertPreset.run(preset.label, preset.provider_hint, preset.notes);
    }
  }
}

/**
 * Seeds the database on first run if no projects, presets, todos, or ideas exist.
 */
export function seedInitialData(db: Database.Database): void {
  const projectCount = (
    db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number }
  ).count;
  const presetCount = (
    db.prepare('SELECT COUNT(*) as count FROM account_presets').get() as { count: number }
  ).count;
  const todoCount = (
    db.prepare('SELECT COUNT(*) as count FROM todos').get() as { count: number }
  ).count;
  const ideaCount = (
    db.prepare('SELECT COUNT(*) as count FROM project_ideas').get() as { count: number }
  ).count;

  if (projectCount > 0 || presetCount > 0 || todoCount > 0 || ideaCount > 0) {
    return;
  }

  const runSeed = db.transaction(() => {
    const insertPreset = db.prepare(
      'INSERT OR IGNORE INTO account_presets (label, provider_hint, notes) VALUES (?, ?, ?)'
    );
    for (const preset of DEFAULT_ACCOUNT_PRESETS) {
      insertPreset.run(preset.label, preset.provider_hint, preset.notes);
    }

    const projectResult = db
      .prepare('INSERT INTO projects (name, description, status) VALUES (?, ?, ?)')
      .run(
        'Sample Project',
        'Example workspace project showing how roles, AI tools, and account presets fit together. Edit or delete anytime.',
        'active'
      );

    const projectId = Number(projectResult.lastInsertRowid);

    const insertTool = db.prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    SAMPLE_PROJECT_TOOLS.forEach((entry, index) => {
      insertTool.run(
        projectId,
        entry.role_label,
        entry.tool_name,
        entry.account_label,
        entry.notes,
        index
      );
    });

    const insertTodo = db.prepare(
      'INSERT INTO todos (project_id, title, is_done, priority) VALUES (?, ?, ?, ?)'
    );
    insertTodo.run(projectId, 'Customize tool matrix for your first real project', 0, 'high');
    insertTodo.run(null, 'Review monthly AI account usage across projects', 0, 'medium');

    db.prepare('INSERT INTO project_ideas (title, summary, tags_json) VALUES (?, ?, ?)').run(
      'Release Notes Generator',
      'Offline-first CLI and desktop helper that turns git commit history into clean release notes.',
      JSON.stringify(['devtools', 'automation', 'desktop'])
    );
  });

  runSeed();
}
