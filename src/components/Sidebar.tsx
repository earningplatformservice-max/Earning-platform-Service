import {
  ArrowLeftRight,
  Calculator,
  HardDrive,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { UserAccount } from '../types/auth';
import { NavSection } from '../types/investPro';
import { PWAInstallButton } from './PWAInstallButton';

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
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transfers', label: 'Deposit & Withdraw', icon: ArrowLeftRight },
  { id: 'calculator', label: 'Rate Calculator', icon: Calculator },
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
  const isAdmin = currentUser.role === 'admin';

  const navItems = isAdmin
    ? [
        ...USER_NAV_ITEMS,
        { id: 'admin' as NavSection, label: 'Super Admin', icon: ShieldCheck },
      ]
    : USER_NAV_ITEMS;

  const handleNav = (section: NavSection) => {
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
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary Navigation"
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
          >
            <span className="font-display text-lg font-bold tracking-tight text-[#0F294A] whitespace-nowrap">
              Invest Pro
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 lg:hidden"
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
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-sky-200' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.id === 'admin' && pendingCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-sky-200' : 'text-amber-700'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-4 py-4">
          <button
            type="button"
            onClick={() => handleNav('chat')}
            className={`mb-3 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap ${
              activeSection === 'chat'
                ? 'bg-[#0F294A] text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <MessageSquare
              className={`h-3.5 w-3.5 shrink-0 ${
                activeSection === 'chat' ? 'text-sky-200' : 'text-[#126BBA]'
              }`}
            />
            <span>Admin Chat</span>
          </button>

          <div className="px-2">
            <p className="truncate text-xs font-semibold text-slate-900">
              {currentUser.fullName}
              {isAdmin ? ' · Admin' : ''}
            </p>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
              {accountSubtitle}
            </p>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={onSignOut}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              Sign Out
            </button>
            <PWAInstallButton variant="compact" label="App" />
          </div>
        </div>
      </aside>
    </>
  );
}
