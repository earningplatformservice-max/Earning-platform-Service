import { FormEvent, useEffect, useState } from 'react';
import { Eye, EyeOff, Mail, Phone, ShieldCheck, UserPlus } from 'lucide-react';
import {
  apiClaimAdmin,
  apiEmailLogin,
  apiEmailSignUp,
  apiGetAdminStatus,
  apiGoogleAuth,
  apiLoginAdmin,
  apiPhoneLogin,
  apiPhoneSignUp,
  apiResolveInvite,
  AuthProviderType,
  AuthResponse,
} from '../types/auth';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onAuthenticated: (auth: AuthResponse) => void;
}

type AuthTab = AuthProviderType | 'admin';
type AuthMode = 'signup' | 'signin';

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [tab, setTab] = useState<AuthTab>('google');
  const [mode, setMode] = useState<AuthMode>('signup');
  const [needsAdminClaim, setNeedsAdminClaim] = useState<boolean>(false);
  const [managedByEnv, setManagedByEnv] = useState<boolean>(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');

  const [adminEmail, setAdminEmail] = useState('earningplatformservice@gmail.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const [inviteCode, setInviteCode] = useState('');
  const [inviterName, setInviterName] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiGetAdminStatus()
      .then((res) => {
        if (active) {
          setNeedsAdminClaim(res.needsClaim);
          setManagedByEnv(res.managedByEnv);
        }
      })
      .catch(() => {
        // Ignore transient status fetch issues
      });

    if (typeof window !== 'undefined') {
      const refParam = new URLSearchParams(window.location.search)
        .get('ref')
        ?.trim()
        .toUpperCase();
      if (refParam) {
        setInviteCode(refParam);
        apiResolveInvite(refParam)
          .then((res) => {
            if (active && res.valid && res.inviterName) {
              setInviterName(res.inviterName);
            }
          })
          .catch(() => {
            // Ignore invite lookup errors
          });
      }
    }

    return () => {
      active = false;
    };
  }, []);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const handleGoogleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const auth = await apiGoogleAuth(
        googleName,
        googleEmail,
        inviteCode.trim() || undefined
      );
      onAuthenticated(auth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not complete Google sign-up.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const auth =
        mode === 'signup'
          ? await apiEmailSignUp(
              fullName,
              email,
              password,
              inviteCode.trim() || undefined
            )
          : await apiEmailLogin(email, password);
      onAuthenticated(auth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not authenticate with email.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhoneSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const auth =
        mode === 'signup'
          ? await apiPhoneSignUp(
              fullName,
              phone,
              password,
              inviteCode.trim() || undefined
            )
          : await apiPhoneLogin(phone, password);
      onAuthenticated(auth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not authenticate with phone number.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsAdminClaim && adminPassword !== adminConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const auth = needsAdminClaim
        ? await apiClaimAdmin(adminEmail, adminPassword)
        : await apiLoginAdmin(adminEmail, adminPassword);
      onAuthenticated(auth);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not sign in as Admin.'
      );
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
            Create an account or sign in before opening the platform.
          </p>
        </div>

        {inviterName && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
            <UserPlus className="h-4 w-4 shrink-0 text-[#087C52]" />
            <span>
              Invited by <strong className="font-semibold">{inviterName}</strong>{' '}
              (<span className="font-mono font-semibold">{inviteCode}</span>).
              Create an account below to join.
            </span>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-7">
          <div
            role="tablist"
            aria-label="Account sign-in method"
            className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'google'}
              onClick={() => switchTab('google')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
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
              Google
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'email'}
              onClick={() => switchTab('email')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                tab === 'email'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              Email
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'phone'}
              onClick={() => switchTab('phone')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                tab === 'phone'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Phone className="h-3.5 w-3.5 shrink-0" />
              Number
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'admin'}
              onClick={() => switchTab('admin')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                tab === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Admin
            </button>
          </div>

          {/* Google Sign-Up Form */}
          {tab === 'google' && (
            <form onSubmit={handleGoogleSubmit} className="mt-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Google Sign Up
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter your Google name and Gmail address to open your user
                  account.
                </p>
              </div>

              <div>
                <label
                  htmlFor="google-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="google-name"
                  type="text"
                  value={googleName}
                  onChange={(e) => {
                    setGoogleName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your Google name"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="google-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Google Email
                </label>
                <input
                  id="google-email"
                  type="email"
                  value={googleEmail}
                  onChange={(e) => {
                    setGoogleEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="name@gmail.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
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
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                {submitting ? 'Signing in...' : 'Continue with Google'}
              </button>
            </form>
          )}

          {/* Email Sign-Up / Sign-In Form */}
          {tab === 'email' && (
            <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {mode === 'signup' ? 'Email Sign Up' : 'Email Sign In'}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    switchMode(mode === 'signup' ? 'signin' : 'signup')
                  }
                  className="text-xs font-medium text-[#126BBA] hover:underline whitespace-nowrap"
                >
                  {mode === 'signup'
                    ? 'Already have an account? Sign In'
                    : 'Need an account? Sign Up'}
                </button>
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="email-fullname"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="email-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter your full name"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter your email address"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="email-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="email-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="email-invite"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Invite Code (Optional)
                  </label>
                  <input
                    id="email-invite"
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Enter invite code if shared with you"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'signup'
                  ? 'Create Email Account'
                  : 'Sign In'}
              </button>
            </form>
          )}

          {/* Phone Number Sign-Up / Sign-In Form */}
          {tab === 'phone' && (
            <form onSubmit={handlePhoneSubmit} className="mt-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {mode === 'signup' ? 'Number Sign Up' : 'Number Sign In'}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    switchMode(mode === 'signup' ? 'signin' : 'signup')
                  }
                  className="text-xs font-medium text-[#126BBA] hover:underline whitespace-nowrap"
                >
                  {mode === 'signup'
                    ? 'Already have an account? Sign In'
                    : 'Need an account? Sign Up'}
                </button>
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="phone-fullname"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="phone-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter your full name"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-xs font-medium text-slate-700"
                >
                  Mobile / Phone Number
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter full mobile number"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="phone-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="phone-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="phone-invite"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Invite Code (Optional)
                  </label>
                  <input
                    id="phone-invite"
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Enter invite code if shared with you"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#126BBA] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F5A9E] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'signup'
                  ? 'Create Phone Account'
                  : 'Sign In'}
              </button>
            </form>
          )}

          {/* Admin Claim / Sign-In Form */}
          {tab === 'admin' && (
            <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {needsAdminClaim ? 'Activate Admin Account' : 'Admin Sign In'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {needsAdminClaim
                    ? 'Set your admin password once to activate full platform management.'
                    : 'Sign in with your admin email and password to manage accounts, rates, and requests.'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => {
                    setAdminEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Enter designated admin email"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  {needsAdminClaim ? 'Set Admin Password' : 'Admin Password'}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Enter admin password"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((prev) => !prev)}
                    aria-label={
                      showAdminPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showAdminPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {needsAdminClaim && (
                <div>
                  <label
                    htmlFor="admin-confirm"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Confirm Admin Password
                  </label>
                  <input
                    id="admin-confirm"
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminConfirm}
                    onChange={(e) => {
                      setAdminConfirm(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Re-enter admin password"
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                {submitting
                  ? 'Verifying...'
                  : needsAdminClaim
                  ? 'Activate & Open Admin'
                  : 'Sign In as Admin'}
              </button>

              {managedByEnv && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                  <p className="font-medium text-slate-800">
                    Admin password is managed by <span className="font-mono">ADMIN_PASSWORD</span> in Secrets.
                  </p>
                  <p className="mt-1">
                    To change or reset it, open <strong className="font-medium text-slate-800">Settings → Secrets</strong> in AI Studio and update <span className="font-mono">ADMIN_PASSWORD</span>, or remove <span className="font-mono">ADMIN_PASSWORD</span> from Secrets to set a new password directly here.
                  </p>
                </div>
              )}
            </form>
          )}
        </div>

        <div className="mt-3 flex justify-end">
          <PWAInstallButton variant="compact" label="Download App" />
        </div>
      </div>
    </div>
  );
}
