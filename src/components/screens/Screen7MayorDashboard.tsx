import { KECAMATAN_OVERDUE_DATA } from '../../types';

export function Screen7MayorDashboard() {
  const maxCount = Math.max(...KECAMATAN_OVERDUE_DATA.map((item) => item.count));

  return (
    <section aria-labelledby="screen7-heading" className="space-y-5">
      <div>
        <h1
          id="screen7-heading"
          className="text-[22px] font-bold leading-snug text-[var(--text-primary)]"
        >
          Dasbor wali kota
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Pemantauan kinerja layanan pengaduan · Jakarta Pusat
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3" aria-label="Indikator kinerja utama">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
          <div className="text-[24px] font-bold tabular-nums leading-tight text-[var(--accent-primary)]">
            78%
          </div>
          <div className="mt-1.5 text-[14px] font-semibold leading-snug text-[var(--text-primary)]">
            Selesai sesuai SLA
          </div>
          <div className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Target 80%
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
          <div className="text-[24px] font-bold tabular-nums leading-tight text-[var(--text-primary)]">
            2,6 hari
          </div>
          <div className="mt-1.5 text-[14px] font-semibold leading-snug text-[var(--text-primary)]">
            Rata-rata penyelesaian
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
          <div className="text-[24px] font-bold tabular-nums leading-tight text-[var(--text-primary)]">
            1.248
          </div>
          <div className="mt-1.5 text-[14px] font-semibold leading-snug text-[var(--text-primary)]">
            Laporan masuk
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5">
          <div className="text-[24px] font-bold tabular-nums leading-tight text-[var(--status-success)]">
            4,1 dari 5
          </div>
          <div className="mt-1.5 text-[14px] font-semibold leading-snug text-[var(--text-primary)]">
            Kepuasan warga
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Laporan terlambat per kecamatan
          </h2>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Jumlah laporan melewati batas waktu SLA bulan berjalan
          </p>
        </div>

        <ul className="space-y-3" aria-label="Grafik batang laporan terlambat per kecamatan">
          {KECAMATAN_OVERDUE_DATA.map((item) => {
            const widthPercent = Math.round((item.count / maxCount) * 100);
            const barColor =
              item.count >= 10
                ? 'var(--status-danger)'
                : item.count >= 6
                  ? 'var(--status-amber)'
                  : 'var(--accent-primary)';

            return (
              <li key={item.name} className="flex items-center gap-2.5 text-[14px]">
                <span className="w-[116px] shrink-0 font-medium text-[var(--text-primary)]">
                  {item.name}
                </span>
                <div
                  className="h-5 flex-1 overflow-hidden rounded-md bg-[var(--bg-subtle)]"
                  aria-hidden="true"
                >
                  <div
                    className="h-full rounded-md transition-all duration-150"
                    style={{
                      width: `${widthPercent}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
                <span
                  className="w-[28px] shrink-0 text-right font-bold tabular-nums text-[var(--text-primary)]"
                  aria-label={`${item.name}: ${item.count} laporan terlambat`}
                >
                  {item.count}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
