import { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  MessageSquarePlus,
  Plus,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { ReportRecord, ReportReview } from '../../types';
import { CameraCaptureModal, CapturedPhotoPayload } from '../CameraCaptureModal';

interface ReportDetailAndReviewProps {
  report: ReportRecord;
  currentUid: string;
  reporterName: string;
  onBack: () => void;
}

function getStatusDisplay(status: ReportRecord['status']) {
  switch (status) {
    case 'masuk':
      return {
        label: 'Menunggu Disposisi Wali Kota',
        colorClass: 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]',
      };
    case 'diteruskan':
      return {
        label: 'Diteruskan ke Instansi',
        colorClass: 'bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]',
      };
    case 'dikerjakan':
      return {
        label: 'Sedang Dikerjakan Petugas',
        colorClass: 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]',
      };
    case 'selesai':
      return {
        label: 'Selesai dan Diverifikasi',
        colorClass: 'bg-[var(--status-success-soft)] text-[var(--status-success)]',
      };
  }
}

export function ReportDetailAndReview({
  report,
  currentUid,
  reporterName,
  onBack,
}: ReportDetailAndReviewProps) {
  const [reviewData, setReviewData] = useState<ReportReview | null>(null);
  const [loadingReview, setLoadingReview] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [afterPhoto, setAfterPhoto] = useState<CapturedPhotoPayload | null>(null);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadExistingReview() {
      if (!report.hasReview) {
        setReviewData(null);
        return;
      }
      setLoadingReview(true);
      const reviewPath = `reports/${report.id}/reviews/${report.reporterUid}`;
      try {
        const snap = await getDoc(doc(db, 'reports', report.id, 'reviews', report.reporterUid));
        if (active && snap.exists()) {
          setReviewData({ id: snap.id, ...(snap.data() as Omit<ReportReview, 'id'>) });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, reviewPath);
      } finally {
        if (active) setLoadingReview(false);
      }
    }
    void loadExistingReview();
    return () => {
      active = false;
    };
  }, [report.id, report.hasReview, report.reporterUid]);

  const statusMeta = getStatusDisplay(report.status);
  const isCompleted = report.status === 'selesai';
  const isForwarded = report.status !== 'masuk';
  const isWorking = report.status === 'dikerjakan' || report.status === 'selesai';

  const timeline = [
    {
      step: 1,
      title: 'Laporan diterima',
      subtitle: 'Tercatat di sistem dan masuk ke antrean Wali Kota',
      state: 'done' as const,
    },
    {
      step: 2,
      title: isForwarded
        ? `Diteruskan oleh Wali Kota ke ${report.assignedAgencyName}`
        : 'Menunggu disposisi Wali Kota',
      subtitle: isForwarded
        ? report.mayorNote
          ? `Instruksi: "${report.mayorNote}"`
          : 'Sudah didisposisikan ke instansi berwenang'
        : 'Wali Kota sedang menentukan instansi pelaksana',
      state: isForwarded ? ('done' as const) : ('active' as const),
    },
    {
      step: 3,
      title: 'Penanganan oleh petugas instansi',
      subtitle: isCompleted
        ? `Ditangani oleh ${report.officerName || 'Petugas Instansi'}`
        : isWorking
          ? 'Petugas sedang menangani di lokasi'
          : isForwarded
            ? 'Menunggu petugas memulai pengerjaan'
            : 'Menunggu disposisi terlebih dahulu',
      state: isCompleted
        ? ('done' as const)
        : isWorking || isForwarded
          ? ('active' as const)
          : ('pending' as const),
    },
    {
      step: 4,
      title: 'Selesai dan diverifikasi',
      subtitle: isCompleted
        ? `Verifikasi GPS lolos (selisih ${report.officerVerificationDistanceMeters} m)`
        : 'Menunggu bukti foto penyelesaian dari petugas',
      state: isCompleted ? ('done' as const) : ('pending' as const),
    },
  ];

  const handleSubmitReview = async () => {
    if (!comment.trim()) {
      setReviewError('Tulis komentar singkat mengenai hasil penanganan.');
      return;
    }
    setReviewError(null);
    setSubmittingReview(true);
    const reportPath = `reports/${report.id}`;

    try {
      const batch = writeBatch(db);
      const reportRef = doc(db, 'reports', report.id);
      const reviewRef = doc(db, 'reports', report.id, 'reviews', currentUid);

      batch.set(reviewRef, {
        reportId: report.id,
        reporterUid: currentUid,
        reporterName: reporterName || report.reporterName,
        rating,
        comment: comment.trim(),
        afterPhotoDataUrl: afterPhoto?.dataUrl ?? '',
        createdAt: serverTimestamp(),
      });

      batch.update(reportRef, {
        hasReview: true,
        reviewRating: rating,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      setReviewError('Gagal menyimpan ulasan. Silakan coba lagi.');
      handleFirestoreError(err, OperationType.WRITE, reportPath);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 -ml-2 text-[15px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)]"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        <span>Kembali ke Riwayat</span>
      </button>

      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-num text-sm font-bold text-[var(--text-secondary)]">
            {report.ticketNumber}
          </span>
          <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${statusMeta.colorClass}`}>
            {statusMeta.label}
          </span>
        </div>

        <h2 className="text-lg font-bold text-[var(--text-primary)]">{report.category}</h2>

        <div className="flex items-start gap-2 text-sm text-[var(--text-secondary)]">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" aria-hidden="true" />
          <div>
            <div className="font-medium text-[var(--text-primary)]">{report.address}</div>
            <div>
              Kel. {report.kelurahan}, Kec. {report.kecamatan}
            </div>
          </div>
        </div>

        {report.description && (
          <div className="rounded-xl bg-[var(--bg-subtle)] p-3 text-sm text-[var(--text-primary)]">
            {report.description}
          </div>
        )}
      </div>

      {/* 4-Stage Timeline */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4">
        <h3 className="mb-4 text-base font-bold text-[var(--text-primary)]">
          Alur Penanganan Laporan
        </h3>
        <ol className="space-y-0">
          {timeline.map((item, idx) => {
            const isLast = idx === timeline.length - 1;
            const isDone = item.state === 'done';
            const isActive = item.state === 'active';
            return (
              <li key={item.step} className="relative flex gap-3.5 pb-5 last:pb-0">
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
                  className={`relative z-10 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                    isDone
                      ? 'border-[var(--status-success)] bg-[var(--status-success)] text-white'
                      : isActive
                        ? 'border-[var(--status-amber)] bg-[var(--status-amber-soft)] text-[var(--status-amber)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  {isDone ? '✓' : item.step}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-sm text-[var(--text-secondary)]">{item.subtitle}</div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Photos Comparison */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5 space-y-2">
          <div className="text-sm font-semibold text-[var(--text-primary)]">
            Foto Laporan Awal Warga
          </div>
          <img
            src={report.citizenPhotoDataUrl}
            alt="Foto laporan awal warga"
            className="h-44 w-full rounded-xl object-cover"
          />
          <div className="font-mono-num text-xs text-[var(--text-secondary)]">
            {report.citizenPhotoCapturedAt} · {report.citizenPhotoSizeKb} KB
          </div>
        </div>

        {isCompleted && report.officerPhotoDataUrl && (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--status-success)]">
                Foto Bukti Penyelesaian Petugas
              </span>
              <ShieldCheck className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
            </div>
            <img
              src={report.officerPhotoDataUrl}
              alt="Foto bukti penyelesaian petugas"
              className="h-44 w-full rounded-xl object-cover"
            />
            <div className="font-mono-num text-xs text-[var(--text-secondary)]">
              {report.officerVerificationCapturedAt} · Selisih {report.officerVerificationDistanceMeters} m
            </div>
          </div>
        )}
      </div>

      {/* Citizen Review Section (only when completed) */}
      {isCompleted && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              Ulasan Hasil Penanganan
            </h3>
          </div>

          {report.hasReview ? (
            loadingReview ? (
              <p className="text-sm text-[var(--text-secondary)]">Memuat ulasan Anda...</p>
            ) : reviewData ? (
              <div className="space-y-3">
                <div className="flex items-center gap-1" aria-label={`Rating ${reviewData.rating} dari 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-5 w-5 ${
                        star <= reviewData.rating
                          ? 'fill-[#d97706] text-[#d97706]'
                          : 'text-[var(--border-hairline)]'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                  <span className="ml-2 text-sm font-bold text-[var(--text-primary)]">
                    {reviewData.rating} / 5
                  </span>
                </div>
                <p className="text-[15px] text-[var(--text-primary)]">{reviewData.comment}</p>
                {reviewData.afterPhotoDataUrl && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-[var(--text-secondary)]">
                      Foto Hasil Akhir dari Pelapor
                    </div>
                    <img
                      src={reviewData.afterPhotoDataUrl}
                      alt="Foto hasil akhir dari pelapor"
                      className="h-44 w-full rounded-xl object-cover"
                    />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm font-medium text-[var(--status-success)]">
                Terima kasih, ulasan Anda sudah tersimpan ({report.reviewRating}/5).
              </p>
            )
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <span className="block text-sm font-semibold text-[var(--text-primary)]">
                  Beri Rating Kepuasan
                </span>
                <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating bintang">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} bintang`}
                      aria-checked={rating === star}
                      role="radio"
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= rating
                            ? 'fill-[#d97706] text-[#d97706]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="citizen-review-comment"
                  className="block text-sm font-semibold text-[var(--text-primary)]"
                >
                  Komentar Ulasan
                </label>
                <textarea
                  id="citizen-review-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Bagaimana kondisi lokasi setelah ditangani petugas?"
                  className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-app)] px-3.5 py-2.5 text-[15px] text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-semibold text-[var(--text-primary)]">
                  Foto Hasil Akhir (Kamera Perangkat)
                </span>
                {afterPhoto ? (
                  <div className="space-y-2">
                    <img
                      src={afterPhoto.dataUrl}
                      alt="Pratinjau foto hasil akhir"
                      className="h-44 w-full rounded-xl object-cover"
                    />
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span className="font-mono-num">
                        Terkompresi {afterPhoto.sizeKb} KB · {afterPhoto.capturedAt}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCameraModal(true)}
                        className="font-semibold text-[var(--accent-primary)] underline"
                      >
                        Ambil ulang
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowCameraModal(true)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-sm font-semibold text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Ambil Foto Kondisi Akhir</span>
                  </button>
                )}
              </div>

              {reviewError && (
                <div role="alert" className="text-sm font-medium text-[var(--status-danger)]">
                  {reviewError}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubmitReview}
                disabled={submittingReview}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--status-success)] px-4 py-3 text-base font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>{submittingReview ? 'Mengirim ulasan...' : 'Kirim Ulasan'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {showCameraModal && (
        <CameraCaptureModal
          title="Foto Hasil Akhir"
          subtitle="Dokumentasikan kondisi lokasi setelah penanganan selesai"
          initialLatitude={report.latitude}
          initialLongitude={report.longitude}
          addressLabel={report.address}
          onCapture={(payload) => {
            setAfterPhoto(payload);
            setShowCameraModal(false);
          }}
          onClose={() => setShowCameraModal(false)}
        />
      )}
    </div>
  );
}
