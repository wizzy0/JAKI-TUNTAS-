import { ArrowRight, Check, Clock, MapPin } from 'lucide-react';
import { ReportCategory } from '../../types';

interface Screen4TrackerProps {
  ticketNumber: string;
  category: ReportCategory;
  location: string;
  description: string;
  photoAttached: boolean;
  isCompleted: boolean;
  isViewingCompletedNearby: boolean;
  onBackToMainTicket: () => void;
  onGoToOfficerView: () => void;
}

export function Screen4Tracker({
  ticketNumber,
  category,
  location,
  description,
  photoAttached,
  isCompleted,
  isViewingCompletedNearby,
  onBackToMainTicket,
  onGoToOfficerView,
}: Screen4TrackerProps) {
  const steps = [
    {
      id: 1,
      title: 'Laporan diterima',
      subtitle: 'Tercatat otomatis di sistem Jakarta Pusat',
      state: 'done' as const,
    },
    {
      id: 2,
      title: 'Diteruskan otomatis ke Kelurahan Menteng',
      subtitle: 'Penugasan wilayah sesuai titik lokasi',
      state: 'done' as const,
    },
    {
      id: 3,
      title: 'Sedang dikerjakan',
      subtitle: isCompleted
        ? 'Penanganan lapangan telah diselesaikan petugas'
        : 'Sisa waktu 2 hari',
      state: isCompleted ? ('done' as const) : ('active' as const),
    },
    {
      id: 4,
      title: 'Selesai dan diverifikasi',
      subtitle: isCompleted
        ? 'Bukti foto, lokasi, dan waktu lolos verifikasi sistem'
        : 'Menunggu bukti penyelesaian petugas',
      state: isCompleted ? ('done' as const) : ('pending' as const),
    },
  ];

  return (
    <section aria-labelledby="screen4-heading" className="space-y-5">
      <div>
        <h1
          id="screen4-heading"
          className="text-[22px] font-bold leading-snug text-[var(--text-primary)]"
        >
          Pelacak status laporan
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Pantau progres penanganan dan batas waktu penyelesaian.
        </p>
      </div>

      {isViewingCompletedNearby && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[14px]">
          <span className="text-[var(--text-secondary)]">
            Menampilkan laporan terdekat selesai.
          </span>
          <button
            type="button"
            onClick={onBackToMainTicket}
            className="min-h-[36px] font-semibold text-[var(--accent-primary)] underline underline-offset-2"
          >
            Lihat tiket JKT-PST-0482
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[14px] text-[var(--text-secondary)]">Nomor tiket</div>
            <div className="text-[20px] font-bold tabular-nums tracking-tight text-[var(--text-primary)]">
              {ticketNumber}
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[14px] font-semibold ${
              isCompleted
                ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                : 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
            }`}
          >
            <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>SLA 3 hari</span>
          </span>
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-3 space-y-1.5 text-[14px]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[var(--text-secondary)]">Kategori</span>
            <span className="font-semibold text-[var(--text-primary)]">{category}</span>
          </div>
          <div className="flex items-start justify-between gap-2">
            <span className="text-[var(--text-secondary)] shrink-0">Lokasi</span>
            <span className="inline-flex items-start justify-end gap-1 text-right font-medium text-[var(--text-primary)]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
              <span>{location}</span>
            </span>
          </div>
          {photoAttached && !isViewingCompletedNearby && (
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Lampiran</span>
              <span className="font-medium text-[var(--status-success)]">Foto terlampir</span>
            </div>
          )}
          {description.trim() && !isViewingCompletedNearby && (
            <div className="pt-1 text-[14px] text-[var(--text-secondary)]">
              Catatan warga: “{description.trim()}”
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
        <h2 className="mb-4 text-[16px] font-semibold text-[var(--text-primary)]">
          Riwayat penanganan
        </h2>

        <ol className="space-y-0">
          {steps.map((step, index) => {
            const isLast = index === steps.length - 1;
            const isDone = step.state === 'done';
            const isActive = step.state === 'active';

            return (
              <li key={step.id} className="relative flex gap-3.5 pb-5 last:pb-0">
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[13px] top-7 bottom-0 w-[2px] ${
                      isDone ? 'bg-[var(--status-success)]' : 'bg-[var(--border-hairline)]'
                    }`}
                  />
                )}

                <span
                  aria-hidden="true"
                  className={`relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-[14px] font-bold ${
                    isDone
                      ? 'border-[var(--status-success)] bg-[var(--status-success)] text-white'
                      : isActive
                        ? 'border-[var(--status-amber)] bg-[var(--status-amber-soft)] text-[var(--status-amber)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isDone ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  ) : (
                    <span>{step.id}</span>
                  )}
                </span>

                <div className="min-w-0 flex-1 pt-0.5">
                  <div
                    className={`text-[15px] font-semibold leading-snug ${
                      isDone || isActive
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {step.title}
                  </div>
                  <div
                    className={`mt-0.5 text-[14px] leading-snug ${
                      isActive
                        ? 'font-semibold text-[var(--status-amber)]'
                        : isDone && step.id === 4
                          ? 'font-medium text-[var(--status-success)]'
                          : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {step.subtitle}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <button
        type="button"
        onClick={onGoToOfficerView}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[16px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.99] transition-colors"
      >
        <span>Lihat sisi petugas (demo)</span>
        <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
      </button>
    </section>
  );
}
