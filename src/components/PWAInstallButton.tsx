import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'sidebar' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="flex items-center gap-3 text-sm text-[#6E6E73] dark:text-[#98989D]">
          <Smartphone className="w-4 h-4 text-[#FA243C]" />
          <span>Installed on this device as an app.</span>
        </div>
      );
    }
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else {
      setShowAndroidGuide(true);
    }
  };

  const buttonNode =
    variant === 'sidebar' ? (
      <button
        type="button"
        onClick={() => void handleTrigger()}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#FA243C] hover:bg-[#FA243C]/10 transition-colors"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Install app</span>
      </button>
    ) : variant === 'card' ? (
      <button
        type="button"
        onClick={() => void handleTrigger()}
        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FA243C] text-white rounded-lg hover:bg-[#E01831] transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        {isInstallable ? 'Install app' : isIOS ? 'Add to iPhone / iPad' : 'Install on phone or desktop'}
      </button>
    ) : (
      <button
        type="button"
        onClick={() => void handleTrigger()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FA243C] bg-[#FA243C]/[0.08] hover:bg-[#FA243C]/[0.14] rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Get App</span>
      </button>
    );

  // Only show compact button proactively when installable or on iOS; always show in Settings card
  if (variant === 'compact' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {buttonNode}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={`${import.meta.env.BASE_URL}apple-touch-icon.png`}
                  alt="Luna Lab Music icon"
                  className="w-12 h-12 rounded-2xl shadow-sm shrink-0"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Add to iPhone or iPad
                  </h3>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                    Install Luna Lab Music on your home screen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close instructions"
                className="p-1.5 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-3 text-sm text-[#1D1D1F] dark:text-[#F5F5F7]">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FA243C]/10 text-[#FA243C] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span className="leading-snug">
                  Tap the <Share className="inline w-4 h-4 text-[#FA243C] -mt-0.5 mx-0.5" />{' '}
                  <strong>Share</strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FA243C]/10 text-[#FA243C] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span className="leading-snug">
                  Scroll down and tap <PlusSquare className="inline w-4 h-4 text-[#FA243C] -mt-0.5 mx-0.5" />{' '}
                  <strong>Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#FA243C]/10 text-[#FA243C] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span className="leading-snug">
                  Tap <strong>Add</strong> in the top right to launch full screen like a native app.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#FA243C] text-white text-sm font-semibold hover:bg-[#E01831] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {showAndroidGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#1C1C1E] border border-black/[0.08] dark:border-white/[0.10] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
                  alt="Luna Lab Music icon"
                  className="w-12 h-12 rounded-2xl shadow-sm shrink-0"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Install Luna Lab Music
                  </h3>
                  <p className="text-xs text-[#6E6E73] dark:text-[#98989D]">
                    Android, Chrome, or Edge
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAndroidGuide(false)}
                aria-label="Close instructions"
                className="p-1.5 rounded-full text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[#6E6E73] dark:text-[#98989D] leading-relaxed">
              Open your browser menu (<strong>⋮</strong> on Android Chrome or the install icon in your desktop address bar) and choose{' '}
              <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">Install app</strong> or{' '}
              <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">Add to Home screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowAndroidGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#FA243C] text-white text-sm font-semibold hover:bg-[#E01831] transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
