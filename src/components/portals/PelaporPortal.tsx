import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
} from 'lucide-react';
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import {
  CATEGORY_RECOMMENDED_AGENCY,
  JAKARTA_PUSAT_CENTER,
  REPORT_CATEGORIES,
  ReportCategory,
  ReportRecord,
  UserProfile,
} from '../../types';
import { formatIndonesianDateTime, reverseGeocodeCoords } from '../../utils/geo';
import { CameraCaptureModal, CapturedPhotoPayload } from '../CameraCaptureModal';
import { ReportLocationPickerMap } from '../maps/ReportLocationPickerMap';
import { ReportDetailAndReview } from './ReportDetailAndReview';

interface PelaporPortalProps {
  profile: UserProfile;
  authReady: boolean;
  onSwitchPortal: () => void;
  onSignOut: () => void;
}

type PelaporView = 'home' | 'create-step1' | 'create-step2' | 'detail';
type HistoryFilter = 'semua' | 'diproses' | 'selesai';

function getStatusBadge(status: ReportRecord['status']) {
  switch (status) {
    case 'masuk':
      return {
        text: 'Menunggu Wali Kota',
        className: 'text-[var(--status-amber)]',
      };
    case 'diteruskan':
      return {
        text: 'Diteruskan ke Instansi',
        className: 'text-[var(--accent-primary)]',
      };
    case 'dikerjakan':
      return {
        text: 'Dikerjakan Petugas',
        className: 'text-[var(--status-amber)]',
      };
    case 'selesai':
      return {
        text: 'Selesai',
        className: 'text-[var(--status-success)]',
      };
  }
}

