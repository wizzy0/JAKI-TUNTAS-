import { AlertTriangle, CheckCircle2, ChevronRight, Clock, MapPin } from 'lucide-react';
import { OfficerTask } from '../../types';

interface Screen5OfficerTasksProps {
  tasks: OfficerTask[];
  completedTaskIds: string[];
  onSelectTask: (taskId: string) => void;
}

export function Screen5OfficerTasks({
  tasks,
  completedTaskIds,
  onSelectTask,
}: Screen5OfficerTasksProps) {
  return (
    <section aria-labelledby="screen5-heading" className="space-y-5">
      <div>
        <h1
          id="screen5-heading"
          className="text-[22px] font-bold leading-snug text-[var(--text-primary)]"
        >
          Daftar tugas petugas
        </h1>
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
          Kelurahan Menteng · Diurutkan berdasarkan sisa batas waktu (SLA)
        </p>
      </div>

      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--status-danger-soft)] p-3.5 text-[14px] text-[var(--status-danger)]"
      >
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="font-medium leading-snug">
          Laporan terlambat otomatis dieskalasi ke camat
        </span>
      </div>

      <div className="space-y-3">
        {tasks.map((task) => {
          const isDone = completedTaskIds.includes(task.id);
          const isDanger = !isDone && task.severity === 'danger';

          return (
            <button
              key={task.id}
              type="button"
              onClick={() => onSelectTask(task.id)}
              className="flex min-h-[84px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-left hover:border-[var(--accent-primary)] active:scale-[0.99] transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-medium tabular-nums text-[var(--text-secondary)]">
                    {task.ticketNumber}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[14px] font-semibold ${
                      isDone
                        ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                        : isDanger
                          ? 'bg-[var(--status-danger-soft)] text-[var(--status-danger)]'
                          : 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : isDanger ? (
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{isDone ? 'Selesai' : task.slaLabel}</span>
                  </span>
                </div>

                <div className="text-[16px] font-semibold leading-snug text-[var(--text-primary)]">
                  {task.title}
                </div>

                <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                  <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{task.location}</span>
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

      <p className="text-[14px] text-[var(--text-secondary)]">
        Ketuk salah satu tugas untuk mengunggah foto bukti penyelesaian.
      </p>
    </section>
  );
}
