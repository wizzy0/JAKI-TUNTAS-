import { CheckCircle2, ChevronRight, Clock, MapPin, Plus } from 'lucide-react';
import { NearbyReport } from '../../types';

interface Screen1HomeProps {
  nearbyReports: NearbyReport[];
  onStartReport: () => void;
  onSelectNearbyReport: (report: NearbyReport) => void;
}

export function Screen1Home({
  nearbyReports,
  onStartReport,
  onSelectNearbyReport,
}: Screen1HomeProps) {
  return (
    <section aria-labelledby="screen1-heading" className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
        <p className="text-[14px] font-medium text-[var(--text-secondary)]">
          Kota Administrasi Jakarta Pusat
        </p>
        <h1
          id="screen1-heading"
          className="mt-1.5 text-[24px] font-bold leading-snug tracking-tight text-[var(--text-primary)] [text-wrap:balance]"
        >
          Ada masalah di sekitar Anda?
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
          Laporkan gangguan lingkungan agar diteruskan otomatis ke kelurahan berwenang dengan batas waktu penyelesaian yang jelas.
        </p>

        <button
          type="button"
          onClick={onStartReport}
          className="mt-5 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-[16px] font-semibold text-white hover:bg-[var(--accent-primary-hover)] active:scale-[0.99] transition-colors"
        >
          <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Buat laporan</span>
        </button>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Laporan terdekat
          </h2>
          <span className="text-[14px] text-[var(--text-secondary)]">
            Ketuk untuk lacak
          </span>
        </div>

        <div className="space-y-2.5">
          {nearbyReports.map((report) => {
            const isCompleted = report.status === 'selesai';

            return (
              <button
                key={report.id}
                type="button"
                onClick={() => onSelectNearbyReport(report)}
                className="flex min-h-[76px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-left hover:border-[var(--accent-primary)] active:scale-[0.99] transition-colors"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="text-[16px] font-semibold leading-snug text-[var(--text-primary)]">
                    {report.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
                    <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                      <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{report.ticketNumber}</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        isCompleted
                          ? 'text-[var(--status-success)]'
                          : 'text-[var(--status-amber)]'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{isCompleted ? 'Selesai' : 'Dikerjakan'}</span>
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
