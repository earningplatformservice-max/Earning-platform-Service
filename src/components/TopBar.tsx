import { MoreVertical, Share2 } from 'lucide-react';
import { NavSection } from '../types/investPro';

interface TopBarProps {
  activeSection: NavSection;
  onOpenMobile: () => void;
  onNewDeposit: () => void;
  onOpenShare: () => void;
  onOpenAdmin: () => void;
  isAdmin: boolean;
}

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  plans: 'Invest',
  wallet: 'Wallet',
  profile: 'Profile',
  transfers: 'Deposit & Withdraw',
  share: 'Share & Invite',
  drive: 'Google Drive',
  chat: 'Admin Chat',
  help: 'Help Center',
  admin: 'Super Admin',
};

export function TopBar({
  activeSection,
  onOpenMobile,
  onNewDeposit,
  onOpenShare,
  onOpenAdmin,
  isAdmin,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div
        aria-hidden="true"
        className="h-0.5 w-full bg-gradient-to-r from-[#0B2240] via-[#126BBA] to-[#087C52]"
      />
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobile}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 lg:hidden"
            aria-label="Open side menu"
            title="Open menu"
          >
            <MoreVertical className="h-5 w-5" />
          </button>

          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-sm min-w-0"
          >
            <span className="font-medium text-slate-500 whitespace-nowrap">
              Invest Pro
            </span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <h1 className="font-display font-semibold text-[#0F294A] truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </nav>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200/80 bg-sky-50/70 px-3 py-2 text-xs font-medium text-[#0F294A] hover:bg-sky-100/80 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
          >
            <Share2 className="h-3.5 w-3.5 text-[#126BBA]" />
            <span className="hidden sm:inline">Share & Invite</span>
            <span className="sm:hidden">Share</span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#183C6B] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
            >
              Super Admin
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewDeposit}
              className="inline-flex items-center rounded-lg bg-gradient-to-r from-[#126BBA] to-[#087C52] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-[#0F5A9E] hover:to-[#066341] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 whitespace-nowrap shrink-0"
            >
              New Deposit
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
