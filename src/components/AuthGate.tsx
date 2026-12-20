import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  ArrowRightLeft,
  CloudCheck,
  Mail,
  MailCheck,
  Phone,
  RefreshCw,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { auth, facebookProvider, googleProvider } from '../lib/firebase';
import {
  resolveInviteCodeInfo,
  setPendingInviteCode,
  syncFirebaseUserAccount,
} from '../lib/firestoreService';
import { UserAccount } from '../types/auth';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  onAuthenticated: (user: UserAccount) => void;
  unverifiedUser?: User | null;
  onPendingVerification?: (user: User) => void;
  onVerifiedRefresh?: () => Promise<string | null>;
}

type AuthTab = 'google' | 'email' | 'phone' | 'facebook';
type EmailMode = 'signup' | 'signin';

function normalizePhoneNumber(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (/^03\d{9}$/.test(cleaned)) {
    return `+92${cleaned.slice(1)}`;
  }
  if (/^923\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^0\d{9,10}$/.test(cleaned)) {
    return `+92${cleaned.slice(1)}`;
  }
  return cleaned;
}

function getFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) {
    return String((err as { code: unknown }).code || '');
  }
  return '';
}

function formatAuthError(err: unknown, context: string): string {
  const code = getFirebaseErrorCode(err);
  switch (code) {
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return `${context} sign-in is not enabled yet in Firebase Console. Please enable it in Authentication -> Sign-in method.`;
    case 'auth/unauthorized-domain':
      return 'This app domain is not authorized yet in Firebase Authentication settings.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing. Please try again.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Please finish or close it and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method. Please sign in with that method.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Switch to Sign In to access your account.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please check and try again.';
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Enter a valid mobile number (for example 03001234567 or +923001234567).';
    case 'auth/invalid-verification-code':
      return 'The verification code is incorrect. Please check the SMS and try again.';
    case 'auth/code-expired':
      return 'The verification code expired. Please request a new code.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a little while and try again.';
    case 'auth/captcha-check-failed':
      return 'Security verification failed. Please refresh and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    default:
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return `Could not complete ${context} sign-in. Please try again.`;
  }
}

