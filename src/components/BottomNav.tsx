import { Layers, User, Wallet } from 'lucide-react';
import { NavSection } from '../types/investPro';

interface BottomNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}

const BOTTOM_ITEMS: Array<{
  id: 'plans' | 'wallet' | 'profile';
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'plans', label: 'Invest', icon: Layers },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNav({ activeSection, onSelectSection }: BottomNavProps) {
  return (
    <nav
      aria-label="Primary bottom navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200/90 bg-white/95 shadow-[0_-4px_18px_rgba(11,34,64,0.06)] backdrop-blur-md lg:left-64"
    >
      <div className="mx-auto grid h-[72px] max-w-2xl grid-cols-3 items-stretch px-2 pb-[env(safe-area-inset-bottom)]">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            activeSection === item.id ||
            (item.id === 'wallet' && activeSection === 'transfers');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 ${
                active
                  ? 'text-[#0F294A]'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-1 w-12 -translate-x-1/2 rounded-b-full bg-gradient-to-r from-[#126BBA] to-[#087C52]"
                />
              )}
              <span
                className={`flex h-9 w-12 items-center justify-center rounded-xl transition-colors duration-150 ${
                  active
                    ? 'bg-gradient-to-r from-[#126BBA] to-[#087C52] text-white shadow-xs'
                    : 'bg-transparent text-slate-500 group-hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              <span
                className={`text-xs font-semibold tracking-tight whitespace-nowrap ${
                  active ? 'text-[#0F294A]' : 'text-slate-500'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
