import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Disc3, Eye, EyeOff, Loader2, Unplug } from 'lucide-react';
import type { MusicAuthSummary } from '../types/music';

import HERO_ROOM from '../assets/images/hero_listening_room_1797982724366.jpg';

interface NavidromeConnectProps {
  initialConfig?: MusicAuthSummary | null;
  assignedLibraryDefault?: string;
  connected?: boolean;
  onConnect: (input: {
    assignedLibrary: string;
    username: string;
    password: string;
  }) => Promise<void>;
  onReconnectSaved?: () => Promise<void>;
  onDisconnect?: () => Promise<void>;
  compact?: boolean;
}

export function NavidromeConnect({
  initialConfig,
  assignedLibraryDefault = 'Music Library',
  connected = false,
  onConnect,
  onReconnectSaved,
  onDisconnect,
  compact = false,
}: NavidromeConnectProps) {
  const [username, setUsername] = useState(initialConfig?.username ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const libraryLabel = initialConfig?.assignedLibrary || assignedLibraryDefault;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!username.trim() || username.trim().length < 2) {
      setError('Enter your music account username (at least 2 characters).');
      return;
    }
    if (!password) {
      setError('Enter your music account password.');
      return;
    }

    setSubmitting(true);
    try {
      await onConnect({
        assignedLibrary: libraryLabel,
        username: username.trim(),
        password,
      });
      setPassword('');
      setSuccess('Connected and synced to your MyLuLab account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in to your music library.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={compact ? 'space-y-5' : 'max-w-3xl mx-auto py-4 md:py-8 space-y-6'}>
      {!compact && (
        <div className="relative rounded-3xl overflow-hidden bg-[#F5F5F7] dark:bg-[#1C1C1E] h-52 md:h-60 shadow-md">
          <img
            src={HERO_ROOM}
            alt="Hi-fi listening room with turntable and tube amplifier"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/10" />
          <div className="absolute bottom-0 inset-x-0 p-6 md:p-8 space-y-1.5">
            <p className="text-xs font-semibold text-[#FF6478]">MyLuLab Music</p>
            <h1 className="font-display text-2xl md:text-3xl font-bold text-white">
              Sign in to {libraryLabel}
            </h1>
            <p className="text-sm text-white/80 max-w-xl">
              Link your music credentials once and Luna Lab Music will sign you in automatically across devices.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 md:p-7 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FA243C]/10 flex items-center justify-center text-[#FA243C]">
              <Disc3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {libraryLabel}
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                {connected && initialConfig
                  ? `Signed in as ${initialConfig.username} · ${
                      initialConfig.source === 'provisioned' ? 'Provisioned by MyLuLab' : 'Linked to MyLuLab'
                    }`
                  : 'Enter your assigned Luna Lab Music credentials'}
              </p>
            </div>
          </div>

          {connected && onDisconnect && (
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#FA243C] bg-[#FA243C]/[0.08] hover:bg-[#FA243C]/[0.14] rounded-xl transition-colors whitespace-nowrap"
            >
              <Unplug className="w-3.5 h-3.5" />
              Unlink library
            </button>
          )}
        </div>

        {!connected && initialConfig?.hasPassword && onReconnectSaved && (
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-[#F5F5F7] dark:bg-[#2C2C2E]">
            <div className="space-y-0.5 min-w-0">
              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
                {initialConfig.source === 'provisioned' ? 'Ready via MyLuLab' : 'Saved credentials'}:{' '}
                {initialConfig.assignedLibrary || libraryLabel}
              </p>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
                Account: {initialConfig.username}
              </p>
            </div>
            <button
              type="button"
              onClick={onReconnectSaved}
              className="px-4 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors whitespace-nowrap"
            >
              Reconnect
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/25 text-sm text-red-700 dark:text-red-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FA243C]" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 text-sm text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">Username</span>
              <input
                type="text"
                required
                autoComplete="username"
                placeholder="Your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.10] rounded-xl text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:border-[#FA243C] focus:outline-none transition-colors"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">Password</span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.10] rounded-xl text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:border-[#FA243C] focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <p className="text-xs text-[#86868B] max-w-md leading-relaxed">
              Saved privately to your MyLuLab account for automatic sign-in.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in...
                </>
              ) : connected ? (
                'Update credentials'
              ) : (
                'Sign in to library'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
