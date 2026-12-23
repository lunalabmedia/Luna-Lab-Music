import { useState } from 'react';
import { LogOut, RefreshCw, Loader2, Moon, Sun } from 'lucide-react';
import type {
  AudioFormat,
  ConnectedServiceDoc,
  LinkedAccountDoc,
  MusicAuthSummary,
  MyLuLabAccount,
  NavidromeScanStatus,
  PlayerPreferences,
} from '../types/music';
import { NavidromeConnect } from './NavidromeConnect';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  account: MyLuLabAccount | null;
  musicAuth: MusicAuthSummary | null;
  musicService: ConnectedServiceDoc | null;
  linkedAccounts: LinkedAccountDoc[];
  assignedLibraryDefault: string;
  connected: boolean;
  scanStatus: NavidromeScanStatus | null;
  preferences: PlayerPreferences;
  theme: 'light' | 'dark';
  onChangeTheme: (next: 'light' | 'dark') => void;
  onUpdatePreferences: (patch: Partial<Pick<PlayerPreferences, 'format' | 'maxBitRate' | 'scrobbleEnabled'>>) => void;
  onUpdateMusicService: (patch: Partial<Pick<ConnectedServiceDoc, 'enabled' | 'syncData' | 'notifications'>>) => Promise<void>;
  onConnect: (input: {
    assignedLibrary: string;
    username: string;
    password: string;
  }) => Promise<void>;
  onReconnectSaved: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  onTriggerScan: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const PLAN_LABELS: Record<string, string> = {
  free: 'Free',
  plus: 'Plus',
  studio: 'Studio',
  family: 'Family',
};