export function PelaporPortal({
  profile,
  authReady,
  onSwitchPortal,
  onSignOut,
}: PelaporPortalProps) {
  const [view, setView] = useState<PelaporView>('home');
  const [filter, setFilter] = useState<HistoryFilter>('semua');
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  // Create Report Form State
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: JAKARTA_PUSAT_CENTER.lat,
    lng: JAKARTA_PUSAT_CENTER.lng,
  });
  const [address, setAddress] = useState('Mendeteksi lokasi GPS Anda...');
  const [kelurahan, setKelurahan] = useState('Menteng');
  const [kecamatan, setKecamatan] = useState('Menteng');
  const [isLocating, setIsLocating] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);

  const [photoPayload, setPhotoPayload] = useState<CapturedPhotoPayload | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [description, setDescription] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Live Firestore listener for citizen's own reports
  useEffect(() => {
    if (!authReady || !profile.uid) return;
    setLoadingReports(true);
    const reportsQuery = query(
      collection(db, 'reports'),
      where('reporterUid', '==', profile.uid),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      reportsQuery,
      (snapshot) => {
        const list: ReportRecord[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<ReportRecord, 'id'>),
        }));
        list.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? 0;
          const tB = b.createdAt?.toMillis?.() ?? 0;
          return tB - tA;
        });
        setReports(list);
        setLoadingReports(false);
      },
      (error) => {
        setLoadingReports(false);
        handleFirestoreError(error, OperationType.LIST, 'reports');
      }
    );

    return unsubscribe;
  }, [authReady, profile.uid]);

  const resolveLocationAddress = useCallback(async (lat: number, lng: number) => {
    setIsLocating(true);
    try {
      const geo = await reverseGeocodeCoords(lat, lng);
      setAddress(geo.address);
      setKelurahan(geo.kelurahan);
      setKecamatan(geo.kecamatan);
    } finally {
      setIsLocating(false);
    }
  }, []);

  const requestUserGps = useCallback(() => {
    setGpsNotice(null);
    if (!('geolocation' in navigator)) {
      setGpsNotice('Perangkat tidak mendukung GPS. Geser pin di Google Maps untuk memilih titik.');
      void resolveLocationAddress(coords.lat, coords.lng);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        void resolveLocationAddress(lat, lng);
      },
      () => {
        setGpsNotice(
          'Izin GPS tidak diberikan. Gunakan pin Google Maps atau tekan "Gunakan GPS Saya" setelah mengizinkan lokasi.'
        );
        void resolveLocationAddress(coords.lat, coords.lng);
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 10000 }
    );
  }, [coords.lat, coords.lng, resolveLocationAddress]);

  const handleStartNewReport = () => {
    setCategory(null);
    setPhotoPayload(null);
    setDescription('');
    setConsentChecked(false);
    setSubmitError(null);
    setView('create-step1');
    requestUserGps();
  };

  const handleSelectMapPosition = useCallback(
    (lat: number, lng: number) => {
      setCoords({ lat, lng });
      void resolveLocationAddress(lat, lng);
    },
    [resolveLocationAddress]
  );

  const handleSubmitReport = async () => {
    if (!category || !photoPayload || !consentChecked || submitting) return;
    setSubmitError(null);
    setSubmitting(true);

    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const ticketNumber = `JKT-PST-${randomNum}`;
    const recommendedAgency = CATEGORY_RECOMMENDED_AGENCY[category];
    const deadlineMs = Date.now() + 72 * 60 * 60 * 1000;

    try {
      const docRef = await addDoc(collection(db, 'reports'), {
        ticketNumber,
        reporterUid: profile.uid,
        reporterName: (profile.displayName || 'Warga Jakarta Pusat').trim().slice(0, 80) || 'Warga Jakarta Pusat',
        category,
        description: description.trim().slice(0, 1000),
        status: 'masuk',
        recommendedAgency,
        assignedAgency: 'none',
        assignedAgencyName: '',
        mayorUid: '',
        mayorNote: '',
        latitude: Number(coords.lat.toFixed(6)),
        longitude: Number(coords.lng.toFixed(6)),
        address: (address || 'Jakarta Pusat').trim().slice(0, 290) || 'Jakarta Pusat',
        kelurahan: (kelurahan || 'Menteng').trim().slice(0, 95) || 'Menteng',
        kecamatan: (kecamatan || 'Menteng').trim().slice(0, 95) || 'Menteng',
        citizenPhotoDataUrl: photoPayload.dataUrl,
        citizenPhotoCapturedAt: (photoPayload.capturedAt || formatIndonesianDateTime()).slice(0, 60),
        citizenPhotoSizeKb: Math.max(1, Math.min(700, Math.round(photoPayload.sizeKb || 1))),
        officerUid: '',
        officerName: '',
        officerPhotoDataUrl: '',
        officerVerificationDistanceMeters: -1,
        officerVerificationLocationMatched: false,
        officerVerificationCapturedAt: '',
        officerVerificationMetadataIntact: false,
        hasReview: false,
        reviewRating: 0,
        slaHours: 72,
        createdAt: serverTimestamp(),
        slaDeadlineAt: Timestamp.fromMillis(deadlineMs),
        updatedAt: serverTimestamp(),
      });

      setSelectedReportId(docRef.id);
      setView('detail');
    } catch (err) {
      setSubmitError('Gagal mengirim laporan ke database. Periksa koneksi Anda.');
      handleFirestoreError(err, OperationType.CREATE, 'reports');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (filter === 'diproses') return r.status !== 'selesai';
      if (filter === 'selesai') return r.status === 'selesai';
      return true;
    });
  }, [reports, filter]);

  const activeReport = reports.find((r) => r.id === selectedReportId) ?? null;

  return (
    <div className="min-h-dvh bg-[var(--bg-desktop)] flex justify-center">
      <div className="flex min-h-dvh w-full max-w-[460px] flex-col bg-[var(--bg-app)] sm:border-x sm:border-[var(--border-hairline)]">
        {/* Sticky Mobile Header */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2.5 pt-[env(safe-area-inset-top)]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[17px] font-bold leading-tight text-[var(--text-primary)]">
                JAKI Tuntas
              </div>
              <div className="truncate text-xs text-[var(--text-secondary)]">
                Pelapor · {profile.displayName}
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
        </header>

        <main className="flex-1 px-4 py-5">
          {view === 'home' && (
            <div className="screen-transition space-y-6">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5">
                <p className="text-sm font-medium text-[var(--text-secondary)]">
                  Portal Pengaduan Warga
                </p>
                <h1 className="mt-1 text-2xl font-bold leading-snug text-[var(--text-primary)] [text-wrap:balance]">
                  Ada masalah di sekitar Anda?
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Foto langsung kondisi lapangan, deteksi kelurahan otomatis via Google Maps, dan pantau penanganan hingga tuntas.
                </p>

                <button
                  type="button"
                  onClick={handleStartNewReport}
                  className="mt-4 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-base font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  <Plus className="h-5 w-5" aria-hidden="true" />
                  <span>Buat Laporan Baru</span>
                </button>
              </div>

              {/* Citizen History */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--text-primary)]">
                    Riwayat Laporan Saya
                  </h2>
                  <span className="font-mono-num text-xs font-semibold text-[var(--text-secondary)]">
                    {reports.length} laporan
                  </span>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter riwayat laporan"
                  className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1"
                >
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'diproses', label: 'Diproses' },
                      { id: 'selesai', label: 'Selesai' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={filter === tab.id}
                      onClick={() => setFilter(tab.id)}
                      className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                        filter === tab.id
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {loadingReports ? (
                  <div className="space-y-2.5">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-24 animate-pulse rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]"
                      />
                    ))}
                  </div>
                ) : filteredReports.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 text-center space-y-2">
                    <p className="text-base font-semibold text-[var(--text-primary)]">
                      Belum ada laporan pada daftar ini
                    </p>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Ketuk tombol "Buat Laporan Baru" di atas untuk mengirim pengaduan pertama Anda.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredReports.map((item) => {
                      const badge = getStatusBadge(item.status);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSelectedReportId(item.id);
                            setView('detail');
                          }}
                          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 text-left hover:border-[var(--accent-primary)]"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <span className="font-mono-num font-bold text-[var(--text-secondary)]">
                                {item.ticketNumber}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-bold ${badge.className}`}>{badge.text}</span>
                            </div>

                            <div className="truncate text-[15px] font-bold text-[var(--text-primary)]">
                              {item.category}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-secondary)]">
                              <span>
                                Kel. {item.kelurahan}, Kec. {item.kecamatan}
                              </span>
                              {item.assignedAgencyName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-[var(--accent-primary)]">
                                    {item.assignedAgencyName}
                                  </span>
                                </>
                              )}
                            </div>

                            {item.status === 'selesai' && (
                              <div className="pt-1 text-xs font-semibold">
                                {item.hasReview ? (
                                  <span className="inline-flex items-center gap-1 text-[var(--status-success)]">
                                    <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                                    Diulas ({item.reviewRating}/5)
                                  </span>
                                ) : (
                                  <span className="text-[var(--accent-primary)] underline underline-offset-2">
                                    Beri ulasan hasil akhir
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {view === 'create-step1' && (
            <div className="screen-transition space-y-5">
              <button
                type="button"
                onClick={() => setView('home')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 -ml-2 text-sm font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Kembali</span>
              </button>

              <div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  1. Kategori & Lokasi GPS
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Google Maps otomatis mendeteksi kelurahan dari koordinat Anda.
                </p>
              </div>

              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Pilih Jenis Masalah
                </h2>
                <div className="flex flex-wrap gap-2">
                  {REPORT_CATEGORIES.map((cat) => {
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setCategory(cat)}
                        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
                          selected
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                        <span>{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {gpsNotice && (
                <div className="rounded-xl border border-[var(--status-amber)] bg-[var(--status-amber-soft)] p-3 text-sm text-[var(--status-amber)]">
                  {gpsNotice}
                </div>
              )}

              <ReportLocationPickerMap
                latitude={coords.lat}
                longitude={coords.lng}
                address={address}
                kelurahan={kelurahan}
                kecamatan={kecamatan}
                isLocating={isLocating}
                onSelectPosition={handleSelectMapPosition}
                onRequestGps={requestUserGps}
              />

              <button
                type="button"
                disabled={!category}
                onClick={() => setView('create-step2')}
                className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 py-3 text-base font-semibold transition-colors ${
                  category
                    ? 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]'
                    : 'cursor-not-allowed bg-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                Lanjut ke Foto Kamera
              </button>
            </div>
          )}

          {view === 'create-step2' && (
            <div className="screen-transition space-y-5">
              <button
                type="button"
                onClick={() => setView('create-step1')}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 -ml-2 text-sm font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Ubah Lokasi / Kategori</span>
              </button>

              <div>
                <h1 className="text-xl font-bold text-[var(--text-primary)]">
                  2. Foto Kamera & Keterangan
                </h1>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {category} · Kel. {kelurahan}, Kec. {kecamatan}
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[var(--text-primary)]">
                  Foto Kondisi Lapangan
                </span>

                {photoPayload ? (
                  <div className="overflow-hidden rounded-2xl border border-[var(--status-success)] bg-[var(--bg-card)]">
                    <img
                      src={photoPayload.dataUrl}
                      alt="Pratinjau foto laporan"
                      className="h-52 w-full object-cover"
                    />
                    <div className="space-y-1.5 p-3.5">
                      <div className="flex items-center justify-between text-sm font-semibold text-[var(--status-success)]">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          Foto Siap Dikirim
                        </span>
                        <span className="font-mono-num text-xs">
                          Terkompresi: {photoPayload.sizeKb} KB
                        </span>
                      </div>
                      <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                        Waktu: {photoPayload.capturedAt} · GPS: {photoPayload.latitude.toFixed(5)},{' '}
                        {photoPayload.longitude.toFixed(5)}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowCameraModal(true)}
                        className="mt-1 inline-flex min-h-[36px] items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] underline"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Ambil Ulang Foto</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCameraModal(true)}
                    className="flex min-h-[136px] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 text-center hover:border-[var(--accent-primary)]"
                  >
                    <Camera className="h-9 w-9 text-[var(--accent-primary)]" aria-hidden="true" />
                    <span className="text-base font-bold text-[var(--text-primary)]">
                      Buka Kamera Perangkat
                    </span>
                    <span className="text-sm text-[var(--text-secondary)]">
                      Otomatis mengunci alamat GPS, timestamp, dan mengompresi foto
                    </span>
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pelapor-desc"
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Keterangan Tambahan
                </label>
                <textarea
                  id="pelapor-desc"
                  rows={3}
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Jelaskan patokan lokasi atau tingkat urgensi masalah..."
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 py-2.5 text-[15px] text-[var(--text-primary)]"
                />
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-3">
                <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={consentChecked}
                    onChange={() => setConsentChecked((prev) => !prev)}
                    className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent-primary)]"
                  />
                  <span className="text-sm font-medium leading-snug text-[var(--text-primary)]">
                    Saya mengizinkan lokasi GPS, alamat, dan waktu foto dipakai untuk verifikasi penanganan.
                  </span>
                </label>

                <div className="flex items-start gap-2 border-t border-[var(--border-hairline)] pt-2.5 text-xs text-[var(--text-secondary)]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>
                    Laporan Anda akan diterima oleh Wali Kota terlebih dahulu untuk diteruskan ke instansi terkait.
                  </span>
                </div>
              </div>

              {submitError && (
                <div role="alert" className="text-sm font-semibold text-[var(--status-danger)]">
                  {submitError}
                </div>
              )}

              <button
                type="button"
                disabled={!photoPayload || !consentChecked || submitting}
                onClick={handleSubmitReport}
                className={`flex min-h-[48px] w-full items-center justify-center rounded-xl px-5 py-3 text-base font-semibold transition-colors ${
                  photoPayload && consentChecked && !submitting
                    ? 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]'
                    : 'cursor-not-allowed bg-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                {submitting ? 'Mengirim ke Wali Kota...' : 'Kirim Laporan'}
              </button>
            </div>
          )}

          {view === 'detail' && activeReport && (
            <div className="screen-transition">
              <ReportDetailAndReview
                report={activeReport}
                currentUid={profile.uid}
                reporterName={profile.displayName}
                onBack={() => setView('home')}
              />
            </div>
          )}
        </main>

        {showCameraModal && (
          <CameraCaptureModal
            title="Kamera Laporan Warga"
            subtitle="Foto dikompresi otomatis dengan stempel lokasi & waktu"
            initialLatitude={coords.lat}
            initialLongitude={coords.lng}
            addressLabel={address}
            onCapture={(payload) => {
              setPhotoPayload(payload);
              setCoords({ lat: payload.latitude, lng: payload.longitude });
              setShowCameraModal(false);
            }}
            onClose={() => setShowCameraModal(false)}
          />
        )}
      </div>
    </div>
  );
}
