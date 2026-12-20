import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  MoreVertical,
  Share,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar' | 'compact' | 'banner' | 'admin' | 'menu';
  label?: string;
}

export function PWAInstallButton({
  variant = 'compact',
  label,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } =
    usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuideModal(true);
  };

  if (isInstalled) {
    if (variant === 'admin') {
      return (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-900">
              Invest Pro App Installed
            </p>
            <p className="text-xs text-emerald-800 mt-0.5">
              You are running the installed app directly. All Admin controls—rate changes, approvals, receiving accounts, and live chat—work right here.
            </p>
          </div>
        </div>
      );
    }
    return null;
  }

  const buttonText =
    label ??
    (variant === 'admin'
      ? 'Download Admin Control App'
      : variant === 'banner'
      ? 'Download Invest Pro App'
      : 'Download App');

  const { currentUrl, isDevPreviewHost, sharedBrowserUrl } = (() => {
    if (typeof window === 'undefined') {
      return {
        currentUrl: '/',
        isDevPreviewHost: false,
        sharedBrowserUrl: '/',
      };
    }
    const url = new URL(window.location.href);
    const isDevHost = url.hostname.startsWith('ais-dev-');
    if (isDevHost) {
      url.hostname = url.hostname.replace(/^ais-dev-/, 'ais-pre-');
    }
    return {
      currentUrl: window.location.href,
      isDevPreviewHost: isDevHost,
      sharedBrowserUrl: url.toString(),
    };
  })();

  const renderTrigger = () => {
    if (variant === 'menu') {
      return (
        <button
          type="button"
          role="menuitem"
          onClick={handleInstallClick}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 cursor-pointer"
        >
          <Download className="h-4 w-4 shrink-0 text-[#126BBA]" />
          <span>{buttonText}</span>
        </button>
      );
    }

    if (variant === 'compact') {
      return (
        <button
          type="button"
          onClick={handleInstallClick}
          title="Download & Install Invest Pro App"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-[#0F294A] hover:bg-slate-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#126BBA] shrink-0" />
          <span>{buttonText}</span>
        </button>
      );
    }

    if (variant === 'header') {
      return (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F294A] hover:bg-[#173A66] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
          title="Download & Install Invest Pro App"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{buttonText}</span>
          <span className="sm:hidden">App</span>
        </button>
      );
    }

    if (variant === 'sidebar') {
      return (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0F294A] text-xs font-medium transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#126BBA] shrink-0" />
          <span>{buttonText}</span>
        </button>
      );
    }

    if (variant === 'admin') {
      return (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#0F294A] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">
                  Download Admin Control App
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-xl leading-relaxed">
                  Install Invest Pro on your phone or computer to open your Admin dashboard directly from your home screen and control daily profit rates, receiving numbers, deposit approvals, withdrawals, and user chat anytime.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F294A] hover:bg-[#173A66] text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>{buttonText}</span>
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0F294A]/10 text-[#0F294A] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0F294A]">
              Install Invest Pro App
            </p>
            <p className="text-xs text-slate-500">
              Download on Android, iPhone, or Desktop for fast 1-tap access.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#126BBA] hover:bg-[#0F5A9E] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{buttonText}</span>
        </button>
      </div>
    );
  };

  return (
    <>
      {renderTrigger()}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="bg-[#0F294A] px-5 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-emerald-400" />
                <h2 id="pwa-install-title" className="text-base font-bold">
                  Download Invest Pro App
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {isInIframe && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-[#0F294A]">
                    Step 1: Open in Full Browser Tab to Install
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Browser app installation requires opening Invest Pro outside the preview frame.
                    {isDevPreviewHost
                      ? ' Use your public Shared/Published App link so external browsers do not block the preview session.'
                      : ' Tap below to open directly in your browser, then tap Download App or use your browser menu.'}
                  </p>
                  <a
                    href={isDevPreviewHost ? sharedBrowserUrl : currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#126BBA] hover:bg-[#0F5A9E] text-white text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open App in Browser Tab</span>
                  </a>
                </div>
              )}

              {isIOS ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#0F294A]">
                    Install on iPhone / iPad (Safari):
                  </p>
                  <ol className="space-y-2.5 text-xs text-slate-600">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Open this page in <strong>Safari</strong> and tap the{' '}
                        <Share className="inline w-3.5 h-3.5 text-[#126BBA] mx-0.5" />{' '}
                        <strong>Share</strong> button at the bottom.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Scroll down and tap <strong>Add to Home Screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Tap <strong>Add</strong> — Invest Pro will appear on your Home Screen.
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#0F294A]">
                    Install on Android / Desktop Chrome or Edge:
                  </p>
                  <ol className="space-y-2.5 text-xs text-slate-600">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Open the browser menu{' '}
                        <MoreVertical className="inline w-3.5 h-3.5 text-slate-700" />{' '}
                        (top-right corner) or look for the install icon in the address bar.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Tap <strong>Install app</strong> or{' '}
                        <strong>Add to Home screen</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-slate-100 text-[#0F294A] font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Sign in with your user account or Admin email to manage everything inside the app.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:max-w-sm z-50 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl px-4 py-3 shadow-lg flex items-center gap-3"
    >
      <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
      <p className="text-xs font-medium">
        You are currently offline. Cached screens remain available, and live balances will sync when reconnected.
      </p>
    </div>
  );
}
