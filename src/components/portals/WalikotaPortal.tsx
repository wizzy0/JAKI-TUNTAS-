import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Inbox,
  LogOut,
  MapPin,
  Send,
  Star,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  db,
  emailToAssignmentId,
  getFriendlyFirestoreErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../../firebase';
import {
  ActiveAgencyCode,
  AGENCIES,
  AgencyCode,
  getAgencyInfo,
  ReportRecord,
  RoleAssignment,
  UserProfile,
} from '../../types';
import { MayorReportsMap } from '../maps/MayorReportsMap';

interface WalikotaPortalProps {
  profile: UserProfile;
  authReady: boolean;
  onSwitchPortal: () => void;
  onSignOut: () => void;
}

type MayorTab = 'disposisi' | 'dasbor' | 'peran';

export function WalikotaPortal({
  profile,
  authReady,
  onSwitchPortal,
  onSignOut,
}: WalikotaPortalProps) {
  const [activeTab, setActiveTab] = useState<MayorTab>('disposisi');
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'masuk' | 'semua' | 'diteruskan' | 'selesai'>('masuk');

  // Per-report disposition selections
  const [selectedAgencyByReport, setSelectedAgencyByReport] = useState<Record<string, ActiveAgencyCode>>({});
  const [noteByReport, setNoteByReport] = useState<Record<string, string>>({});
  const [slaHoursByReport, setSlaHoursByReport] = useState<Record<string, number>>({});
  const [forwardingId, setForwardingId] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Role management state
  const [assignments, setAssignments] = useState<RoleAssignment[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<'petugas' | 'walikota'>('petugas');
  const [newAgency, setNewAgency] = useState<ActiveAgencyCode>('dishub');
  const [savingRole, setSavingRole] = useState(false);

  // Live listener for all reports
  useEffect(() => {
    if (!authReady || !profile.uid) return;
    setLoadingReports(true);
    const q = query(
      collection(db, 'reports'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const items: ReportRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReportRecord, 'id'>),
        }));
        setReports(items);
        setLoadingReports(false);
      },
      (err) => {
        setLoadingReports(false);
        handleFirestoreError(err, OperationType.LIST, 'reports');
      }
    );
    return unsubscribe;
  }, [authReady, profile.uid]);

  // Live listeners for roleAssignments and users when in peran tab
  useEffect(() => {
    if (!authReady || !profile.uid || activeTab !== 'peran') return;

    const unsubAssign = onSnapshot(
      query(collection(db, 'roleAssignments'), limit(50)),
      (snap) => {
        setAssignments(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RoleAssignment, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'roleAssignments')
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(50)),
      (snap) => {
        setRegisteredUsers(
          snap.docs.map((d) => ({
            ...(d.data() as UserProfile),
            uid: d.id,
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    return () => {
      unsubAssign();
      unsubUsers();
    };
  }, [authReady, profile.uid, activeTab]);

  const incomingCount = useMemo(
    () => reports.filter((r) => r.status === 'masuk').length,
    [reports]
  );

  const visibleReports = useMemo(() => {
    return reports.filter((r) => {
      if (statusFilter === 'masuk') return r.status === 'masuk';
      if (statusFilter === 'diteruskan')
        return r.status === 'diteruskan' || r.status === 'dikerjakan';
      if (statusFilter === 'selesai') return r.status === 'selesai';
      return true;
    });
  }, [reports, statusFilter]);

  const kpiMetrics = useMemo(() => {
    const total = reports.length;
    const completed = reports.filter((r) => r.status === 'selesai');
    const onTimeCompleted = completed.filter((r) => {
      const doneMs = r.completedAt?.toMillis?.() ?? 0;
      const deadlineMs = r.slaDeadlineAt?.toMillis?.() ?? 0;
      return deadlineMs === 0 || doneMs <= deadlineMs;
    });
    const slaRate =
      completed.length > 0
        ? Math.round((onTimeCompleted.length / completed.length) * 100)
        : 0;

    let avgDaysText = '—';
    const validDurations = completed
      .map((r) => {
        const start = r.createdAt?.toMillis?.() ?? 0;
        const end = r.completedAt?.toMillis?.() ?? 0;
        return start > 0 && end >= start ? (end - start) / (1000 * 60 * 60 * 24) : -1;
      })
      .filter((d) => d >= 0);

    if (validDurations.length > 0) {
      const avg = validDurations.reduce((acc, v) => acc + v, 0) / validDurations.length;
      avgDaysText = `${avg.toFixed(1).replace('.', ',')} hari`;
    }

    const reviewed = reports.filter((r) => r.hasReview && r.reviewRating > 0);
    const avgSatisfaction =
      reviewed.length > 0
        ? (reviewed.reduce((acc, r) => acc + r.reviewRating, 0) / reviewed.length)
            .toFixed(1)
            .replace('.', ',')
        : '—';

    return {
      total,
      completedCount: completed.length,
      slaRate,
      avgDaysText,
      avgSatisfaction,
      reviewCount: reviewed.length,
    };
  }, [reports]);

  const kecamatanChartData = useMemo(() => {
    const counts: Record<string, { total: number; overdue: number }> = {};
    const now = Date.now();
    for (const r of reports) {
      const key = r.kecamatan || 'Jakarta Pusat';
      if (!counts[key]) counts[key] = { total: 0, overdue: 0 };
      counts[key].total += 1;
      const deadlineMs = r.slaDeadlineAt?.toMillis?.() ?? 0;
      const doneMs = r.completedAt?.toMillis?.() ?? now;
      const isOverdue =
        deadlineMs > 0 && (r.status === 'selesai' ? doneMs > deadlineMs : now > deadlineMs);
      if (isOverdue) counts[key].overdue += 1;
    }
    return Object.entries(counts)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [reports]);

  const handleForwardReport = async (report: ReportRecord) => {
    const agencyCode =
      selectedAgencyByReport[report.id] ?? report.recommendedAgency;
    const agencyInfo = getAgencyInfo(agencyCode);
    if (!agencyInfo) return;

    const slaHours = slaHoursByReport[report.id] ?? report.slaHours ?? 72;
    const createdMs = report.createdAt?.toMillis?.() ?? Date.now();
    const deadlineMs = createdMs + slaHours * 3600 * 1000;
    const note = (noteByReport[report.id] ?? '').trim().slice(0, 500);

    setActionError(null);
    setForwardingId(report.id);
    const path = `reports/${report.id}`;
    try {
      await updateDoc(doc(db, 'reports', report.id), {
        status: 'diteruskan',
        assignedAgency: agencyCode,
        assignedAgencyName: agencyInfo.fullName,
        mayorUid: profile.uid,
        mayorNote: note,
        slaHours,
        slaDeadlineAt: Timestamp.fromMillis(deadlineMs),
        forwardedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setActionToast(
        `Laporan ${report.ticketNumber} diteruskan ke ${agencyInfo.shortName}.`
      );
      window.setTimeout(() => setActionToast(null), 4000);
    } catch (err) {
      setActionError(getFriendlyFirestoreErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setForwardingId(null);
    }
  };

  const handleAddRoleAssignment = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanName = newDisplayName.trim() || cleanEmail.split('@')[0];
    if (!cleanEmail.includes('@')) return;

    const assignmentId = emailToAssignmentId(cleanEmail);
    const targetAgency: AgencyCode = newRole === 'petugas' ? newAgency : 'none';
    setActionError(null);
    setSavingRole(true);

    try {
      await setDoc(doc(db, 'roleAssignments', assignmentId), {
        email: cleanEmail,
        displayName: cleanName.slice(0, 80),
        role: newRole,
        assignedAgency: targetAgency,
        assignedByUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewEmail('');
      setNewDisplayName('');
      setActionToast(`Otorisasi untuk ${cleanEmail} berhasil disimpan.`);
      window.setTimeout(() => setActionToast(null), 4000);
    } catch (err) {
      setActionError(getFriendlyFirestoreErrorMessage(err));
      handleFirestoreError(err, OperationType.WRITE, `roleAssignments/${assignmentId}`);
    } finally {
      setSavingRole(false);
    }
  };

  const handleUpdateUserRole = async (
    targetUser: UserProfile,
    role: UserProfile['role'],
    assignedAgency: AgencyCode
  ) => {
    setActionError(null);
    const safeAgency: AgencyCode =
      role === 'petugas'
        ? assignedAgency === 'none'
          ? 'dishub'
          : assignedAgency
        : 'none';
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role,
        assignedAgency: safeAgency,
        updatedAt: serverTimestamp(),
      });
      setActionToast(`Peran ${targetUser.displayName} diperbarui.`);
      window.setTimeout(() => setActionToast(null), 3500);
    } catch (err) {
      setActionError(getFriendlyFirestoreErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
    }
  };

  const handleDeleteAssignment = async (assignmentId: string) => {
    setActionError(null);
    try {
      await deleteDoc(doc(db, 'roleAssignments', assignmentId));
    } catch (err) {
      setActionError(getFriendlyFirestoreErrorMessage(err));
      handleFirestoreError(err, OperationType.DELETE, `roleAssignments/${assignmentId}`);
    }
  };

  const maxKecTotal = Math.max(1, ...kecamatanChartData.map((d) => d.total));

  return (
    <div className="min-h-dvh bg-[var(--bg-app)]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-base font-bold text-[var(--text-primary)]">
                JAKI Tuntas — Portal Wali Kota
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Pusat Disposisi Instansi & Pemantauan Kinerja · {profile.displayName}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSwitchPortal}
              className="min-h-[40px] rounded-xl border border-[var(--border-hairline)] px-3.5 text-sm font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
            >
              Ganti Sisi
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Keluar akun"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] px-3 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Menu portal Wali Kota"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'disposisi'}
            onClick={() => setActiveTab('disposisi')}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
              activeTab === 'disposisi'
                ? 'bg-[var(--accent-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Inbox className="h-4 w-4" aria-hidden="true" />
            <span>Disposisi Laporan</span>
            {incomingCount > 0 && (
              <span
                className={`font-mono-num rounded-md px-1.5 py-0.5 text-xs font-bold ${
                  activeTab === 'disposisi'
                    ? 'bg-white/20 text-white'
                    : 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]'
                }`}
              >
                {incomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'dasbor'}
            onClick={() => setActiveTab('dasbor')}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
              activeTab === 'dasbor'
                ? 'bg-[var(--accent-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
            <span>Dasbor & Peta Sebaran</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'peran'}
            onClick={() => setActiveTab('peran')}
            className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors ${
              activeTab === 'peran'
                ? 'bg-[var(--accent-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Manajemen Peran</span>
          </button>
        </div>

        {actionToast && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-[var(--status-success)] bg-[var(--status-success-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-success)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionToast}</span>
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] px-4 py-3 text-sm font-semibold text-[var(--status-danger)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        )}

        {/* TAB 1: DISPOSISI LAPORAN MASUK */}
        {activeTab === 'disposisi' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  Kotak Masuk & Disposisi Instansi
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  Laporan dari warga masuk ke Wali Kota terlebih dahulu untuk diteruskan ke instansi berwenang sesuai jenis masalah.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'masuk', label: `Masuk (${incomingCount})` },
                    { id: 'diteruskan', label: 'Diproses Instansi' },
                    { id: 'selesai', label: 'Selesai' },
                    { id: 'semua', label: 'Semua' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`min-h-[38px] rounded-xl border px-3 text-sm font-semibold transition-colors ${
                      statusFilter === f.id
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingReports ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-64 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]"
                  />
                ))}
              </div>
            ) : visibleReports.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-8 text-center space-y-2">
                <p className="text-base font-bold text-[var(--text-primary)]">
                  Tidak ada laporan pada filter ini
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                  Laporan baru yang dikirim oleh Pelapor akan langsung muncul di tab Masuk untuk didisposisikan.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {visibleReports.map((report) => {
                  const chosenAgency =
                    selectedAgencyByReport[report.id] ?? report.recommendedAgency;
                  const recommendedInfo = getAgencyInfo(report.recommendedAgency);
                  const currentSla = slaHoursByReport[report.id] ?? report.slaHours ?? 72;
                  const canForward =
                    report.status === 'masuk' || report.status === 'diteruskan';

                  return (
                    <article
                      key={report.id}
                      className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-num text-sm font-bold text-[var(--text-secondary)]">
                            {report.ticketNumber}
                          </span>
                          <span
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                              report.status === 'masuk'
                                ? 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]'
                                : report.status === 'selesai'
                                  ? 'bg-[var(--status-success-soft)] text-[var(--status-success)]'
                                  : 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                            }`}
                          >
                            {report.status === 'masuk'
                              ? 'Perlu Disposisi'
                              : report.status === 'diteruskan'
                                ? `Diteruskan · ${report.assignedAgencyName}`
                                : report.status === 'dikerjakan'
                                  ? `Dikerjakan · ${report.assignedAgencyName}`
                                  : `Selesai · ${report.assignedAgencyName}`}
                          </span>
                        </div>

                        <div className="flex gap-3">
                          <img
                            src={report.citizenPhotoDataUrl}
                            alt={`Foto ${report.category}`}
                            className="h-24 w-28 shrink-0 rounded-xl object-cover border border-[var(--border-hairline)]"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <h2 className="text-base font-bold leading-snug text-[var(--text-primary)]">
                              {report.category}
                            </h2>
                            <div className="text-xs text-[var(--text-secondary)]">
                              Pelapor: {report.reporterName} · {report.citizenPhotoCapturedAt}
                            </div>
                            <div className="text-sm font-medium text-[var(--text-primary)]">
                              {report.address}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)]">
                              Kel. {report.kelurahan}, Kec. {report.kecamatan}
                            </div>
                          </div>
                        </div>

                        {report.description && (
                          <p className="rounded-xl bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)]">
                            {report.description}
                          </p>
                        )}
                      </div>

                      {canForward ? (
                        <div className="space-y-3 border-t border-[var(--border-hairline)] pt-3">
                          <div className="text-xs font-medium text-[var(--text-secondary)]">
                            Rekomendasi otomatis sesuai jenis masalah:{' '}
                            <strong className="text-[var(--accent-primary)]">
                              {recommendedInfo?.fullName}
                            </strong>
                          </div>

                          <div className="grid gap-2.5 sm:grid-cols-3">
                            <div className="sm:col-span-2">
                              <label
                                htmlFor={`agency-${report.id}`}
                                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
                              >
                                Instansi Tujuan
                              </label>
                              <select
                                id={`agency-${report.id}`}
                                value={chosenAgency}
                                onChange={(e) =>
                                  setSelectedAgencyByReport((prev) => ({
                                    ...prev,
                                    [report.id]: e.target.value as ActiveAgencyCode,
                                  }))
                                }
                                className="min-h-[42px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm font-medium text-[var(--text-primary)]"
                              >
                                {AGENCIES.map((ag) => (
                                  <option key={ag.code} value={ag.code}>
                                    {ag.fullName}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor={`sla-${report.id}`}
                                className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
                              >
                                Batas SLA
                              </label>
                              <select
                                id={`sla-${report.id}`}
                                value={currentSla}
                                onChange={(e) =>
                                  setSlaHoursByReport((prev) => ({
                                    ...prev,
                                    [report.id]: Number(e.target.value),
                                  }))
                                }
                                className="min-h-[42px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm font-medium text-[var(--text-primary)]"
                              >
                                <option value={24}>1 hari (24 jam)</option>
                                <option value={48}>2 hari (48 jam)</option>
                                <option value={72}>3 hari (72 jam)</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor={`note-${report.id}`}
                              className="mb-1 block text-xs font-semibold text-[var(--text-primary)]"
                            >
                              Instruksi Wali Kota (Opsional)
                            </label>
                            <input
                              id={`note-${report.id}`}
                              type="text"
                              maxLength={500}
                              value={noteByReport[report.id] ?? report.mayorNote}
                              onChange={(e) =>
                                setNoteByReport((prev) => ({
                                  ...prev,
                                  [report.id]: e.target.value,
                                }))
                              }
                              placeholder="Contoh: Prioritaskan perbaikan lampu simpang sebelum malam..."
                              className="min-h-[42px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)]"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleForwardReport(report)}
                            disabled={forwardingId === report.id}
                            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                          >
                            <Send className="h-4 w-4" aria-hidden="true" />
                            <span>
                              {forwardingId === report.id
                                ? 'Meneruskan laporan...'
                                : report.status === 'masuk'
                                  ? 'Teruskan ke Instansi Terkait'
                                  : 'Perbarui Disposisi Instansi'}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]">
                          {report.status === 'selesai'
                            ? `Diselesaikan oleh ${report.officerName} · Selisih verifikasi ${report.officerVerificationDistanceMeters} m`
                            : `Sedang ditangani oleh ${report.officerName || report.assignedAgencyName}`}
                          {report.hasReview && (
                            <span className="ml-2 inline-flex items-center gap-1 font-bold text-[var(--status-success)]">
                              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              Ulasan warga: {report.reviewRating}/5
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: DASBOR & PETA SEBARAN */}
        {activeTab === 'dasbor' && (
          <section className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                <div className="font-mono-num text-2xl font-bold text-[var(--accent-primary)]">
                  {kpiMetrics.slaRate}%
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  Selesai Sesuai SLA
                </div>
                <div className="text-xs text-[var(--text-secondary)]">Target kota 80%</div>
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {kpiMetrics.avgDaysText}
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  Rata-rata Penyelesaian
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {kpiMetrics.completedCount} laporan tuntas
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                <div className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {kpiMetrics.total}
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  Total Laporan Masuk
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {incomingCount} menunggu disposisi
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
                <div className="font-mono-num text-2xl font-bold text-[var(--status-success)]">
                  {kpiMetrics.avgSatisfaction} / 5
                </div>
                <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  Kepuasan Warga
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Dari {kpiMetrics.reviewCount} ulasan nyata
                </div>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <MayorReportsMap reports={reports} />

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    Sebaran Laporan per Kecamatan
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Total laporan tercatat dan indikator keterlambatan SLA
                  </p>
                </div>

                {kecamatanChartData.length === 0 ? (
                  <p className="py-10 text-center text-sm text-[var(--text-secondary)]">
                    Belum ada data laporan untuk ditampilkan pada grafik.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {kecamatanChartData.map((row) => {
                      const pct = Math.round((row.total / maxKecTotal) * 100);
                      return (
                        <li key={row.name} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-[var(--text-primary)]">
                              {row.name}
                            </span>
                            <span className="font-mono-num text-xs font-semibold text-[var(--text-secondary)]">
                              {row.total} laporan
                              {row.overdue > 0 && (
                                <span className="ml-1.5 text-[var(--status-danger)]">
                                  ({row.overdue} terlambat)
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="h-4 w-full overflow-hidden rounded-md bg-[var(--bg-subtle)]">
                            <div
                              className="h-full rounded-md transition-all"
                              style={{
                                width: `${pct}%`,
                                backgroundColor:
                                  row.overdue > 0
                                    ? 'var(--status-danger)'
                                    : 'var(--accent-primary)',
                              }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: MANAJEMEN PERAN */}
        {activeTab === 'peran' && (
          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Daftarkan Akun Petugas / Wali Kota
                </h2>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Masukkan email Google rekan tim atau petugas dinas agar mereka langsung mendapat peran saat masuk ke JAKI Tuntas.
              </p>

              <form onSubmit={handleAddRoleAssignment} className="space-y-3">
                <div>
                  <label
                    htmlFor="assign-email"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Email Google
                  </label>
                  <input
                    id="assign-email"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="petugas.dishub@gmail.com"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="assign-name"
                    className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Nama Petugas / Pejabat
                  </label>
                  <input
                    id="assign-name"
                    type="text"
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="Contoh: Petugas Lapangan Dishub"
                    className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="assign-role"
                      className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                    >
                      Peran Sistem
                    </label>
                    <select
                      id="assign-role"
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as 'petugas' | 'walikota')}
                      className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm font-medium text-[var(--text-primary)]"
                    >
                      <option value="petugas">Petugas Instansi</option>
                      <option value="walikota">Wali Kota</option>
                    </select>
                  </div>

                  {newRole === 'petugas' && (
                    <div>
                      <label
                        htmlFor="assign-agency"
                        className="mb-1 block text-sm font-semibold text-[var(--text-primary)]"
                      >
                        Instansi Tugas
                      </label>
                      <select
                        id="assign-agency"
                        value={newAgency}
                        onChange={(e) => setNewAgency(e.target.value as ActiveAgencyCode)}
                        className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 text-sm font-medium text-[var(--text-primary)]"
                      >
                        {AGENCIES.map((ag) => (
                          <option key={ag.code} value={ag.code}>
                            {ag.fullName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={savingRole}
                  className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                >
                  {savingRole ? 'Menyimpan...' : 'Simpan Otorisasi Email'}
                </button>
              </form>

              {assignments.length > 0 && (
                <div className="space-y-2 border-t border-[var(--border-hairline)] pt-4">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    Daftar Email Terotorisasi ({assignments.length})
                  </h3>
                  <ul className="space-y-2">
                    {assignments.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[var(--text-primary)]">
                            {item.email}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {item.role === 'walikota'
                              ? 'Wali Kota'
                              : `Petugas · ${getAgencyInfo(item.assignedAgency)?.shortName ?? item.assignedAgency}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAssignment(item.id)}
                          aria-label={`Hapus otorisasi ${item.email}`}
                          className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--status-danger)] hover:bg-[var(--status-danger-soft)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 space-y-4">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Akun Terdaftar di Aplikasi ({registeredUsers.length})
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Ubah langsung peran atau instansi tugas untuk pengguna yang sudah pernah masuk.
              </p>

              <ul className="space-y-2.5">
                {registeredUsers.map((u) => (
                  <li
                    key={u.uid}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {u.displayName}
                      </span>
                      <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                        {u.uid.slice(0, 8)}...
                      </span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <select
                        aria-label={`Peran untuk ${u.displayName}`}
                        value={u.role}
                        onChange={(e) =>
                          handleUpdateUserRole(
                            u,
                            e.target.value as UserProfile['role'],
                            u.assignedAgency
                          )
                        }
                        className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-sm text-[var(--text-primary)]"
                      >
                        <option value="pelapor">Pelapor</option>
                        <option value="petugas">Petugas Instansi</option>
                        <option value="walikota">Wali Kota</option>
                      </select>

                      {u.role === 'petugas' && (
                        <select
                          aria-label={`Instansi untuk ${u.displayName}`}
                          value={u.assignedAgency}
                          onChange={(e) =>
                            handleUpdateUserRole(
                              u,
                              'petugas',
                              e.target.value as AgencyCode
                            )
                          }
                          className="min-h-[38px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 text-sm text-[var(--text-primary)]"
                        >
                          {AGENCIES.map((ag) => (
                            <option key={ag.code} value={ag.code}>
                              {ag.shortName}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
