import type Database from 'better-sqlite3';
import type {
  AccountPreset,
  CreateAccountPresetInput,
  UpdateAccountPresetInput,
} from '../types/models';

export function listAccountPresets(db: Database.Database): AccountPreset[] {
  return db
    .prepare('SELECT * FROM account_presets ORDER BY label COLLATE NOCASE ASC')
    .all() as AccountPreset[];
}

export function createAccountPreset(
  db: Database.Database,
  input: CreateAccountPresetInput
): AccountPreset {
  const label = input.label.trim();
  if (!label) {
    throw new Error('Account preset label is required.');
  }

  const result = db
    .prepare('INSERT INTO account_presets (label, provider_hint, notes) VALUES (?, ?, ?)')
    .run(label, (input.provider_hint ?? '').trim(), (input.notes ?? '').trim());

  return db
    .prepare('SELECT * FROM account_presets WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as AccountPreset;
}

export function updateAccountPreset(
  db: Database.Database,
  id: number,
  input: UpdateAccountPresetInput
): AccountPreset {
  const existing = db
    .prepare('SELECT * FROM account_presets WHERE id = ?')
    .get(id) as AccountPreset | undefined;
  if (!existing) {
    throw new Error(`Account preset ${id} not found.`);
  }

  const label = input.label !== undefined ? input.label.trim() : existing.label;
  if (!label) {
    throw new Error('Account preset label cannot be empty.');
  }
  const providerHint =
    input.provider_hint !== undefined ? input.provider_hint.trim() : existing.provider_hint;
  const notes = input.notes !== undefined ? input.notes.trim() : existing.notes;

  db.prepare('UPDATE account_presets SET label = ?, provider_hint = ?, notes = ? WHERE id = ?').run(
    label,
    providerHint,
    notes,
    id
  );

  return db.prepare('SELECT * FROM account_presets WHERE id = ?').get(id) as AccountPreset;
}

export function deleteAccountPreset(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM account_presets WHERE id = ?').run(id);
}
