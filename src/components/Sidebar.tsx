import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  HardDrive,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MoreVertical,
  Share2,
  ShieldCheck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { UserAccount } from '../types/auth';
import { NavSection } from '../types/investPro';
import { PWAInstallButton } from './PWAInstallButton';
import { UserAvatar } from './UserAvatar';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  pendingCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  currentUser: UserAccount;
  onSignOut: () => void;
}

const USER_NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'plans', label: 'Investment Plans', icon: Layers },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transfers', label: 'Deposit & Withdraw', icon: ArrowLeftRight },
  { id: 'share', label: 'Share & Invite', icon: Share2 },
  { id: 'drive', label: 'Google Drive', icon: HardDrive },
  { id: 'help', label: 'Help Center', icon: HelpCircle },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  pendingCount,
  mobileOpen,
  onCloseMobile,
  currentUser,
  onSignOut,
}: SidebarProps) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const isAdmin = currentUser.role === 'admin';

  const navItems = isAdmin
    ? [
        ...USER_NAV_ITEMS,
        { id: 'admin' as NavSection, label: 'Super Admin', icon: ShieldCheck },
      ]
    : USER_NAV_ITEMS;

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const handleNav = (section: NavSection) => {
    setProfileMenuOpen(false);
    onSelectSection(section);
    onCloseMobile();
  };

  const accountSubtitle = currentUser.email ?? currentUser.phone ?? '';

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/10 bg-gradient-to-b from-[#091C36] via-[#0F294A] to-[#0B3540] text-slate-100 transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#126BBA] to-[#087C52] text-sm font-bold text-white shadow-sm"
            >
              IP
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
              Invest Pro
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-2 text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#126BBA] to-[#0E8377] text-white shadow-sm'
                    : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-white' : 'text-sky-200/70'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.id === 'admin' && pendingCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white' : 'text-amber-300'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div
          ref={menuContainerRef}
          className="relative border-t border-white/10 bg-black/15 px-3.5 py-3.5"
        >
          {profileMenuOpen && (
            <div
              role="menu"
              aria-label="Account options"
              className="absolute bottom-full left-3 right-3 z-50 mb-2 space-y-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => handleNav('chat')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
                  activeSection === 'chat'
                    ? 'bg-sky-50 text-[#126BBA]'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <MessageSquare
                  className={`h-4 w-4 shrink-0 ${
                    activeSection === 'chat' ? 'text-[#126BBA]' : 'text-[#087C52]'
                  }`}
                />
                <span>Admin Chat</span>
              </button>

              <PWAInstallButton variant="menu" label="Install App" />

              <div className="my-1 border-t border-slate-100" role="separator" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  onSignOut();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#DC2626] hover:bg-red-50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar
                avatarId={currentUser.avatarId}
                fullName={currentUser.fullName}
                className="h-9 w-9 rounded-lg"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {currentUser.fullName}
                  {isAdmin ? ' · Admin' : ''}
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-sky-100/70">
                  {accountSubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label="Open profile menu"
              title="More options"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                profileMenuOpen
                  ? 'bg-white/20 text-white'
                  : 'text-sky-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
