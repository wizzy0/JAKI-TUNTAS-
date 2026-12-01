import { ArrowLeft, Camera, CheckCircle2, ShieldCheck } from 'lucide-react';
import { ReportCategory } from '../../types';

interface Screen3PhotoNotesProps {
  selectedCategory: ReportCategory | null;
  photoAttached: boolean;
  description: string;
  consentChecked: boolean;
  onTogglePhoto: () => void;
  onChangeDescription: (value: string) => void;
  onToggleConsent: () => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function Screen3PhotoNotes({
  selectedCategory,
  photoAttached,
  description,
  consentChecked,
  onTogglePhoto,
  onChangeDescription,
  onToggleConsent,
  onBack,
  onSubmit,
}: Screen3PhotoNotesProps) {
  const canSubmit = photoAttached && consentChecked;

  return (
    <section aria-labelledby="screen3-heading" className="space-y-5">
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
          id="screen3-heading"
          className="text-[22px] font-bold leading-snug text-[var(--text-primary)]"
        >
          Foto dan keterangan
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          {selectedCategory ?? 'Masalah kota'} · Jl. M.H. Thamrin, Kelurahan Menteng
        </p>
      </div>

      <div className="space-y-2">
        <span className="block text-[15px] font-semibold text-[var(--text-primary)]">
          Foto kejadian
        </span>

        <button
          type="button"
          onClick={onTogglePhoto}
          aria-pressed={photoAttached}
          className={`flex min-h-[124px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 text-center transition-colors ${
            photoAttached
              ? 'border-[var(--status-success)] bg-[var(--status-success-soft)]'
              : 'border-dashed border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]'
          }`}
        >
          {photoAttached ? (
            <>
              <CheckCircle2
                className="h-8 w-8 text-[var(--status-success)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold text-[var(--status-success)]">
                Foto terlampir
              </span>
              <span className="text-[14px] text-[var(--text-secondary)]">
                foto_kejadian_menteng.jpg · Ketuk untuk hapus simulasi
              </span>
            </>
          ) : (
            <>
              <Camera
                className="h-8 w-8 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span className="text-[16px] font-semibold text-[var(--text-primary)]">
                Ketuk untuk unggah foto
              </span>
              <span className="text-[14px] text-[var(--text-secondary)]">
                Simulasi lampiran foto kondisi lapangan
              </span>
            </>
          )}
        </button>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="report-description"
          className="block text-[15px] font-semibold text-[var(--text-primary)]"
        >
          Keterangan
        </label>
        <textarea
          id="report-description"
          rows={3}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          placeholder="Tulis detail kondisi atau patokan lokasi (opsional)..."
          className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-3 text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
        />
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-3">
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={onToggleConsent}
            className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent-primary)]"
          />
          <span className="text-[15px] font-medium leading-snug text-[var(--text-primary)]">
            Saya mengizinkan lokasi dan waktu foto dipakai untuk verifikasi
          </span>
        </label>

        <div className="flex items-start gap-2 border-t border-[var(--border-hairline)] pt-3 text-[14px] text-[var(--text-secondary)]">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <p className="leading-snug">
            Informasi waktu dan koordinat hanya dipakai petugas untuk memastikan penanganan di titik yang benar dan tidak dipublikasikan ke umum.
          </p>
        </div>
      </div>

      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 py-3 text-[16px] font-semibold transition-colors ${
            canSubmit
              ? 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.99]'
              : 'cursor-not-allowed bg-[var(--border-hairline)] text-[var(--text-secondary)]'
          }`}
        >
          Kirim laporan
        </button>
        {!canSubmit && (
          <p className="text-center text-[14px] text-[var(--text-secondary)]">
            Lampirkan foto dan centang persetujuan untuk mengirim laporan.
          </p>
        )}
      </div>
    </section>
  );
}
