import { Clock, LogOut, RefreshCw, ShieldAlert, UserX } from 'lucide-react';

interface AccountGateScreenProps {
  status: 'missing' | 'pending' | 'rejected' | 'disabled';
  email: string;
  onRefresh: () => void;
  onEnableMusic?: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function AccountGateScreen({
  status,
  email,
  onRefresh,
  onEnableMusic,
  onSignOut,
}: AccountGateScreenProps) {
  const content = {
    missing: {
      icon: UserX,
      title: 'MyLuLab account not found',
      body: `You signed in as ${email}, but no MyLuLab profile exists for this account yet. Create or complete your MyLuLab account first, then refresh here.`,
    },
    pending: {
      icon: Clock,
      title: 'Account approval pending',
      body: `Your MyLuLab account (${email}) is waiting for approval before accessing Luna Lab Music. Check back once an administrator approves your account or redeems an access card in MyLuLab.`,
    },
    rejected: {
      icon: ShieldAlert,
      title: 'Access unavailable',
      body: `Your MyLuLab account (${email}) is not approved for access to Luna Lab Music. Contact your MyLuLab administrator if you believe this is a mistake.`,
    },
    disabled: {
      icon: ShieldAlert,
      title: 'Music service is turned off',
      body: 'Luna Lab Music is currently disabled in your MyLuLab connected services preferences. Turn it back on to resume streaming your music library.',
    },
  }[status];

  const Icon = content.icon;

  return (
    <div className="min-h-screen bg-[#F5F5F7] dark:bg-black text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] rounded-3xl p-8 space-y-6 shadow-sm">
        <div className="space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FA243C]/10 flex items-center justify-center text-[#FA243C]">
            <Icon className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              {content.title}
            </h1>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed">{content.body}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          {status === 'disabled' && onEnableMusic ? (
            <button
              type="button"
              onClick={() => void onEnableMusic()}
              className="px-4 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors whitespace-nowrap"
            >
              Enable Luna Lab Music
            </button>
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-[#FA243C] text-white rounded-xl hover:bg-[#E01831] transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Check again
            </button>
          )}
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#F2F2F7] dark:bg-[#2C2C2E] hover:bg-[#E5E5EA] dark:hover:bg-[#3A3A3C] text-[#1D1D1F] dark:text-[#F5F5F7] rounded-xl transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
