import { ArrowLeft, Check, MapPin } from 'lucide-react';
import { REPORT_CATEGORIES, ReportCategory } from '../../types';

interface Screen2CategoryLocationProps {
  selectedCategory: ReportCategory | null;
  onSelectCategory: (category: ReportCategory) => void;
  onBack: () => void;
  onNext: () => void;
}

export function Screen2CategoryLocation({
  selectedCategory,
  onSelectCategory,
  onBack,
  onNext,
}: Screen2CategoryLocationProps) {
  return (
    <section aria-labelledby="screen2-heading" className="space-y-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 -ml-2 text-[15px] font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] transition-colors"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Kembali</span>
        </button>
      </div>

      <div>
        <h1
          id="screen2-heading"
          className="text-[22px] font-bold leading-snug text-[var(--text-primary)]"
        >
          Pilih kategori dan lokasi
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Tentukan jenis masalah agar sistem meneruskan laporan ke unit yang tepat.
        </p>
      </div>

      <div className="space-y-2.5">
        <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
          Kategori masalah
        </h2>
        <div
          role="group"
          aria-label="Pilihan kategori masalah"
          className="flex flex-wrap gap-2"
        >
          {REPORT_CATEGORIES.map((category) => {
            const isSelected = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectCategory(category)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-[14px] font-medium transition-colors ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                <span>{category}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
        <div className="relative h-[168px] w-full bg-[var(--bg-subtle)]" aria-hidden="true">
          <svg
            viewBox="0 0 360 168"
            className="h-full w-full"
            role="img"
            aria-label="Peta lokasi Jl. M.H. Thamrin, Kelurahan Menteng"
          >
            <rect width="360" height="168" fill="var(--bg-subtle)" />
            {/* City blocks */}
            <rect x="18" y="16" width="96" height="52" rx="6" fill="var(--bg-card)" opacity="0.85" />
            <rect x="136" y="16" width="92" height="52" rx="6" fill="var(--bg-card)" opacity="0.85" />
            <rect x="250" y="16" width="92" height="52" rx="6" fill="var(--bg-card)" opacity="0.85" />
            <rect x="18" y="96" width="96" height="56" rx="6" fill="var(--bg-card)" opacity="0.85" />
            <rect x="136" y="96" width="92" height="56" rx="6" fill="var(--bg-card)" opacity="0.85" />
            <rect x="250" y="96" width="92" height="56" rx="6" fill="var(--bg-card)" opacity="0.85" />

            {/* Roads */}
            <rect x="0" y="74" width="360" height="16" fill="var(--border-hairline)" />
            <rect x="118" y="0" width="14" height="168" fill="var(--border-hairline)" />
            <rect x="232" y="0" width="14" height="168" fill="var(--border-hairline)" />

            {/* Roundabout landmark */}
            <circle cx="125" cy="82" r="14" fill="var(--bg-card)" stroke="var(--border-hairline)" strokeWidth="4" />
            <circle cx="125" cy="82" r="5" fill="var(--accent-primary)" opacity="0.35" />

            {/* Street label */}
            <text
              x="162"
              y="86"
              fontSize="11"
              fontWeight="600"
              fill="var(--text-secondary)"
              fontFamily="Segoe UI, Roboto, system-ui, sans-serif"
            >
              Jl. M.H. Thamrin
            </text>

            {/* Location Pin */}
            <g transform="translate(180, 56)">
              <circle cx="0" cy="24" r="10" fill="var(--accent-primary)" opacity="0.2" />
              <path
                d="M0 -14 C-9 -14 -16 -7 -16 2 C-16 13 0 24 0 24 C0 24 16 13 16 2 C16 -7 9 -14 0 -14 Z"
                fill="var(--accent-primary)"
              />
              <circle cx="0" cy="2" r="5.5" fill="#ffffff" />
            </g>
          </svg>
        </div>

        <div className="flex items-start gap-3 p-4">
          <MapPin
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-[var(--text-primary)]">
              Jl. M.H. Thamrin, Kelurahan Menteng
            </div>
            <div className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
              Wilayah otomatis terdeteksi · Jakarta Pusat
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={onNext}
          disabled={!selectedCategory}
          className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 py-3 text-[16px] font-semibold transition-colors ${
            selectedCategory
              ? 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.99]'
              : 'cursor-not-allowed bg-[var(--border-hairline)] text-[var(--text-secondary)]'
          }`}
        >
          Lanjut
        </button>
        {!selectedCategory && (
          <p className="text-center text-[14px] text-[var(--text-secondary)]">
            Pilih minimal satu kategori untuk melanjutkan.
          </p>
        )}
      </div>
    </section>
  );
}
