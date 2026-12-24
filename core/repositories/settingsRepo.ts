import type Database from 'better-sqlite3';
import type { LockStatus, SecuritySettings } from '../types/models';
import {
  generateEncryptionKey,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from '../utils/security';

const KEYS = {
  UI_THEME: 'ui_theme',
  BACKUP_ENC_ENABLED: 'backup_encryption_enabled',
  BACKUP_ENC_KEY: 'backup_encryption_key',
  BACKUP_ENC_LOCKED: 'backup_encryption_key_locked',
  APP_LOCK_ENABLED: 'app_lock_enabled',
  APP_LOCK_HASH: 'app_lock_password_hash',
  TOTP_ENABLED: 'totp_enabled',
  TOTP_SECRET: 'totp_secret',
} as const;

export function getSetting(db: Database.Database, key: string): string {
  const row = db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row?.value ?? '';
}

export function setSetting(db: Database.Database, key: string, value: string): void {
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run(key, value);
}

export function getTheme(db: Database.Database): 'light' | 'dark' | null {
  const value = getSetting(db, KEYS.UI_THEME);
  if (value === 'light' || value === 'dark') {
    return value;
  }
  return null;
}

export function setTheme(db: Database.Database, theme: 'light' | 'dark'): 'light' | 'dark' {
  const normalized: 'light' | 'dark' = theme === 'light' ? 'light' : 'dark';
  setSetting(db, KEYS.UI_THEME, normalized);
  return normalized;
}

export function getSecuritySettings(db: Database.Database): SecuritySettings {
  return {
    backup_encryption_enabled: getSetting(db, KEYS.BACKUP_ENC_ENABLED) === '1',
    backup_encryption_key: getSetting(db, KEYS.BACKUP_ENC_KEY),
    backup_encryption_key_locked: getSetting(db, KEYS.BACKUP_ENC_LOCKED) === '1',
    app_lock_enabled: getSetting(db, KEYS.APP_LOCK_ENABLED) === '1',
    totp_enabled: getSetting(db, KEYS.TOTP_ENABLED) === '1',
  };
}

export function getLockStatus(db: Database.Database): LockStatus {
  const appLock = getSetting(db, KEYS.APP_LOCK_ENABLED) === '1';
  const totp = getSetting(db, KEYS.TOTP_ENABLED) === '1';
  return {
    locked: appLock || totp,
    app_lock_enabled: appLock,
    totp_enabled: totp,
  };
}

export function verifySecurityChallenge(
  db: Database.Database,
  verification?: { password?: string; totpCode?: string }
): { ok: boolean; error?: string } {
  const appLock = getSetting(db, KEYS.APP_LOCK_ENABLED) === '1';
  const totp = getSetting(db, KEYS.TOTP_ENABLED) === '1';

  if (appLock) {
    const hash = getSetting(db, KEYS.APP_LOCK_HASH);
    const pwd = verification?.password ?? '';
    if (!pwd || !verifyPassword(pwd, hash)) {
      return { ok: false, error: 'Incorrect login password.' };
    }
  }

  if (totp) {
    const secret = getSetting(db, KEYS.TOTP_SECRET);
    const code = verification?.totpCode ?? '';
    if (!code || !verifyTotpCode(secret, code)) {
      return { ok: false, error: 'Invalid authenticator 6-digit code.' };
    }
  }

  return { ok: true };
}

export function saveEncryptionKey(
  db: Database.Database,
  key: string,
  lockKey: boolean
): SecuritySettings {
  const isAlreadyLocked = getSetting(db, KEYS.BACKUP_ENC_LOCKED) === '1';
  if (isAlreadyLocked) {
    throw new Error('Encryption key is locked. Disable and re-enable encryption to rotate it.');
  }
  const trimmed = key.trim();
  if (trimmed.length < 8) {
    throw new Error('Encryption key must be at least 8 characters.');
  }
  setSetting(db, KEYS.BACKUP_ENC_KEY, trimmed);
  setSetting(db, KEYS.BACKUP_ENC_LOCKED, lockKey ? '1' : '0');
  return getSecuritySettings(db);
}

export function setEncryptionEnabled(
  db: Database.Database,
  enabled: boolean,
  verification?: { password?: string; totpCode?: string }
): SecuritySettings {
  if (!enabled) {
    const lock = getLockStatus(db);
    if (lock.locked) {
      const check = verifySecurityChallenge(db, verification);
      if (!check.ok) {
        throw new Error(check.error ?? 'Verification required to disable encryption.');
      }
    }
    setSetting(db, KEYS.BACKUP_ENC_ENABLED, '0');
    setSetting(db, KEYS.BACKUP_ENC_LOCKED, '0');
    return getSecuritySettings(db);
  }

  let currentKey = getSetting(db, KEYS.BACKUP_ENC_KEY).trim();
  if (!currentKey) {
    currentKey = generateEncryptionKey();
    setSetting(db, KEYS.BACKUP_ENC_KEY, currentKey);
    setSetting(db, KEYS.BACKUP_ENC_LOCKED, '0');
  }
  setSetting(db, KEYS.BACKUP_ENC_ENABLED, '1');
  return getSecuritySettings(db);
}

export function enableAppLock(db: Database.Database, password: string): SecuritySettings {
  if (!password || password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }
  setSetting(db, KEYS.APP_LOCK_HASH, hashPassword(password));
  setSetting(db, KEYS.APP_LOCK_ENABLED, '1');
  return getSecuritySettings(db);
}

export function disableAppLock(
  db: Database.Database,
  verification: { password?: string; totpCode?: string }
): SecuritySettings {
  const check = verifySecurityChallenge(db, verification);
  if (!check.ok) {
    throw new Error(check.error ?? 'Verification failed.');
  }
  setSetting(db, KEYS.APP_LOCK_ENABLED, '0');
  setSetting(db, KEYS.APP_LOCK_HASH, '');
  return getSecuritySettings(db);
}

export function confirmTotpSetup(
  db: Database.Database,
  secret: string,
  code: string
): SecuritySettings {
  const trimmedSecret = secret.trim();
  if (!trimmedSecret) {
    throw new Error('TOTP secret is required.');
  }
  if (!verifyTotpCode(trimmedSecret, code)) {
    throw new Error('Invalid 6-digit code from authenticator app. Please try again.');
  }
  setSetting(db, KEYS.TOTP_SECRET, trimmedSecret);
  setSetting(db, KEYS.TOTP_ENABLED, '1');
  return getSecuritySettings(db);
}

export function disableTotp(
  db: Database.Database,
  verification: { password?: string; totpCode?: string }
): SecuritySettings {
  const check = verifySecurityChallenge(db, verification);
  if (!check.ok) {
    throw new Error(check.error ?? 'Verification failed.');
  }
  setSetting(db, KEYS.TOTP_ENABLED, '0');
  setSetting(db, KEYS.TOTP_SECRET, '');
  return getSecuritySettings(db);
}
