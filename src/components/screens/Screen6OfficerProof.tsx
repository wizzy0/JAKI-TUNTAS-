import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import { OfficerTask } from '../../types';

interface Screen6OfficerProofProps {
  task: OfficerTask;
  proofPhotoAttached: boolean;
  isVerified: boolean;
  onToggleProofPhoto: () => void;
  onVerifyAndComplete: () => void;
  onBack: () => void;
  onGoToMayorDashboard: () => void;
}

const VERIFICATION_CHECKS = [
  'Lokasi cocok (selisih 12 m)',
  'Waktu foto tercatat hari ini',
  'Metadata foto utuh',
];

export function Screen6OfficerProof({
  task,
  proofPhotoAttached,
  isVerified,
  onToggleProofPhoto,
  onVerifyAndComplete,
  onBack,
  onGoToMayorDashboard,
}: Screen6OfficerProofProps) {
  return (
    <section aria-labelledby="screen6-heading" className="space-y-5">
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
          id="screen6-heading"
          className="text-[22px] font-bold leading-snug text-[var(--text-primary)]"
        >
          Bukti penyelesaian
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Unggah foto kondisi akhir untuk diverifikasi sistem secara otomatis.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-1.5">
        <div className="text-[14px] font-medium tabular-nums text-[var(--text-secondary)]">
          {task.ticketNumber} · {isVerified ? 'Selesai' : task.slaLabel}
        </div>
        <div className="text-[17px] font-semibold text-[var(--text-primary)]">
          {task.title}
        </div>
        <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
          <MapPin className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>{task.location}</span>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-[15px] font-semibold text-[var(--text-primary)]">
          Foto bukti penanganan
        </span>

        <button
          type="button"
          onClick={onToggleProofPhoto}
          disabled={isVerified}
          aria-pressed={proofPhotoAttached}
          className={`flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center transition-colors ${
            proofPhotoAttached
              ? 'border-[var(--status-success)] bg-[var(--status-success-soft)]'
              : 'border-dashed border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]'
          } ${isVerified ? 'cursor-default' : ''}`}
        >
          {proofPhotoAttached ? (
            <>
              <CheckCircle2
                className="h-8 w-8 text-[var(--status-success)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold text-[var(--status-success)]">
                Foto bukti diunggah
              </span>
              <span className="text-[14px] text-[var(--text-secondary)]">
                bukti_tuntas_menteng.jpg {!isVerified ? '· Ketuk untuk ganti' : ''}
              </span>
            </>
          ) : (
            <>
              <Camera
                className="h-8 w-8 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold text-[var(--text-primary)]">
                Ketuk untuk unggah bukti foto
              </span>
              <span className="text-[14px] text-[var(--text-secondary)]">
                Simulasi unggah foto setelah perbaikan
              </span>
            </>
          )}
        </button>
      </div>

      {proofPhotoAttached && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-3"
        >
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            Hasil verifikasi sistem
          </h2>
          <ul className="space-y-2.5">
            {VERIFICATION_CHECKS.map((item) => (
              <li
                key={item}
                className="flex items-center gap-2.5 text-[15px] font-medium text-[var(--text-primary)]"
              >
                <CheckCircle2
                  className="h-5 w-5 shrink-0 text-[var(--status-success)]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {isVerified && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--status-success)] bg-[var(--status-success-soft)] p-4 text-[15px] font-semibold text-[var(--status-success)]"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Laporan ditandai selesai. Warga sudah diberi tahu.</span>
        </div>
      )}

      <div className="space-y-3 pt-1">
        {!isVerified ? (
          <>
            <button
              type="button"
              onClick={onVerifyAndComplete}
              disabled={!proofPhotoAttached}
              className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 py-3 text-[16px] font-semibold transition-colors ${
                proofPhotoAttached
                  ? 'bg-[var(--status-success)] text-white hover:opacity-95 active:scale-[0.99]'
                  : 'cursor-not-allowed bg-[var(--border-hairline)] text-[var(--text-secondary)]'
              }`}
            >
              Verifikasi dan tandai selesai
            </button>
            {!proofPhotoAttached && (
              <p className="text-center text-[14px] text-[var(--text-secondary)]">
                Unggah foto bukti terlebih dahulu untuk menjalankan verifikasi.
              </p>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={onGoToMayorDashboard}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[16px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.99] transition-colors"
          >
            <span>Lihat dasbor wali kota</span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}
