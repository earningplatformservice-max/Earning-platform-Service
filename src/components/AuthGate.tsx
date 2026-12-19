import { useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  resolveInviteCodeInfo,
  syncFirebaseUserAccount,
} from '../lib/firestoreService';
import { UserAccount } from '../types/auth';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onAuthenticated: (user: UserAccount) => void;
}

type AuthTab = 'google' | 'admin';

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [tab, setTab] = useState<AuthTab>('google');
  const [inviteCode, setInviteCode] = useState('');
  const [inviterName, setInviterName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined') {
      const refParam = new URLSearchParams(window.location.search)
        .get('ref')
        ?.trim()
        .toUpperCase();
      if (refParam) {
        setInviteCode(refParam);
        resolveInviteCodeInfo(refParam)
          .then((res) => {
            if (active && res.valid && res.inviterName) {
              setInviterName(res.inviterName);
            }
          })
          .catch(() => {
            // Ignore transient invite lookup errors
          });
      }
    }
    return () => {
      active = false;
    };
  }, []);

  const handleGoogleSignIn = async (requireAdmin: boolean) => {
    setSubmitting(true);
    setError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const account = await syncFirebaseUserAccount(
        cred.user,
        inviteCode.trim() || undefined
      );
      if (requireAdmin && account.role !== 'admin') {
        await signOut(auth);
        setError(
          'This Google account does not have Admin privileges. Please sign in with an authorized Admin Google account or switch to the Google tab.'
        );
        return;
      }
      onAuthenticated(account);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not complete Google sign-in.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed. Please try again.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F8FAFC] px-4 py-12 text-slate-900 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F294A]">
            Invest Pro
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with your Google account to access your cloud-saved balance,
            deposits, and daily profit ledger.
          </p>
        </div>

        {inviterName && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
            <UserPlus className="h-4 w-4 shrink-0 text-[#087C52]" />
            <span>
              Invited by <strong className="font-semibold">{inviterName}</strong>{' '}
              (<span className="font-mono font-semibold">{inviteCode}</span>).
              Sign in below to join.
            </span>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
          <div
            role="tablist"
            aria-label="Account sign-in method"
            className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'google'}
              onClick={() => {
                setTab('google');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                tab === 'google'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              Google Account
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admin'}
              onClick={() => {
                setTab('admin');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                tab === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Super Admin
            </button>
          </div>

          {tab === 'google' && (
            <div className="mt-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  User Sign In / Sign Up
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Your account, balance, transactions, and daily profits stay
                  permanently saved in the cloud database across all devices.
                </p>
              </div>

              <div>
                <label
                  htmlFor="google-invite"
                  className="block text-xs font-medium text-slate-700"
                >
                  Invite Code (Optional)
                </label>
                <input
                  id="google-invite"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Enter invite code if shared with you"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn(false)}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {submitting ? 'Signing in...' : 'Continue with Google'}
              </button>
            </div>
          )}

          {tab === 'admin' && (
            <div className="mt-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Super Admin Sign In
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Sign in with your authorized Admin Google account to manage
                  deposit approvals, payouts, JazzCash/Easypaisa numbers, and
                  daily profit rates.
                </p>
              </div>

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn(true)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {submitting ? 'Verifying...' : 'Sign In as Admin with Google'}
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 flex justify-end">
          <PWAInstallButton variant="compact" label="Download App" />
        </div>
      </div>
    </div>
  );
}
