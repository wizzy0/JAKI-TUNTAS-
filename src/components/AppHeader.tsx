import { RotateCcw } from 'lucide-react';
import { ScreenNumber } from '../types';

interface AppHeaderProps {
  currentScreen: ScreenNumber;
  onResetDemo: () => void;
}

export function AppHeader({ currentScreen, onResetDemo }: AppHeaderProps) {
  return (
    <header
      className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] pt-[env(safe-area-inset-top)]"
      aria-label="Kepala aplikasi"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-2">
        <div className="min-w-0">
          <div className="text-[17px] font-bold leading-tight tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            JAKI Tuntas
          </div>
          <div className="text-[14px] leading-tight text-[var(--text-secondary)] whitespace-nowrap">
            Data simulasi
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className="text-[14px] font-medium tabular-nums text-[var(--text-secondary)] whitespace-nowrap"
            aria-live="polite"
          >
            Layar {currentScreen} dari 7
          </span>
          <button
            type="button"
            onClick={onResetDemo}
            aria-label="Reset demo ke awal"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2 text-[14px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] active:scale-[0.98] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Reset demo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
