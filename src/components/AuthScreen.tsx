import { useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

import AUTH_BACKDROP from '../assets/images/auth_studio_backdrop_1797982724111.jpg';

interface AuthScreenProps {
  onSignInGoogle: () => Promise<void>;
  onSignInEmail: (email: string, password: string) => Promise<boolean>;
  onResetPassword: (email: string) => Promise<boolean>;
  error?: string | null;
  onClearError?: () => void;
}

export function AuthScreen({
  onSignInGoogle,
  onSignInEmail,
  onResetPassword,
  error,
  onClearError,
}: AuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState<'email' | 'google' | 'reset' | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const busy = submitting !== null;

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setResetSent(false);
    setSubmitting('email');
    try {
      await onSignInEmail(email, password);
    } finally {
      setSubmitting(null);
    }
  };

  const handleGoogleClick = async () => {
    setResetSent(false);
    setSubmitting('google');
    try {
      await onSignInGoogle();
    } finally {
      setSubmitting(null);
    }
  };

  const handleForgotPassword = async () => {
    setResetSent(false);
    setSubmitting('reset');
    try {
      const ok = await onResetPassword(email);
      if (ok) {
        setResetSent(true);
      } else {
        emailInputRef.current?.focus();
      }
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] flex flex-col pt-safe pb-safe">
      <header className="w-full max-w-[1360px] mx-auto px-6 md:px-10 py-5 flex items-center justify-between gap-8">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src={`${import.meta.env.BASE_URL}apple-touch-icon.png`}
            alt="Luna Lab Music"
            className="w-8 h-8 rounded-lg shadow-sm"
          />
          <span className="font-display text-lg font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap">
            Luna Lab Music
          </span>
        </div>

        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-[#6E6E73] dark:text-[#98989D]">
          <a href="#features" className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            Features
          </a>
          <a href="#sync" className="hover:text-[#1D1D1F] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
            MyLuLab Sync
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton variant="compact" />
          <button
            type="button"
            onClick={() => emailInputRef.current?.focus()}
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-full hover:bg-[#E01831] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            Sign in
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 md:px-10 pb-12 pt-4 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-7 py-2">
            <div className="space-y-3.5">
              <p className="text-xs font-semibold text-[#FA243C] tracking-wide">
                MyLuLab Audio Suite
              </p>
              <h1 className="font-display text-4xl sm:text-5xl xl:text-[54px] font-bold tracking-tight leading-[1.06] text-[#1D1D1F] dark:text-[#F5F5F7] max-w-xl">
                Your music library, crafted for everyday listening.
              </h1>
              <p className="text-base text-[#6E6E73] dark:text-[#98989D] leading-relaxed max-w-lg">
                Sign in with your MyLuLab account to stream lossless audio and keep playlists, lyrics, history, and pinned albums in sync on web, Android, and iPhone.
              </p>
            </div>

            <div className="w-full max-w-md space-y-4">
              {error && (
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/25 text-sm text-red-700 dark:text-red-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FA243C]" />
                  <span>{error}</span>
                </div>
              )}

              {resetSent && (
                <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 text-sm text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    Password reset email sent to {email.trim()}. Check your inbox to choose a new password.
                  </span>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="mylulab-email" className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                    MyLuLab Email
                  </label>
                  <input
                    ref={emailInputRef}
                    id="mylulab-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (resetSent) setResetSent(false);
                      if (error && onClearError) onClearError();
                    }}
                    placeholder="you@example.com"
                    disabled={busy}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:border-[#FA243C] focus:bg-white dark:focus:bg-[#1C1C1E] disabled:opacity-60 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="mylulab-password" className="block text-xs font-medium text-[#6E6E73] dark:text-[#98989D]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleForgotPassword()}
                      disabled={busy}
                      className="text-xs font-medium text-[#FA243C] hover:text-[#E01831] disabled:opacity-60 transition-colors"
                    >
                      {submitting === 'reset' ? 'Sending link...' : 'Forgot password?'}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="mylulab-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error && onClearError) onClearError();
                      }}
                      placeholder="Enter your password"
                      disabled={busy}
                      className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-[#F5F5F7] dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] text-sm text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:text-[#86868B] focus:outline-none focus:border-[#FA243C] focus:bg-white dark:focus:bg-[#1C1C1E] disabled:opacity-60 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] dark:hover:text-white transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full inline-flex items-center justify-center gap-2.5 h-11 px-5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] active:scale-[0.99] disabled:opacity-60 transition-all shadow-sm whitespace-nowrap"
                >
                  {submitting === 'email' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign in with MyLuLab
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="flex items-center gap-3 py-0.5">
                <span className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.10]" />
                <span className="text-[11px] uppercase tracking-wider text-[#86868B]">or</span>
                <span className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.10]" />
              </div>

              <button
                type="button"
                onClick={() => void handleGoogleClick()}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2.5 h-11 px-5 text-sm font-medium bg-[#F5F5F7] dark:bg-[#1C1C1E] hover:bg-[#EAEAEF] dark:hover:bg-[#2C2C2E] text-[#1D1D1F] dark:text-[#F5F5F7] border border-black/[0.08] dark:border-white/[0.10] rounded-xl active:scale-[0.99] disabled:opacity-60 transition-all whitespace-nowrap"
              >
                {submitting === 'google' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Connecting Google...
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    Continue with Google
                  </>
                )}
              </button>

              <p className="text-xs text-[#86868B]">
                Unified single sign-on across MyLuLab services. Need an account? Create one in MyLuLab first.
              </p>
            </div>

            <div
              id="features"
              className="pt-7 border-t border-black/[0.08] dark:border-white/[0.10] grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-2xl"
            >
              <div className="space-y-1" id="sync">
                <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Lossless audio</h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  Direct high-fidelity playback with selectable Opus, AAC, or MP3 streaming.
                </p>
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Synced playlists</h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  Organize playlists, favorites, and listening history across every session.
                </p>
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">Installable app</h2>
                <p className="text-xs text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
                  Add to your iPhone, iPad, or Android home screen for full-screen listening.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[360px] lg:min-h-[560px] rounded-3xl overflow-hidden bg-[#F5F5F7] dark:bg-[#1C1C1E] shadow-lg">
            <img
              src={AUTH_BACKDROP}
              alt="Open-back studio headphones beside a brushed aluminum DAC amplifier"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-7 flex items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#FF6478]">Luna Lab Music</p>
                <p className="font-display text-lg font-semibold text-white leading-snug">
                  Synced lyrics, queues, and library discovery in one clean space.
                </p>
              </div>
              <img
                src={`${import.meta.env.BASE_URL}apple-touch-icon.png`}
                alt=""
                className="w-11 h-11 rounded-xl shadow-md shrink-0"
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
