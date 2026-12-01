import { BarChart3, ClipboardList, FileSearch, Home } from 'lucide-react';
import { ScreenNumber } from '../types';

interface BottomNavProps {
  currentScreen: ScreenNumber;
  onNavigate: (screen: ScreenNumber) => void;
}

interface NavTab {
  id: 'warga' | 'pelacak' | 'petugas' | 'walikota';
  label: string;
  targetScreen: ScreenNumber;
  activeScreens: ScreenNumber[];
  icon: typeof Home;
}

const NAV_TABS: NavTab[] = [
  {
    id: 'warga',
    label: 'Warga',
    targetScreen: 1,
    activeScreens: [1, 2, 3],
    icon: Home,
  },
  {
    id: 'pelacak',
    label: 'Pelacak',
    targetScreen: 4,
    activeScreens: [4],
    icon: FileSearch,
  },
  {
    id: 'petugas',
    label: 'Petugas',
    targetScreen: 5,
    activeScreens: [5, 6],
    icon: ClipboardList,
  },
  {
    id: 'walikota',
    label: 'Wali kota',
    targetScreen: 7,
    activeScreens: [7],
    icon: BarChart3,
  },
];

export function BottomNav({ currentScreen, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi peran utama"
      className="sticky bottom-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-card)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4">
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.activeScreens.includes(currentScreen);

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.targetScreen)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={`Buka tampilan ${tab.label}`}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[14px] transition-colors whitespace-nowrap ${
                isActive
                  ? 'font-semibold text-[var(--accent-primary)]'
                  : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-3 right-3 h-[3px] rounded-b-sm bg-[var(--accent-primary)]"
                />
              )}
              <Icon className="h-5 w-5 shrink-0" strokeWidth={isActive ? 2.4 : 1.8} aria-hidden="true" />
              <span className="leading-tight whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
