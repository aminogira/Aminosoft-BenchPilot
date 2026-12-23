import type Database from 'better-sqlite3';

interface SeedToolEntry {
  role_label: string;
  tool_name: string;
  account_label: string;
  notes: string;
}

const SAMPLE_ARTHA_TOOLS: SeedToolEntry[] = [
  {
    role_label: 'Design',
    tool_name: 'Gemini',
    account_label: 'aminogira',
    notes: 'UI concepts, layout exploration, and design copy',
  },
  {
    role_label: 'Marketing Photo',
    tool_name: 'Gemini',
    account_label: 'kanishka',
    notes: 'Social creatives and campaign visual assets',
  },
  {
    role_label: 'Marketing Video',
    tool_name: 'Flow',
    account_label: 'aminosoft',
    notes: 'Promo reels and product walkthrough clips',
  },
  {
    role_label: 'Development',
    tool_name: 'Antigravity',
    account_label: 'aminogira',
    notes: 'Core implementation, refactoring, and tests',
  },
  {
    role_label: 'Code Review',
    tool_name: 'GitHub Copilot',
    account_label: 'bandara',
    notes: 'PR review and diff sanity checks',
  },
];

const SAMPLE_ACCOUNT_PRESETS = [
  { label: 'aminogira', provider_hint: 'Google / Antigravity', notes: 'Primary design & dev account' },
  { label: 'kanishka', provider_hint: 'Google', notes: 'Marketing photo & creative assets' },
  { label: 'aminosoft', provider_hint: 'Flow', notes: 'Company marketing video account' },
  { label: 'bandara', provider_hint: 'GitHub', notes: 'Code review & repository access' },
];

/**
 * Seeds the database on first run if no projects, presets, todos, or ideas exist.
 */
export function seedInitialData(db: Database.Database): void {
  const projectCount = (db.prepare('SELECT COUNT(*) as count FROM projects').get() as { count: number }).count;
  const presetCount = (db.prepare('SELECT COUNT(*) as count FROM account_presets').get() as { count: number }).count;
  const todoCount = (db.prepare('SELECT COUNT(*) as count FROM todos').get() as { count: number }).count;
  const ideaCount = (db.prepare('SELECT COUNT(*) as count FROM project_ideas').get() as { count: number }).count;

  if (projectCount > 0 || presetCount > 0 || todoCount > 0 || ideaCount > 0) {
    return;
  }

  const runSeed = db.transaction(() => {
    const insertPreset = db.prepare(
      'INSERT OR IGNORE INTO account_presets (label, provider_hint, notes) VALUES (?, ?, ?)'
    );
    for (const preset of SAMPLE_ACCOUNT_PRESETS) {
      insertPreset.run(preset.label, preset.provider_hint, preset.notes);
    }

    const projectResult = db
      .prepare('INSERT INTO projects (name, description, status) VALUES (?, ?, ?)')
      .run(
        'Artha',
        'Sample workspace project mapping each AI role to the right tool and account.',
        'active'
      );

    const projectId = Number(projectResult.lastInsertRowid);

    const insertTool = db.prepare(
      `INSERT INTO tool_matrix (project_id, role_label, tool_name, account_label, notes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    SAMPLE_ARTHA_TOOLS.forEach((entry, index) => {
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
    insertTodo.run(projectId, 'Finalize Artha landing page hero copy', 0, 'high');
    insertTodo.run(null, 'Review monthly AI account usage across projects', 0, 'medium');

    db.prepare('INSERT INTO project_ideas (title, summary, tags_json) VALUES (?, ?, ?)').run(
      'Release Notes Generator',
      'Offline-first CLI and desktop helper that turns git commit history into clean release notes.',
      JSON.stringify(['devtools', 'automation', 'desktop'])
    );
  });

  runSeed();
}