export function AuthGate({
  onAuthenticated,
  unverifiedUser = null,
  onPendingVerification,
  onVerifiedRefresh,
}: AuthGateProps) {
  const [tab, setTab] = useState<AuthTab>('google');
  const [emailMode, setEmailMode] = useState<EmailMode>('signup');
  const [inviteCode, setInviteCode] = useState('');
  const [inviterName, setInviterName] = useState<string | null>(null);

  // Email fields
  const [emailName, setEmailName] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [emailPassword, setEmailPassword] = useState('');

  // Phone fields
  const [phoneName, setPhoneName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(
    null
  );

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const clearRecaptcha = useCallback(() => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // Ignore cleanup errors if DOM already changed
      }
      recaptchaRef.current = null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (typeof window !== 'undefined') {
      const refParam = new URLSearchParams(window.location.search)
        .get('ref')
        ?.trim()
        .toUpperCase();
      if (refParam) {
        setInviteCode(refParam);
        setPendingInviteCode(refParam);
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
      clearRecaptcha();
    };
  }, [clearRecaptcha]);

  const switchTab = (nextTab: AuthTab) => {
    if (tab === 'phone' && nextTab !== 'phone') {
      clearRecaptcha();
    }
    setTab(nextTab);
    setError(null);
    setInfo(null);
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      setPendingInviteCode(inviteCode.trim() || undefined);
      const cred = await signInWithPopup(auth, googleProvider);
      const account = await syncFirebaseUserAccount(
        cred.user,
        inviteCode.trim() || undefined
      );
      onAuthenticated(account);
    } catch (err) {
      setError(formatAuthError(err, 'Google'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFacebookSignIn = async () => {
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      setPendingInviteCode(inviteCode.trim() || undefined);
      const cred = await signInWithPopup(auth, facebookProvider);
      const account = await syncFirebaseUserAccount(
        cred.user,
        inviteCode.trim() || undefined
      );
      onAuthenticated(account);
    } catch (err) {
      setError(formatAuthError(err, 'Facebook'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const trimmedEmail = emailAddress.trim();
    if (!trimmedEmail || !emailPassword) {
      setError('Please enter your email address and password.');
      return;
    }

    if (emailMode === 'signup') {
      const trimmedName = emailName.trim();
      if (!trimmedName) {
        setError('Please enter your full name.');
        return;
      }
      if (emailPassword.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
    }

    setSubmitting(true);
    try {
      setPendingInviteCode(inviteCode.trim() || undefined);
      if (emailMode === 'signup') {
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          emailPassword
        );
        await updateProfile(cred.user, {
          displayName: emailName.trim().slice(0, 120),
        });
        await sendEmailVerification(cred.user);
        setEmailPassword('');
        onPendingVerification?.(cred.user);
      } else {
        const cred = await signInWithEmailAndPassword(
          auth,
          trimmedEmail,
          emailPassword
        );
        if (!cred.user.emailVerified) {
          onPendingVerification?.(cred.user);
          return;
        }
        const account = await syncFirebaseUserAccount(
          cred.user,
          inviteCode.trim() || undefined
        );
        onAuthenticated(account);
      }
    } catch (err) {
      setError(formatAuthError(err, 'Email'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const formatted = normalizePhoneNumber(phoneInput);
    if (!/^\+[0-9]{10,15}$/.test(formatted)) {
      setError(
        'Enter a valid mobile number (for example 03001234567 or +923001234567).'
      );
      return;
    }

    setSubmitting(true);
    try {
      setPendingInviteCode(inviteCode.trim() || undefined);
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(
        auth,
        'phone-recaptcha-container',
        { size: 'invisible' }
      );
      recaptchaRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, formatted, verifier);
      setConfirmation(result);
      setNormalizedPhone(formatted);
      setOtpCode('');
      setInfo(`Verification code sent to ${formatted}.`);
    } catch (err) {
      clearRecaptcha();
      setError(formatAuthError(err, 'Phone number'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!confirmation) {
      setError('Request a verification code first.');
      return;
    }
    const code = otpCode.replace(/\D/g, '');
    if (code.length < 4) {
      setError('Enter the SMS verification code sent to your number.');
      return;
    }

    setSubmitting(true);
    try {
      setPendingInviteCode(inviteCode.trim() || undefined);
      const cred = await confirmation.confirm(code);
      if (phoneName.trim() && !cred.user.displayName) {
        await updateProfile(cred.user, {
          displayName: phoneName.trim().slice(0, 120),
        });
      }
      const account = await syncFirebaseUserAccount(
        cred.user,
        inviteCode.trim() || undefined
      );
      clearRecaptcha();
      onAuthenticated(account);
    } catch (err) {
      setError(formatAuthError(err, 'Phone number'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!onVerifiedRefresh) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      const msg = await onVerifiedRefresh();
      if (msg) {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      await sendEmailVerification(unverifiedUser);
      setInfo('Verification email sent again. Please check your inbox and spam folder.');
    } catch (err) {
      setError(formatAuthError(err, 'Email verification'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelUnverified = async () => {
    setError(null);
    setInfo(null);
    await signOut(auth);
  };

  // Dedicated email verification screen for newly created password accounts
  if (unverifiedUser) {
    return (
      <div className="auth-backdrop relative flex min-h-screen flex-col justify-center overflow-hidden px-4 py-12 text-slate-900 sm:px-6">
        <div
          aria-hidden="true"
          className="auth-grid-overlay pointer-events-none absolute inset-0"
        />
        <div className="relative z-10 mx-auto w-full max-w-md">
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#126BBA] to-[#087C52] font-display text-base font-bold text-white shadow-md"
              >
                IP
              </span>
              <span className="font-display text-2xl font-bold tracking-tight text-white">
                Invest Pro
              </span>
            </div>
            <p className="mt-2.5 text-sm text-sky-100/85">
              Confirm your email address to activate your account.
            </p>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/20 bg-white p-6 shadow-xl sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-[#126BBA]">
                <MailCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Verify Your Email
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  We sent a verification link to{' '}
                  <strong className="font-semibold text-slate-900">
                    {unverifiedUser.email}
                  </strong>
                  . Open the link from your inbox (or spam folder), then tap the
                  button below.
                </p>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {error}
              </p>
            )}
            {info && (
              <p role="status" className="text-xs font-medium text-[#087C52]">
                {info}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCheckVerified()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
            >
              <RefreshCw className="h-4 w-4 shrink-0" />
              {submitting ? 'Checking...' : "I've Verified — Continue"}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleResendVerification()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors duration-150"
              >
                Resend Email
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCancelUnverified()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors duration-150"
              >
                Use Another Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-backdrop relative flex min-h-screen flex-col justify-center overflow-hidden px-4 py-8 text-slate-900 sm:px-6 lg:px-10 lg:py-12">
      <div
        aria-hidden="true"
        className="auth-grid-overlay pointer-events-none absolute inset-0"
      />

      <div className="relative z-10 mx-auto w-full max-w-5xl">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Desktop Brand Showcase */}
          <div className="hidden flex-col justify-between py-4 text-white lg:col-span-6 lg:flex">
            <div>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#126BBA] to-[#087C52] font-display text-base font-bold text-white shadow-md"
                >
                  IP
                </span>
                <span className="font-display text-2xl font-bold tracking-tight text-white">
                  Invest Pro
                </span>
              </div>

              <h1 className="mt-10 max-w-md font-display text-4xl font-bold leading-tight tracking-tight text-white [text-wrap:balance]">
                Open your account and manage daily profits with clarity.
              </h1>

              <p className="mt-4 max-w-md text-sm leading-relaxed text-sky-100/85">
                Start with Google, Email, Phone Number, or Facebook. Track your
                balance, approved deposits, withdrawals, and daily credits in one
                protected workspace.
              </p>

              <div className="mt-10 divide-y divide-white/15 border-y border-white/15">
                <div className="flex items-start gap-3.5 py-4">
                  <TrendingUp
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
                  />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Automatic Daily Profit Ledger
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-sky-100/80">
                      Approved deposits are tracked automatically with transparent
                      24-hour profit entries.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <ArrowRightLeft
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 text-sky-300"
                  />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Direct JazzCash & Easypaisa
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-sky-100/80">
                      Submit deposits and withdrawal requests cleanly and follow
                      approval updates in real time.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 py-4">
                  <CloudCheck
                    aria-hidden="true"
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
                  />
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Cloud-Saved Across Devices
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-sky-100/80">
                      Your history stays securely synced whether you open the app
                      from mobile or desktop.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-8 text-xs text-sky-100/65">
              Invest Pro · Secure Member Account Portal
            </div>
          </div>

          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#126BBA] to-[#087C52] font-display text-sm font-bold text-white shadow-md"
              >
                IP
              </span>
              <span className="font-display text-xl font-bold tracking-tight text-white">
                Invest Pro
              </span>
            </div>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-sky-100/85">
              Open your account in seconds and manage your balance safely.
            </p>
          </div>

          {/* Open Account Card (First Focus on Mobile & Right Column on Desktop) */}
          <div className="mx-auto flex w-full max-w-md flex-col justify-center lg:col-span-6 lg:max-w-none">
            {inviterName && (
              <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-emerald-300/40 bg-emerald-950/60 px-4 py-3 text-xs text-emerald-50 backdrop-blur-sm">
                <UserPlus className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  Invited by <strong className="font-semibold text-white">{inviterName}</strong>{' '}
                  (<span className="font-mono font-semibold text-emerald-200">{inviteCode}</span>).
                  Open your account below to join.
                </span>
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-white/20 bg-white shadow-2xl shadow-slate-950/35">
              <div className="bg-gradient-to-r from-[#0F294A] via-[#126BBA] to-[#087C52] px-6 py-5 text-white sm:px-7">
                <h2 className="font-display text-lg font-bold tracking-tight">
                  Open Your Account
                </h2>
                <p className="mt-1 text-xs text-sky-100/90">
                  Choose Google, Email, Phone Number, or Facebook to sign up or sign in.
                </p>
              </div>

              <div className="p-6 sm:p-7">
          <div
            role="tablist"
            aria-label="Sign up and sign in methods"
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
              aria-selected={tab === 'facebook'}
              onClick={() => switchTab('facebook')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                tab === 'facebook'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="#1877F2"
                aria-hidden="true"
              >
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              Facebook
            </button>
          </div>

          <div className="mt-5">
            <label
              htmlFor="invite-code-input"
              className="block text-xs font-medium text-slate-700"
            >
              Invite Code (Optional)
            </label>
            <input
              id="invite-code-input"
              type="text"
              value={inviteCode}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                setInviteCode(next);
                setPendingInviteCode(next.trim() || undefined);
              }}
              placeholder="Enter invite code if shared with you"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-xs uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
            />
          </div>

          {error && (
            <p role="alert" className="mt-4 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}
          {info && (
            <p role="status" className="mt-4 text-xs font-medium text-[#087C52]">
              {info}
            </p>
          )}

          {tab === 'google' && (
            <div className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-slate-500">
                Continue instantly with your Google account. Your balance,
                transactions, and daily profits stay safely saved in the cloud.
              </p>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleGoogleSignIn()}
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

          {tab === 'email' && (
            <form onSubmit={(e) => void handleEmailSubmit(e)} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('signup');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    emailMode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmailMode('signin');
                    setError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                    emailMode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
              </div>

              {emailMode === 'signup' && (
                <div>
                  <label
                    htmlFor="email-full-name"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="email-full-name"
                    type="text"
                    required
                    value={emailName}
                    onChange={(e) => setEmailName(e.target.value)}
                    placeholder="Enter your full name"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="email-address"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="email-address"
                  type="email"
                  required
                  autoComplete="email"
                  value={emailAddress}
                  onChange={(e) => setEmailAddress(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="email-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <input
                  id="email-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={
                    emailMode === 'signup' ? 'new-password' : 'current-password'
                  }
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  placeholder={
                    emailMode === 'signup'
                      ? 'Create password (min 6 characters)'
                      : 'Enter your password'
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <Mail className="h-4 w-4 shrink-0" />
                {submitting
                  ? emailMode === 'signup'
                    ? 'Creating account...'
                    : 'Signing in...'
                  : emailMode === 'signup'
                    ? 'Create Account with Email'
                    : 'Sign In with Email'}
              </button>
            </form>
          )}

          {tab === 'phone' && !confirmation && (
            <form onSubmit={(e) => void handleSendPhoneOtp(e)} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="phone-full-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name (Optional for new accounts)
                </label>
                <input
                  id="phone-full-name"
                  type="text"
                  value={phoneName}
                  onChange={(e) => setPhoneName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <div>
                <label
                  htmlFor="phone-number-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  Mobile Number
                </label>
                <input
                  id="phone-number-input"
                  type="tel"
                  required
                  autoComplete="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="03001234567 or +923001234567"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Pakistan numbers like 03001234567 are automatically sent with +92.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#183C6B] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <Phone className="h-4 w-4 shrink-0" />
                {submitting ? 'Sending SMS code...' : 'Send Verification Code'}
              </button>
            </form>
          )}

          {tab === 'phone' && confirmation && (
            <form onSubmit={(e) => void handleVerifyPhoneOtp(e)} className="mt-5 space-y-3.5">
              <p className="text-xs leading-relaxed text-slate-600">
                Enter the 6-digit SMS code sent to{' '}
                <strong className="font-mono font-semibold text-slate-900">
                  {normalizedPhone}
                </strong>
                .
              </p>

              <div>
                <label
                  htmlFor="phone-otp-input"
                  className="block text-xs font-medium text-slate-700"
                >
                  SMS Verification Code
                </label>
                <input
                  id="phone-otp-input"
                  type="text"
                  inputMode="numeric"
                  required
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 8))
                  }
                  placeholder="123456"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-center font-mono text-base tracking-[0.25em] text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#087C52] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#066341] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
              >
                {submitting ? 'Verifying...' : 'Verify & Sign In'}
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  clearRecaptcha();
                  setConfirmation(null);
                  setOtpCode('');
                  setError(null);
                  setInfo(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors duration-150"
              >
                Change Number / Resend Code
              </button>
            </form>
          )}

          {tab === 'facebook' && (
            <div className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-slate-500">
                Sign up or log in using your Facebook account to keep your Invest
                Pro balance and transaction history synced securely.
              </p>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFacebookSignIn()}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#1877F2] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#166FE5] disabled:opacity-60 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <svg
                  className="h-4 w-4 shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                {submitting ? 'Signing in...' : 'Continue with Facebook'}
              </button>
            </div>
          )}

              <div id="phone-recaptcha-container" />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <PWAInstallButton variant="compact" label="Download App" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
