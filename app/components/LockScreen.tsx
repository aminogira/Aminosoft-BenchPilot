import React, { useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import type { LockStatus } from '@core/types/models';

interface LockScreenProps {
  lockStatus: LockStatus;
  onUnlocked: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ lockStatus, onUnlocked }) => {
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await window.benchpilot.settings.verifyUnlock({
        password: lockStatus.app_lock_enabled ? password : undefined,
        totpCode: lockStatus.totp_enabled ? totpCode : undefined,
      });
      if (res.ok) {
        onUnlocked();
      } else {
        setError(res.error ?? 'Verification failed.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-full w-full flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            {lockStatus.totp_enabled ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <Lock className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-base font-semibold text-white">Aminosoft BenchPilot</h1>
            <p className="text-xs text-slate-400">Workspace Locked — Verify to continue</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {lockStatus.app_lock_enabled && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Login Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter workspace password"
                  className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-700 bg-slate-950 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {lockStatus.totp_enabled && (
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Authenticator 6-Digit Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoFocus={!lockStatus.app_lock_enabled}
                required
                maxLength={6}
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="w-full px-3 py-2 rounded-lg border border-slate-700 bg-slate-950 font-mono text-center tracking-widest text-base text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          {error && (
            <div className="text-xs text-red-400 bg-red-950/50 border border-red-900/60 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white transition-colors"
          >
            {submitting ? 'Verifying...' : 'Unlock Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
};