export function SettingsView({
  account,
  musicAuth,
  musicService,
  linkedAccounts,
  assignedLibraryDefault,
  connected,
  scanStatus,
  preferences,
  theme,
  onChangeTheme,
  onUpdatePreferences,
  onUpdateMusicService,
  onConnect,
  onReconnectSaved,
  onDisconnect,
  onTriggerScan,
  onSignOut,
}: SettingsViewProps) {
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    setScanning(true);
    try {
      await onTriggerScan();
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-7 pb-10">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">Settings</h1>
        <p className="text-sm text-[#6E6E73] dark:text-[#98989D]">
          Manage your MyLuLab account, appearance, app install, music library, and playback preferences.
        </p>
      </div>

      {/* Unified MyLuLab Account */}
      <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          {account?.avatarUrl ? (
            <img
              src={account.avatarUrl}
              alt={account.displayName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover bg-[#F2F2F7] dark:bg-[#2C2C2E] shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#FA243C]/10 text-[#FA243C] font-display font-bold flex items-center justify-center shrink-0">
              {(account?.displayName || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
              {account?.displayName || 'MyLuLab Account'}
              {account?.handle ? (
                <span className="text-xs font-normal text-[#86868B] ml-2">@{account.handle}</span>
              ) : null}
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D] truncate">
              {account?.accountEmail} · Plan: {PLAN_LABELS[account?.subscriptionPlan || 'free'] || 'Free'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] rounded-xl transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </section>

      {/* Appearance & App Install */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              Appearance
            </h2>
            <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
              Light mode is enabled by default.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F2F7] dark:bg-[#2C2C2E]">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                theme === 'light'
                  ? 'bg-white text-[#1D1D1F] shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-[#FA243C]" />
              Light
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                theme === 'dark'
                  ? 'bg-[#1C1C1E] text-white shadow-xs'
                  : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5 text-[#FA243C]" />
              Dark
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex items-center gap-3">
            <img
              src={`${import.meta.env.BASE_URL}apple-touch-icon.png`}
              alt="Luna Lab Music icon"
              className="w-10 h-10 rounded-xl shadow-xs shrink-0"
            />
            <div className="space-y-0.5 min-w-0">
              <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Mobile &amp; Desktop App
              </h2>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                Install on Android or iPhone for full-screen playback.
              </p>
            </div>
          </div>
          <PWAInstallButton variant="card" />
        </div>
      </section>

      {/* Music Library Access */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
          Music library
        </h2>
        <NavidromeConnect
          initialConfig={musicAuth}
          assignedLibraryDefault={assignedLibraryDefault}
          connected={connected}
          compact
          onConnect={onConnect}
          onReconnectSaved={onReconnectSaved}
          onDisconnect={onDisconnect}
        />

        {connected && (
          <div className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Library index</p>
              <p className="text-xs text-[#6E6E73] dark:text-[#98989D] font-mono tabular-nums">
                {scanStatus?.scanning
                  ? `Scanning library... ${scanStatus.count.toLocaleString()} tracks indexed`
                  : `${(scanStatus?.count ?? 0).toLocaleString()} tracks indexed`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleScan}
              disabled={scanning || scanStatus?.scanning}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] rounded-xl disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {scanning || scanStatus?.scanning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FA243C]" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              Rescan library
            </button>
          </div>
        )}
      </section>

      {/* MyLuLab Music SSO Preferences */}
      <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-5 shadow-xs">
        <div className="space-y-1">
          <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            MyLuLab Music SSO
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
            Synced directly with your MyLuLab connected services preferences.
          </p>
        </div>

        <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Enable Music SSO</span>
              <span className="block text-xs text-[#6E6E73] dark:text-[#98989D]">
                Allow Luna Lab Music to sign in automatically with your MyLuLab account.
              </span>
            </div>
            <input
              type="checkbox"
              checked={musicService ? musicService.enabled : true}
              onChange={(e) => void onUpdateMusicService({ enabled: e.target.checked })}
              className="w-4 h-4 accent-[#FA243C] rounded"
            />
          </label>

          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Sync listening data</span>
              <span className="block text-xs text-[#6E6E73] dark:text-[#98989D]">
                Keep playback preferences, pins, and listening history unified across devices.
              </span>
            </div>
            <input
              type="checkbox"
              checked={musicService ? musicService.syncData : true}
              onChange={(e) => void onUpdateMusicService({ syncData: e.target.checked })}
              className="w-4 h-4 accent-[#FA243C] rounded"
            />
          </label>

          <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">Service notifications</span>
              <span className="block text-xs text-[#6E6E73] dark:text-[#98989D]">
                Reflect your notification preference for Music in MyLuLab.
              </span>
            </div>
            <input
              type="checkbox"
              checked={musicService ? musicService.notifications : true}
              onChange={(e) => void onUpdateMusicService({ notifications: e.target.checked })}
              className="w-4 h-4 accent-[#FA243C] rounded"
            />
          </label>
        </div>

        {linkedAccounts.length > 0 && (
          <div className="pt-4 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
            <h3 className="text-xs font-semibold text-[#6E6E73] dark:text-[#98989D]">Linked MyLuLab services</h3>
            <div className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {linkedAccounts.map((acc) => (
                <div key={acc.id || `${acc.serviceKey}-${acc.externalEmail}`} className="py-2 flex items-center justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <div className="text-[#1D1D1F] dark:text-[#F5F5F7] font-medium truncate">{acc.displayLabel}</div>
                    <div className="text-[#86868B] truncate">
                      {acc.serviceKey} · {acc.externalEmail}
                      {acc.librarySummary ? ` · ${acc.librarySummary}` : ''}
                    </div>
                  </div>
                  <span className="text-[#6E6E73] dark:text-[#98989D] shrink-0 whitespace-nowrap capitalize">
                    {acc.planStatus.replace('-', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Audio Preferences */}
      <section className="bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-2xl p-6 space-y-6 shadow-xs">
        <div className="space-y-1">
          <h2 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
            Streaming and playback
          </h2>
          <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
            Changes sync automatically across your MyLuLab account.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">Audio format</span>
            <select
              value={preferences.format}
              onChange={(e) => onUpdatePreferences({ format: e.target.value as AudioFormat })}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.10] rounded-xl text-[#1D1D1F] dark:text-[#F5F5F7] focus:border-[#FA243C] focus:outline-none"
            >
              <option value="raw">Original / Lossless (Direct stream)</option>
              <option value="opus">Opus (Efficient streaming)</option>
              <option value="aac">AAC (Broad compatibility)</option>
              <option value="mp3">MP3 (Standard quality)</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">Max bitrate</span>
            <select
              value={preferences.maxBitRate}
              disabled={preferences.format === 'raw'}
              onChange={(e) => onUpdatePreferences({ maxBitRate: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 text-sm bg-[#F5F5F7] dark:bg-[#2C2C2E] border border-black/[0.08] dark:border-white/[0.10] rounded-xl text-[#1D1D1F] dark:text-[#F5F5F7] disabled:opacity-45 focus:border-[#FA243C] focus:outline-none"
            >
              <option value={128}>128 kbps</option>
              <option value={192}>192 kbps</option>
              <option value={256}>256 kbps</option>
              <option value={320}>320 kbps</option>
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between gap-4 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] cursor-pointer">
          <div>
            <span className="block text-sm font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
              Track play counts
            </span>
            <span className="block text-xs text-[#6E6E73] dark:text-[#98989D]">
              Record completed plays across your Luna Lab Music library.
            </span>
          </div>
          <input
            type="checkbox"
            checked={preferences.scrobbleEnabled}
            onChange={(e) => onUpdatePreferences({ scrobbleEnabled: e.target.checked })}
            className="w-4 h-4 accent-[#FA243C] rounded"
          />
        </label>
      </section>
    </div>
  );
}
