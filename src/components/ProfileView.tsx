import { FormEvent, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronRight,
  Globe,
  HelpCircle,
  Info,
  Layers,
  LogOut,
  Pencil,
  Share2,
  Wallet,
  X,
} from 'lucide-react';
import { UserAccount } from '../types/auth';
import {
  formatCurrency,
  NavSection,
  PLAN_DURATION_DAYS,
} from '../types/investPro';
import { CARTOON_AVATARS, UserAvatar } from './UserAvatar';

interface ProfileViewProps {
  currentUser: UserAccount;
  balance: number;
  lockedPrincipal: number;
  onNavigate: (section: NavSection) => void;
  onUpdateProfile: (payload: {
    fullName?: string;
    avatarId?: string;
  }) => Promise<string | null>;
  onSignOut: () => void;
}

export function ProfileView({
  currentUser,
  balance,
  lockedPrincipal,
  onNavigate,
  onUpdateProfile,
  onSignOut,
}: ProfileViewProps) {
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [savingAvatarId, setSavingAvatarId] = useState<string | null>(null);

  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(currentUser.fullName);
  const [savingName, setSavingName] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);

  const accountSubtitle = currentUser.email ?? currentUser.phone ?? '';
  const isAdmin = currentUser.role === 'admin';

  const handleSelectAvatar = async (avatarId: string) => {
    setSavingAvatarId(avatarId);
    setProfileError(null);
    const err = await onUpdateProfile({ avatarId });
    setSavingAvatarId(null);
    if (err) {
      setProfileError(err);
      return;
    }
    setEditingAvatar(false);
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setProfileError('Please enter your name.');
      return;
    }
    setSavingName(true);
    setProfileError(null);
    const err = await onUpdateProfile({ fullName: trimmed });
    setSavingName(false);
    if (err) {
      setProfileError(err);
      return;
    }
    setEditingName(false);
  };

  const actionItems: Array<{
    id: string;
    label: string;
    subtitle: string;
    icon: typeof Wallet;
    iconBg: string;
    iconColor: string;
    onClick: () => void;
  }> = [
    {
      id: 'deposit-withdraw',
      label: 'Deposit & Withdraw',
      subtitle: 'Plan-wise deposits and profit withdrawals (10 AM – 6 PM)',
      icon: ArrowLeftRight,
      iconBg: 'bg-sky-50',
      iconColor: 'text-[#126BBA]',
      onClick: () => onNavigate('transfers'),
    },
    {
      id: 'transfer',
      label: 'Transfer',
      subtitle: 'Send deposit requests or request JazzCash / Easypaisa payout',
      icon: ArrowLeftRight,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#087C52]',
      onClick: () => onNavigate('transfers'),
    },
    {
      id: 'plans',
      label: 'Investment Plans',
      subtitle: `Line-wise plans Rs. 100 – Rs. 5,000 · ${PLAN_DURATION_DAYS}-day term`,
      icon: Layers,
      iconBg: 'bg-sky-50',
      iconColor: 'text-[#0F294A]',
      onClick: () => onNavigate('plans'),
    },
    {
      id: 'wallet',
      label: 'Wallet',
      subtitle: `Balance ${formatCurrency(balance)} · Active Plans ${formatCurrency(lockedPrincipal)}`,
      icon: Wallet,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#087C52]',
      onClick: () => onNavigate('wallet'),
    },
    {
      id: 'share',
      label: 'Share & Invite',
      subtitle: 'Share your invite link with friends and view referrals',
      icon: Share2,
      iconBg: 'bg-sky-50',
      iconColor: 'text-[#126BBA]',
      onClick: () => onNavigate('share'),
    },
    {
      id: 'website-info',
      label: 'Website Information',
      subtitle: 'About Invest Pro, plan details, payout hours & 24/7 access',
      icon: Info,
      iconBg: 'bg-slate-100',
      iconColor: 'text-[#0F294A]',
      onClick: () => setShowInfo((prev) => !prev),
    },
    {
      id: 'help',
      label: 'Help Center',
      subtitle: 'Get help, view FAQs, or chat with support',
      icon: HelpCircle,
      iconBg: 'bg-emerald-50',
      iconColor: 'text-[#087C52]',
      onClick: () => onNavigate('help'),
    },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Large Profile Picture + Editable Name Header */}
      <section
        aria-label="Profile Details"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
      >
        <div className="h-24 bg-gradient-to-r from-[#0B2240] via-[#103A68] to-[#0B5A53]" />

        <div className="px-6 pb-6">
          <div className="-mt-14 flex flex-col items-center text-center">
            <div className="relative">
              <UserAvatar
                avatarId={currentUser.avatarId}
                fullName={currentUser.fullName}
                className="h-28 w-28 rounded-2xl border-4 border-white shadow-md sm:h-32 sm:w-32"
                textClassName="text-3xl"
              />
              <button
                type="button"
                onClick={() => {
                  setEditingAvatar((prev) => !prev);
                  setProfileError(null);
                }}
                aria-label="Change profile picture"
                title="Change cartoon avatar"
                className="absolute -bottom-1.5 -right-1.5 flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-[#126BBA] text-white shadow-md hover:bg-[#0F5A9E] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>

            {/* Editable Display Name with Pencil Button */}
            {!editingName ? (
              <div className="mt-4 flex items-center justify-center gap-2">
                <h2 className="font-display text-xl font-bold text-[#0F294A]">
                  {currentUser.fullName}
                  {isAdmin ? ' · Admin' : ''}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(currentUser.fullName);
                    setEditingName(true);
                    setProfileError(null);
                  }}
                  aria-label="Edit display name"
                  title="Edit name"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-[#0F294A] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSaveName}
                className="mt-4 flex w-full max-w-sm items-center gap-2"
              >
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  maxLength={120}
                  autoFocus
                  placeholder="Enter your name"
                  aria-label="Your display name"
                  className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#126BBA] focus:outline-none focus:ring-2 focus:ring-sky-700/20"
                />
                <button
                  type="submit"
                  disabled={savingName}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#087C52] text-white hover:bg-[#066341] disabled:opacity-60"
                  aria-label="Save name"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    setProfileError(null);
                  }}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                  aria-label="Cancel name edit"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            )}

            <p className="mt-1 font-mono text-xs text-slate-500">
              {accountSubtitle}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Tap the pencil icons above to change your cartoon picture or name
            </p>
          </div>

          {profileError && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-center text-xs font-medium text-[#DC2626]"
            >
              {profileError}
            </p>
          )}

          {/* Cartoon Avatar Picker */}
          {editingAvatar && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-[#F4F7FB] p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold text-[#0F294A]">
                  Choose a Cartoon Avatar
                </p>
                <button
                  type="button"
                  onClick={() => setEditingAvatar(false)}
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                  aria-label="Close avatar picker"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                {CARTOON_AVATARS.map((opt) => {
                  const selected = currentUser.avatarId === opt.id;
                  const busy = savingAvatarId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={savingAvatarId !== null}
                      onClick={() => void handleSelectAvatar(opt.id)}
                      className={`group flex flex-col items-center gap-1.5 rounded-xl border p-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
                        selected
                          ? 'border-[#126BBA] bg-white ring-2 ring-[#126BBA]/25'
                          : 'border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <img
                        src={opt.src}
                        alt={`${opt.label} cartoon avatar`}
                        referrerPolicy="no-referrer"
                        className="h-14 w-14 rounded-xl object-cover"
                      />
                      <span className="text-[11px] font-medium text-slate-700">
                        {busy ? 'Saving...' : opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Ordered Profile Menu Rows */}
      <section
        aria-label="Account Shortcuts"
        className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs divide-y divide-slate-200"
      >
        {actionItems.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={item.onClick}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-700"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.iconBg} ${item.iconColor}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.label}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                    item.id === 'website-info' && showInfo ? 'rotate-90' : ''
                  }`}
                />
              </button>

              {item.id === 'website-info' && showInfo && (
                <div className="border-t border-slate-100 bg-[#F4F7FB] px-5 py-4 text-xs leading-relaxed text-slate-700 space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-[#0F294A]">
                    <Globe className="h-4 w-4 text-[#087C52]" />
                    Invest Pro Platform Information
                  </div>
                  <p>
                    Invest Pro offers fixed line-wise plans from{' '}
                    <strong className="font-mono">Rs. 100</strong> to{' '}
                    <strong className="font-mono">Rs. 5,000</strong> with a{' '}
                    <strong>{PLAN_DURATION_DAYS}-day term</strong> and minimum{' '}
                    <strong className="font-mono text-[#087C52]">8% daily</strong>{' '}
                    automatic profit credited every 24 hours.
                  </p>
                  <p>
                    <strong>Withdrawal Timing:</strong> Daily 10:00 AM – 6:00 PM.
                    Earned profit can be withdrawn during daily payout hours.
                  </p>
                  <p>
                    <strong>Availability:</strong> Open 24/7 for everyone —
                    secured by Cloud Firestore and verified authentication.
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Large Prominent Logout Button */}
      <button
        type="button"
        onClick={onSignOut}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#DC2626] px-6 py-4 text-base font-bold text-white shadow-sm hover:bg-red-700 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
      >
        <LogOut className="h-5 w-5" />
        Log Out
      </button>
    </div>
  );
}
