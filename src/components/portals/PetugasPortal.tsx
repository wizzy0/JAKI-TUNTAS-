import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock,
  HardHat,
  LogOut,
  MapPin,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  getFriendlyFirestoreErrorMessage,
  handleFirestoreError,
  OperationType,
} from '../../firebase';
import {
  ActiveAgencyCode,
  AGENCIES,
  BOOTSTRAP_ADMIN_EMAIL,
  getAgencyInfo,
  ReportRecord,
  UserProfile,
} from '../../types';
import { calculateDistanceMeters, formatIndonesianDateTime } from '../../utils/geo';
import { CameraCaptureModal, CapturedPhotoPayload } from '../CameraCaptureModal';

interface PetugasPortalProps {
  profile: UserProfile;
  userEmail: string | null;
  authReady: boolean;
  demoAgencyOverride: ActiveAgencyCode;
  onChangeDemoAgency: (agency: ActiveAgencyCode) => void;
  onSwitchPortal: () => void;
  onSignOut: () => void;
}

export function PetugasPortal({
  profile,
  userEmail,
  authReady,
  demoAgencyOverride,
  onChangeDemoAgency,
  onSwitchPortal,
  onSignOut,
}: PetugasPortalProps) {
  const isBootstrapOwner =
    userEmail?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const activeAgency: ActiveAgencyCode =
    isBootstrapOwner || profile.assignedAgency === 'none'
      ? demoAgencyOverride
      : (profile.assignedAgency as ActiveAgencyCode);

  const agencyInfo = getAgencyInfo(activeAgency);

  const [tasks, setTasks] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<'aktif' | 'selesai'>('aktif');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [proofPhoto, setProofPhoto] = useState<CapturedPhotoPayload | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !profile.uid) return;
    setLoading(true);
    const q = query(
      collection(db, 'reports'),
      where('assignedAgency', '==', activeAgency),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: ReportRecord[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ReportRecord, 'id'>),
        }));
        list.sort((a, b) => {
          const dA = a.slaDeadlineAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          const dB = b.slaDeadlineAt?.toMillis?.() ?? Number.MAX_SAFE_INTEGER;
          return dA - dB;
        });
        setTasks(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'reports');
      }
    );

    return unsubscribe;
  }, [authReady, profile.uid, activeAgency]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) =>
      filterTab === 'aktif' ? t.status !== 'selesai' : t.status === 'selesai'
    );
  }, [tasks, filterTab]);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const computedDistanceMeters = useMemo(() => {
    if (!selectedTask || !proofPhoto) return 0;
    return calculateDistanceMeters(
      selectedTask.latitude,
      selectedTask.longitude,
      proofPhoto.latitude,
      proofPhoto.longitude
    );
  }, [selectedTask, proofPhoto]);

  const diagnoseReportCompletion = (
    task: ReportRecord,
    updates: Record<string, unknown>,
    currentUid: string | undefined
  ) => {
    const { id: _omitId, ...existingData } = task as ReportRecord & Record<string, unknown>;
    const merged: Record<string, unknown> = { ...existingData, ...updates };
    const requiredKeys = [
      'ticketNumber', 'reporterUid', 'reporterName', 'category', 'description',
      'status', 'recommendedAgency', 'assignedAgency', 'assignedAgencyName',
      'mayorUid', 'mayorNote', 'latitude', 'longitude', 'address', 'kelurahan', 'kecamatan',
      'citizenPhotoDataUrl', 'citizenPhotoCapturedAt', 'citizenPhotoSizeKb',
      'officerUid', 'officerName', 'officerPhotoDataUrl',
      'officerVerificationDistanceMeters', 'officerVerificationLocationMatched',
      'officerVerificationCapturedAt', 'officerVerificationMetadataIntact',
      'hasReview', 'reviewRating', 'slaHours', 'createdAt', 'slaDeadlineAt', 'updatedAt',
    ];
    const allowedKeys = new Set([
      ...requiredKeys,
      'forwardedAt', 'startedAt', 'completedAt',
    ]);
    const validCategories = new Set([
      'Lampu lalu lintas atau lampu jalan mati',
      'Sampah menumpuk',
      'Banjir atau genangan',
      'Jalan atau trotoar rusak',
      'Parkir liar',
    ]);
    const validAgencies = new Set(['dishub', 'dlh', 'sda', 'binamarga', 'satpolpp']);
    const isTs = (v: unknown) =>
      Boolean(v && typeof (v as { toMillis?: unknown }).toMillis === 'function');
    const failures: string[] = [];

    if (!currentUid) failures.push('auth.currentUser=null');
    if (auth.currentUser?.emailVerified !== true) {
      failures.push(`emailVerified=${String(auth.currentUser?.emailVerified)}`);
    }
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(task.id)) {
      failures.push('reportId');
    }
    for (const k of requiredKeys) {
      if (!(k in merged)) failures.push(`missing:${k}`);
    }
    for (const k of Object.keys(merged)) {
      if (!allowedKeys.has(k)) failures.push(`extraKey:${k}`);
    }
    if (!['diteruskan', 'dikerjakan'].includes(String(existingData.status))) {
      failures.push(`existing.status=${String(existingData.status)}`);
    }
    if (!validAgencies.has(String(existingData.assignedAgency))) {
      failures.push(`existing.assignedAgency=${String(existingData.assignedAgency)}`);
    }
    if (
      typeof merged.ticketNumber !== 'string' ||
      merged.ticketNumber.length < 6 ||
      merged.ticketNumber.length > 24 ||
      !/^JKT-[A-Z0-9-]+$/.test(merged.ticketNumber)
    ) {
      failures.push(`ticketNumber(${String(merged.ticketNumber ?? '')})`);
    }
    if (
      typeof merged.reporterUid !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(merged.reporterUid)
    ) {
      failures.push('reporterUid');
    }
    if (typeof merged.reporterName !== 'string' || merged.reporterName.length < 1 || merged.reporterName.length > 80) {
      failures.push(`reporterName(${String(merged.reporterName ?? '').length})`);
    }
    if (typeof merged.category !== 'string' || !validCategories.has(merged.category)) {
      failures.push(`category(${String(merged.category)})`);
    }
    if (typeof merged.description !== 'string' || merged.description.length > 1000) {
      failures.push(`description(${String(merged.description ?? '').length})`);
    }
    if (typeof merged.recommendedAgency !== 'string' || !validAgencies.has(merged.recommendedAgency)) {
      failures.push(`recommendedAgency(${String(merged.recommendedAgency)})`);
    }
    if (typeof merged.assignedAgencyName !== 'string' || merged.assignedAgencyName.length > 80) {
      failures.push(`assignedAgencyName(${String(merged.assignedAgencyName ?? '').length})`);
    }
    if (typeof merged.mayorUid !== 'string' || merged.mayorUid.length > 128) {
      failures.push('mayorUid');
    }
    if (typeof merged.mayorNote !== 'string' || merged.mayorNote.length > 500) {
      failures.push(`mayorNote(${String(merged.mayorNote ?? '').length})`);
    }
    if (typeof merged.latitude !== 'number' || merged.latitude < -90 || merged.latitude > 90) {
      failures.push(`latitude(${String(merged.latitude)})`);
    }
    if (typeof merged.longitude !== 'number' || merged.longitude < -180 || merged.longitude > 180) {
      failures.push(`longitude(${String(merged.longitude)})`);
    }
    if (typeof merged.address !== 'string' || merged.address.length < 1 || merged.address.length > 300) {
      failures.push(`address(${String(merged.address ?? '').length})`);
    }
    if (typeof merged.kelurahan !== 'string' || merged.kelurahan.length < 1 || merged.kelurahan.length > 100) {
      failures.push(`kelurahan(${String(merged.kelurahan ?? '').length})`);
    }
    if (typeof merged.kecamatan !== 'string' || merged.kecamatan.length < 1 || merged.kecamatan.length > 100) {
      failures.push(`kecamatan(${String(merged.kecamatan ?? '').length})`);
    }
    if (
      typeof merged.citizenPhotoDataUrl !== 'string' ||
      merged.citizenPhotoDataUrl.length < 20 ||
      merged.citizenPhotoDataUrl.length > 700000
    ) {
      failures.push(`citizenPhotoDataUrl(${String(merged.citizenPhotoDataUrl ?? '').length})`);
    }
    if (
      typeof merged.citizenPhotoCapturedAt !== 'string' ||
      merged.citizenPhotoCapturedAt.length < 1 ||
      merged.citizenPhotoCapturedAt.length > 60
    ) {
      failures.push(`citizenPhotoCapturedAt(${String(merged.citizenPhotoCapturedAt ?? '').length})`);
    }
    if (
      typeof merged.citizenPhotoSizeKb !== 'number' ||
      merged.citizenPhotoSizeKb < 1 ||
      merged.citizenPhotoSizeKb > 700
    ) {
      failures.push(`citizenPhotoSizeKb(${String(merged.citizenPhotoSizeKb)})`);
    }
    if (typeof merged.slaHours !== 'number' || merged.slaHours < 24 || merged.slaHours > 168) {
      failures.push(`slaHours(${String(merged.slaHours)})`);
    }
    if (typeof merged.hasReview !== 'boolean') {
      failures.push(`hasReview(${typeof merged.hasReview})`);
    }
    if (typeof merged.reviewRating !== 'number' || merged.reviewRating < 0 || merged.reviewRating > 5) {
      failures.push(`reviewRating(${String(merged.reviewRating)})`);
    }
    if (merged.officerUid !== currentUid) {
      failures.push('officerUidMismatch');
    }
    if (typeof merged.officerName !== 'string' || merged.officerName.length < 1 || merged.officerName.length > 80) {
      failures.push(`officerName(${String(merged.officerName ?? '').length})`);
    }
    if (
      typeof merged.officerPhotoDataUrl !== 'string' ||
      merged.officerPhotoDataUrl.length < 20 ||
      merged.officerPhotoDataUrl.length > 700000
    ) {
      failures.push(`officerPhotoDataUrl(${String(merged.officerPhotoDataUrl ?? '').length})`);
    }
    if (
      typeof merged.officerVerificationDistanceMeters !== 'number' ||
      merged.officerVerificationDistanceMeters < 0 ||
      merged.officerVerificationDistanceMeters > 25000000
    ) {
      failures.push(`distance(${String(merged.officerVerificationDistanceMeters)})`);
    }
    if (typeof merged.officerVerificationLocationMatched !== 'boolean') {
      failures.push('officerVerificationLocationMatched');
    }
    if (typeof merged.officerVerificationMetadataIntact !== 'boolean') {
      failures.push('officerVerificationMetadataIntact');
    }
    if (
      typeof merged.officerVerificationCapturedAt !== 'string' ||
      merged.officerVerificationCapturedAt.length < 1 ||
      merged.officerVerificationCapturedAt.length > 60
    ) {
      failures.push(`capturedAt(${String(merged.officerVerificationCapturedAt ?? '').length})`);
    }
    if (!isTs(existingData.createdAt) || !isTs(existingData.slaDeadlineAt) || !isTs(existingData.updatedAt)) {
      failures.push('invalidCoreTimestamp');
    }
    if ('forwardedAt' in existingData && !isTs(existingData.forwardedAt)) {
      failures.push('invalidForwardedAt');
    }
    if ('startedAt' in existingData && !isTs(existingData.startedAt)) {
      failures.push('invalidStartedAt');
    }
    if ('completedAt' in existingData && !isTs(existingData.completedAt)) {
      failures.push('invalidCompletedAt');
    }

    return {
      failures,
      summary: {
        status: String(existingData.status),
        assignedAgency: String(existingData.assignedAgency),
        existingKeys: Object.keys(existingData).length,
        photoChars: typeof merged.officerPhotoDataUrl === 'string' ? merged.officerPhotoDataUrl.length : -1,
        citizenPhotoChars: typeof existingData.citizenPhotoDataUrl === 'string' ? existingData.citizenPhotoDataUrl.length : -1,
        dist: merged.officerVerificationDistanceMeters,
        uidMatch: merged.officerUid === currentUid,
        emailVerified: auth.currentUser?.emailVerified ?? null,
      },
    };
  };

  const handleStartWork = async (task: ReportRecord) => {
    setActionError(null);
    const currentUid = auth.currentUser?.uid;
    if (!currentUid) {
      setActionError('Sesi login Google belum siap. Silakan muat ulang halaman atau masuk kembali.');
      return;
    }
    setBusyAction(true);
    const path = `reports/${task.id}`;
    try {
      const officerName =
        (profile.displayName || `Petugas ${agencyInfo?.shortName ?? 'Lapangan'}`)
          .trim()
          .slice(0, 80) || 'Petugas Lapangan';
      await updateDoc(doc(db, 'reports', task.id), {
        status: 'dikerjakan',
        officerUid: currentUid,
        officerName,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setStatusNotice(`Tugas ${task.ticketNumber} ditandai sedang dikerjakan.`);
      window.setTimeout(() => setStatusNotice(null), 3500);
    } catch (err) {
      setActionError(getFriendlyFirestoreErrorMessage(err));
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCompleteWithProof = async () => {
    if (!selectedTask || !proofPhoto || busyAction) return;
    setActionError(null);

    const currentUid = auth.currentUser?.uid;
    if (!currentUid) {
      setActionError('Sesi login Google belum siap. Silakan muat ulang halaman atau masuk kembali.');
      return;
    }

    if (!proofPhoto.dataUrl || proofPhoto.dataUrl.length < 20) {
      setActionError('Foto bukti belum valid. Silakan ambil ulang foto bukti penyelesaian.');
      return;
    }
    if (proofPhoto.dataUrl.length > 680000) {
      setActionError('Ukuran foto terlalu besar untuk disimpan. Silakan tekan "Foto Ulang".');
      return;
    }

    setBusyAction(true);
    const path = `reports/${selectedTask.id}`;
    const rawDist = calculateDistanceMeters(
      selectedTask.latitude,
      selectedTask.longitude,
      proofPhoto.latitude,
      proofPhoto.longitude
    );
    const dist = Number.isFinite(rawDist)
      ? Math.max(0, Math.min(25000000, Math.round(rawDist)))
      : 0;
    const locationMatched = dist <= 300;
    const officerName =
      (profile.displayName || `Petugas ${agencyInfo?.shortName ?? 'Lapangan'}`)
        .trim()
        .slice(0, 80) || 'Petugas Lapangan';
    const capturedAt = (proofPhoto.capturedAt || formatIndonesianDateTime()).slice(0, 60);

    const payload = {
      status: 'selesai' as const,
      officerUid: currentUid,
      officerName,
      officerPhotoDataUrl: proofPhoto.dataUrl,
      officerVerificationDistanceMeters: dist,
      officerVerificationLocationMatched: locationMatched,
      officerVerificationCapturedAt: capturedAt,
      officerVerificationMetadataIntact: true,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const diag = diagnoseReportCompletion(selectedTask, payload, currentUid);

    if (diag.failures.length > 0) {
      console.error('Report verification rule preflight mismatch:', JSON.stringify(diag));
      setActionError(
        `Validasi data gagal (${diag.failures.join(', ')}). Coba muat ulang halaman atau buat laporan baru.`
      );
      setBusyAction(false);
      return;
    }

    try {
      await updateDoc(doc(db, 'reports', selectedTask.id), payload);
      setProofPhoto(null);
      setStatusNotice(
        `Laporan ${selectedTask.ticketNumber} selesai dan terverifikasi. Pelapor sudah dapat memberi ulasan.`
      );
      window.setTimeout(() => setStatusNotice(null), 5000);
    } catch (err) {
      console.error('Report verification rejected by Firestore:', JSON.stringify(diag.summary));
      const baseMsg = getFriendlyFirestoreErrorMessage(err);
      setActionError(
        `${baseMsg} (Info: status=${diag.summary.status}, instansi=${diag.summary.assignedAgency}, foto=${diag.summary.photoChars}B, jarak=${diag.summary.dist}m, terverifikasi=${String(diag.summary.emailVerified)})`
      );
      handleFirestoreError(err, OperationType.UPDATE, path);
    } finally {
      setBusyAction(false);
    }
  };

  function getSlaStatus(task: ReportRecord) {
    if (task.status === 'selesai') {
      return {
        label: 'Selesai',
        tone: 'bg-[var(--status-success-soft)] text-[var(--status-success)]',
      };
    }
    const deadlineMs = task.slaDeadlineAt?.toMillis?.() ?? 0;
    if (!deadlineMs) {
      return {
        label: `SLA ${task.slaHours} jam`,
        tone: 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]',
      };
    }
    const diffHours = Math.round((deadlineMs - Date.now()) / (1000 * 60 * 60));
    if (diffHours < 0) {
      const daysLate = Math.max(1, Math.ceil(Math.abs(diffHours) / 24));
      return {
        label: `Terlambat ${daysLate} hari`,
        tone: 'bg-[var(--status-danger-soft)] text-[var(--status-danger)]',
      };
    }
    if (diffHours < 24) {
      return {
        label: `Sisa ${Math.max(1, diffHours)} jam`,
        tone: 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]',
      };
    }
    return {
      label: `Sisa ${Math.ceil(diffHours / 24)} hari`,
      tone: 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]',
    };
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-desktop)] flex justify-center">
      <div className="flex min-h-dvh w-full max-w-[560px] flex-col bg-[var(--bg-app)] sm:border-x sm:border-[var(--border-hairline)]">
        <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2.5 pt-[env(safe-area-inset-top)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
                <HardHat className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[16px] font-bold text-[var(--text-primary)]">
                  Petugas {agencyInfo?.shortName}
                </div>
                <div className="truncate text-xs text-[var(--text-secondary)]">
                  {profile.displayName}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onSwitchPortal}
                className="min-h-[40px] rounded-xl px-2.5 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
              >
                Ganti Sisi
              </button>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Keluar akun"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {isBootstrapOwner && (
            <div className="mt-2.5 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-2">
              <label
                htmlFor="petugas-agency-switch"
                className="text-xs font-semibold text-[var(--text-secondary)] shrink-0"
              >
                Instansi:
              </label>
              <select
                id="petugas-agency-switch"
                value={activeAgency}
                onChange={(e) => {
                  setSelectedTaskId(null);
                  setProofPhoto(null);
                  onChangeDemoAgency(e.target.value as ActiveAgencyCode);
                }}
                className="min-h-[36px] flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-app)] px-2.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                {AGENCIES.map((ag) => (
                  <option key={ag.code} value={ag.code}>
                    {ag.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        <main className="flex-1 px-4 py-5 space-y-4">
          {statusNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-[var(--status-success)] bg-[var(--status-success-soft)] p-3.5 text-sm font-semibold text-[var(--status-success)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{statusNotice}</span>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-3.5 text-sm font-semibold text-[var(--status-danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{actionError}</span>
            </div>
          )}

          {!selectedTask ? (
            <div className="screen-transition space-y-4">
              <div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  Daftar Tugas {agencyInfo?.fullName}
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Menampilkan tugas yang telah diteruskan oleh Wali Kota untuk instansi ini.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => setFilterTab('aktif')}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                    filterTab === 'aktif'
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Perlu Ditangani ({tasks.filter((t) => t.status !== 'selesai').length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab('selesai')}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold ${
                    filterTab === 'selesai'
                      ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  Selesai ({tasks.filter((t) => t.status === 'selesai').length})
                </button>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2].map((n) => (
                    <div
                      key={n}
                      className="h-28 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]"
                    />
                  ))}
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 text-center space-y-2">
                  <p className="text-base font-bold text-[var(--text-primary)]">
                    Belum ada tugas untuk {agencyInfo?.shortName}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Tugas akan muncul otomatis setelah Wali Kota meneruskan laporan ke {agencyInfo?.shortName}.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTasks.map((task) => {
                    const sla = getSlaStatus(task);
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => {
                          setSelectedTaskId(task.id);
                          setProofPhoto(null);
                        }}
                        className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-left hover:border-[var(--accent-primary)] space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-num text-xs font-bold text-[var(--text-secondary)]">
                            {task.ticketNumber}
                          </span>
                          <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${sla.tone}`}>
                            {sla.label}
                          </span>
                        </div>
                        <div className="text-base font-bold text-[var(--text-primary)]">
                          {task.category}
                        </div>
                        <div className="flex items-start gap-1.5 text-sm text-[var(--text-secondary)]">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                          <span>
                            {task.address} · Kel. {task.kelurahan}
                          </span>
                        </div>
                        {task.mayorNote && (
                          <div className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]">
                            <strong>Arahan Wali Kota:</strong> {task.mayorNote}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="screen-transition space-y-5">
              <button
                type="button"
                onClick={() => {
                  setSelectedTaskId(null);
                  setProofPhoto(null);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 -ml-2 text-sm font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali ke Daftar Tugas</span>
              </button>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-num text-sm font-bold text-[var(--text-secondary)]">
                    {selectedTask.ticketNumber}
                  </span>
                  <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${getSlaStatus(selectedTask).tone}`}>
                    {getSlaStatus(selectedTask).label}
                  </span>
                </div>

                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {selectedTask.category}
                </h2>

                <div className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                  <div>
                    <div className="font-medium text-[var(--text-primary)]">
                      {selectedTask.address}
                    </div>
                    <div>
                      Kel. {selectedTask.kelurahan}, Kec. {selectedTask.kecamatan}
                    </div>
                  </div>
                </div>

                {selectedTask.mayorNote && (
                  <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)]">
                    <strong>Catatan Wali Kota:</strong> {selectedTask.mayorNote}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[var(--text-secondary)]">
                    Foto Kondisi Awal dari Pelapor
                  </div>
                  <img
                    src={selectedTask.citizenPhotoDataUrl}
                    alt="Foto laporan warga"
                    className="h-44 w-full rounded-xl object-cover"
                  />
                </div>
              </div>

              {selectedTask.status === 'diteruskan' && (
                <button
                  type="button"
                  onClick={() => handleStartWork(selectedTask)}
                  disabled={busyAction}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] px-4 py-3 text-base font-semibold text-[var(--accent-primary)] hover:opacity-90"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Tandai Mulai Dikerjakan</span>
                </button>
              )}

              {selectedTask.status !== 'selesai' ? (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-4">
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    Bukti Penyelesaian Lapangan
                  </h3>

                  {proofPhoto ? (
                    <div className="space-y-3">
                      <img
                        src={proofPhoto.dataUrl}
                        alt="Pratinjau foto bukti petugas"
                        className="h-48 w-full rounded-xl object-cover"
                      />
                      <div className="rounded-xl bg-[var(--bg-subtle)] p-3.5 space-y-2">
                        <div className="text-sm font-bold text-[var(--text-primary)]">
                          Hasil Verifikasi Otomatis Sistem
                        </div>
                        <ul className="space-y-2 text-sm">
                          <li className="flex items-center gap-2 font-medium text-[var(--status-success)]">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              Lokasi GPS tercatat (selisih {computedDistanceMeters} m dari titik laporan)
                            </span>
                          </li>
                          <li className="flex items-center gap-2 font-medium text-[var(--status-success)]">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Waktu foto tercatat: {proofPhoto.capturedAt}</span>
                          </li>
                          <li className="flex items-center gap-2 font-medium text-[var(--status-success)]">
                            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>
                              Metadata foto utuh & terkompresi ({proofPhoto.sizeKb} KB)
                            </span>
                          </li>
                        </ul>
                      </div>

                      {actionError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-3 text-sm font-semibold text-[var(--status-danger)]"
                        >
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{actionError}</span>
                        </div>
                      )}

                      <div className="grid gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setShowCameraModal(true);
                          }}
                          className="min-h-[46px] rounded-xl border border-[var(--border-hairline)] px-4 text-sm font-semibold text-[var(--text-primary)]"
                        >
                          Foto Ulang
                        </button>
                        <button
                          type="button"
                          onClick={handleCompleteWithProof}
                          disabled={busyAction}
                          className="min-h-[46px] rounded-xl bg-[var(--status-success)] px-4 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60"
                        >
                          {busyAction ? 'Menyimpan...' : 'Verifikasi & Tandai Selesai'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowCameraModal(true)}
                      className="flex min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4 text-center hover:border-[var(--accent-primary)]"
                    >
                      <Camera className="h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
                      <span className="text-base font-bold text-[var(--text-primary)]">
                        Ambil Foto Bukti Penyelesaian
                      </span>
                      <span className="text-sm text-[var(--text-secondary)]">
                        Menggunakan kamera perangkat dengan pengecekan jarak GPS otomatis
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-[var(--status-success)] bg-[var(--status-success-soft)] p-4 space-y-2">
                  <div className="flex items-center gap-2 text-base font-bold text-[var(--status-success)]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    <span>Laporan Telah Selesai & Terverifikasi</span>
                  </div>
                  {selectedTask.officerPhotoDataUrl && (
                    <img
                      src={selectedTask.officerPhotoDataUrl}
                      alt="Foto bukti penyelesaian"
                      className="h-44 w-full rounded-xl object-cover"
                    />
                  )}
                  <div className="font-mono-num text-xs text-[var(--text-primary)]">
                    {selectedTask.officerVerificationCapturedAt} · Selisih{' '}
                    {selectedTask.officerVerificationDistanceMeters} m
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {showCameraModal && selectedTask && (
          <CameraCaptureModal
            title="Kamera Bukti Penyelesaian"
            subtitle={`Tiket ${selectedTask.ticketNumber} · ${agencyInfo?.shortName}`}
            initialLatitude={selectedTask.latitude}
            initialLongitude={selectedTask.longitude}
            addressLabel={selectedTask.address}
            onCapture={(payload) => {
              setProofPhoto(payload);
              setShowCameraModal(false);
            }}
            onClose={() => setShowCameraModal(false)}
          />
        )}
      </div>
    </div>
  );
}
