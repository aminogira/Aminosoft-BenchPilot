import React, { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { SecuritySettings, TotpSetupInfo } from '@core/types/models';

interface SettingsPageProps {
  onNotify: (text: string, type?: 'success' | 'error') => void;
  onExportBackup: (includeVaultSecrets: boolean) => Promise<void>;
  onImportBackup: (mode: 'merge' | 'replace') => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onNotify,
  onExportBackup,
  onImportBackup,
}) => {
  const [settings, setSettings] = useState<SecuritySettings | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Disable encryption verification challenge
  const [disableEncPrompt, setDisableEncPrompt] = useState(false);
  const [verifyPwd, setVerifyPwd] = useState('');
  const [verifyTotp, setVerifyTotp] = useState('');

  // App Lock state
  const [appLockDraftOpen, setAppLockDraftOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [disableAppLockPrompt, setDisableAppLockPrompt] = useState(false);

  // TOTP 2FA state
  const [totpSetup, setTotpSetup] = useState<TotpSetupInfo | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [disableTotpPrompt, setDisableTotpPrompt] = useState(false);

  // Backup export option
  const [includeVaultSecrets, setIncludeVaultSecrets] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const s = await window.benchpilot.settings.getSecurity();
      setSettings(s);
      setKeyInput(s.backup_encryption_key);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load settings', 'error');
    }
  }, [onNotify]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  if (!settings) {
    return <div className="text-sm text-slate-500 dark:text-slate-400">Loading settings...</div>;
  }

  const hasAnyLock = settings.app_lock_enabled || settings.totp_enabled;

  const handleToggleEncryption = async (checked: boolean) => {
    try {
      if (checked) {
        const updated = await window.benchpilot.settings.setEncryptionEnabled(true);
        setSettings(updated);
        setKeyInput(updated.backup_encryption_key);
        onNotify('Encrypted Export/Import enabled. Save your encryption key!');
      } else {
        if (hasAnyLock) {
          setVerifyPwd('');
          setVerifyTotp('');
          setDisableEncPrompt(true);
          return;
        }
        const updated = await window.benchpilot.settings.setEncryptionEnabled(false);
        setSettings(updated);
        setKeyInput(updated.backup_encryption_key);
        onNotify('Encrypted Export/Import disabled');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update encryption', 'error');
    }
  };

  const handleConfirmDisableEncryption = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await window.benchpilot.settings.setEncryptionEnabled(false, {
        password: verifyPwd,
        totpCode: verifyTotp,
      });
      setSettings(updated);
      setKeyInput(updated.backup_encryption_key);
      setDisableEncPrompt(false);
      setVerifyPwd('');
      setVerifyTotp('');
      onNotify('Encrypted Export/Import disabled');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed', 'error');
    }
  };

  const handleRegenerateKey = async () => {
    if (settings.backup_encryption_key_locked) return;
    const newKey = await window.benchpilot.settings.generateEncryptionKey();
    setKeyInput(newKey);
  };

  const handleSaveAndLockKey = async () => {
    try {
      const updated = await window.benchpilot.settings.saveEncryptionKey(keyInput, true);
      setSettings(updated);
      setKeyInput(updated.backup_encryption_key);
      onNotify('Encryption key saved and locked');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save key', 'error');
    }
  };

  const handleCopyKey = async () => {
    if (!keyInput) return;
    await window.benchpilot.system.copyText(keyInput);
    setCopiedKey(true);
    onNotify('Copied encryption key');
    setTimeout(() => setCopiedKey(false), 1500);
  };

  const handleToggleAppLock = async (checked: boolean) => {
    if (checked) {
      setNewPassword('');
      setConfirmPassword('');
      setAppLockDraftOpen(true);
    } else {
      setVerifyPwd('');
      setVerifyTotp('');
      setDisableAppLockPrompt(true);
    }
  };

  const handleEnableAppLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onNotify('Passwords do not match', 'error');
      return;
    }
    try {
      const updated = await window.benchpilot.settings.enableAppLock(newPassword);
      setSettings(updated);
      setAppLockDraftOpen(false);
      setNewPassword('');
      setConfirmPassword('');
      onNotify('App Login Lock enabled');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to enable App Lock', 'error');
    }
  };

  const handleConfirmDisableAppLock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await window.benchpilot.settings.disableAppLock({
        password: verifyPwd,
        totpCode: verifyTotp,
      });
      setSettings(updated);
      setDisableAppLockPrompt(false);
      setVerifyPwd('');
      setVerifyTotp('');
      onNotify('App Login Lock disabled');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed', 'error');
    }
  };

  const handleToggleTotp = async (checked: boolean) => {
    if (checked) {
      try {
        const info = await window.benchpilot.settings.beginTotpSetup();
        setTotpSetup(info);
        setTotpVerifyCode('');
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to initialize 2FA', 'error');
      }
    } else {
      setVerifyPwd('');
      setVerifyTotp('');
      setDisableTotpPrompt(true);
    }
  };

  const handleConfirmTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totpSetup) return;
    try {
      const updated = await window.benchpilot.settings.confirmTotpSetup(
        totpSetup.secret,
        totpVerifyCode
      );
      setSettings(updated);
      setTotpSetup(null);
      setTotpVerifyCode('');
      onNotify('Authenticator 2FA enabled');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invalid 6-digit code', 'error');
    }
  };

  const handleConfirmDisableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await window.benchpilot.settings.disableTotp({
        password: verifyPwd,
        totpCode: verifyTotp,
      });
      setSettings(updated);
      setDisableTotpPrompt(false);
      setVerifyPwd('');
      setVerifyTotp('');
      onNotify('Authenticator 2FA disabled');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed', 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Backup encryption, startup security lock, 2FA authenticator, and data portability
        </p>
      </div>

      {/* 1. Encrypted Export / Import */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Encrypted Export / Import
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Encrypt exported JSON backups using AES-256-GCM so they cannot be read without your
              encryption key.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200 shrink-0">
            <input
              type="checkbox"
              checked={settings.backup_encryption_enabled}
              onChange={(e) => handleToggleEncryption(e.target.checked)}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span>Enabled</span>
          </label>
        </div>

        {settings.backup_encryption_enabled && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <strong>Important:</strong> Keep a copy of this encryption key in a safe place. You
                will be required to enter this exact key whenever you import or decrypt an
                encrypted backup file.
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Encryption Key{' '}
                {settings.backup_encryption_key_locked ? (
                  <span className="ml-1 text-[11px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                    Locked
                  </span>
                ) : (
                  <span className="ml-1 text-[11px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300">
                    Editable until locked
                  </span>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[240px]">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={keyInput}
                    readOnly={settings.backup_encryption_key_locked}
                    onChange={(e) => setKeyInput(e.target.value)}
                    className={`w-full pl-3 pr-10 py-2 rounded-lg border font-mono text-xs ${
                      settings.backup_encryption_key_locked
                        ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white'
                    } focus:outline-none focus:ring-2 focus:ring-indigo-500`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    title={showKey ? 'Hide key' : 'Reveal key'}
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyKey}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {copiedKey ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedKey ? 'Copied' : 'Copy Key'}</span>
                </button>

                {!settings.backup_encryption_key_locked && (
                  <>
                    <button
                      type="button"
                      onClick={handleRegenerateKey}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Regenerate</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveAndLockKey}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Save & Lock Key</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {disableEncPrompt && (
          <form
            onSubmit={handleConfirmDisableEncryption}
            className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 space-y-3"
          >
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Verify your identity to disable backup encryption:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {settings.app_lock_enabled && (
                <input
                  type="password"
                  required
                  value={verifyPwd}
                  onChange={(e) => setVerifyPwd(e.target.value)}
                  placeholder="Login Password"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              )}
              {settings.totp_enabled && (
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={verifyTotp}
                  onChange={(e) => setVerifyTotp(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit Authenticator Code"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisableEncPrompt(false)}
                className="px-3 py-1.5 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-red-600 hover:bg-red-700 text-white"
              >
                Confirm Disable
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. App Login Lock */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                App Login Lock
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Require a local password on startup before accessing your workspace.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200 shrink-0">
            <input
              type="checkbox"
              checked={settings.app_lock_enabled || appLockDraftOpen}
              onChange={(e) => {
                if (appLockDraftOpen && !settings.app_lock_enabled && !e.target.checked) {
                  setAppLockDraftOpen(false);
                } else {
                  handleToggleAppLock(e.target.checked);
                }
              }}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span>Enabled</span>
          </label>
        </div>

        {appLockDraftOpen && !settings.app_lock_enabled && (
          <form
            onSubmit={handleEnableAppLock}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAppLockDraftOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Save Login Password
              </button>
            </div>
          </form>
        )}

        {disableAppLockPrompt && (
          <form
            onSubmit={handleConfirmDisableAppLock}
            className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 space-y-3"
          >
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Enter your current credentials to disable App Login Lock:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                required
                value={verifyPwd}
                onChange={(e) => setVerifyPwd(e.target.value)}
                placeholder="Current Login Password"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
              {settings.totp_enabled && (
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={verifyTotp}
                  onChange={(e) => setVerifyTotp(e.target.value.replace(/\D/g, ''))}
                  placeholder="6-digit Authenticator Code"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisableAppLockPrompt(false)}
                className="px-3 py-1.5 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-red-600 hover:bg-red-700 text-white"
              >
                Disable App Lock
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 3. Authenticator / TOTP 2FA */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-indigo-500" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Authenticator / TOTP 2FA
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Protect startup with a 6-digit code from any TOTP authenticator app (works alone or
              together with App Login Lock).
            </p>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-medium text-slate-800 dark:text-slate-200 shrink-0">
            <input
              type="checkbox"
              checked={settings.totp_enabled || totpSetup !== null}
              onChange={(e) => {
                if (totpSetup && !settings.totp_enabled && !e.target.checked) {
                  setTotpSetup(null);
                } else {
                  handleToggleTotp(e.target.checked);
                }
              }}
              className="w-4 h-4 rounded accent-indigo-600"
            />
            <span>Enabled</span>
          </label>
        </div>

        {totpSetup && !settings.totp_enabled && (
          <form
            onSubmit={handleConfirmTotp}
            className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-5 items-start"
          >
            <img
              src={totpSetup.qr_data_url}
              alt="TOTP Authenticator QR Code"
              className="w-40 h-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1.5"
            />
            <div className="flex-1 min-w-[220px] space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Scan this QR code with your authenticator app, or enter the setup key manually:
              </p>
              <div className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs select-all break-all">
                {totpSetup.secret}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={totpVerifyCode}
                  onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit code"
                  className="w-40 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-sm tracking-widest"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  Verify & Enable 2FA
                </button>
              </div>
            </div>
          </form>
        )}

        {disableTotpPrompt && (
          <form
            onSubmit={handleConfirmDisableTotp}
            className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 space-y-3"
          >
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Verify your credentials to disable Authenticator 2FA:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {settings.app_lock_enabled && (
                <input
                  type="password"
                  required
                  value={verifyPwd}
                  onChange={(e) => setVerifyPwd(e.target.value)}
                  placeholder="Login Password"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              )}
              <input
                type="text"
                required
                maxLength={6}
                value={verifyTotp}
                onChange={(e) => setVerifyTotp(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit Authenticator Code"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisableTotpPrompt(false)}
                className="px-3 py-1.5 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-red-600 hover:bg-red-700 text-white"
              >
                Disable 2FA
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 4. Backup Export / Import Options */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Backup Export & Import
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            By default, Password Vault secrets are excluded from JSON exports unless you explicitly
            opt in below.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={includeVaultSecrets}
            onChange={(e) => setIncludeVaultSecrets(e.target.checked)}
            className="rounded accent-indigo-600"
          />
          <span>
            Include Password Vault secrets in exported backup
            {!settings.backup_encryption_enabled && ' (Warning: export will be plaintext JSON)'}
          </span>
        </label>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onExportBackup(includeVaultSecrets)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {settings.backup_encryption_enabled ? 'Export Encrypted Backup' : 'Export JSON Backup'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onImportBackup('merge')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import (Merge)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  'Replace mode will overwrite all existing projects, to-dos, presets, ideas, and vault entries. Continue?'
                )
              ) {
                onImportBackup('replace');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import (Replace)</span>
          </button>
        </div>
      </section>
    </div>
  );
};
