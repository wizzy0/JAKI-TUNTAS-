import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, MapPin, RefreshCw, X } from 'lucide-react';
import { compressImageFile, compressVideoFrame } from '../utils/imageCompression';
import { formatIndonesianDateTime } from '../utils/geo';

export interface CapturedPhotoPayload {
  dataUrl: string;
  sizeKb: number;
  capturedAt: string;
  latitude: number;
  longitude: number;
}

interface CameraCaptureModalProps {
  title: string;
  subtitle: string;
  initialLatitude: number;
  initialLongitude: number;
  addressLabel?: string;
  onCapture: (payload: CapturedPhotoPayload) => void;
  onClose: () => void;
}

export function CameraCaptureModal({
  title,
  subtitle,
  initialLatitude,
  initialLongitude,
  addressLabel,
  onCapture,
  onClose,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'ready' | 'fallback'>('starting');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [gpsCoords, setGpsCoords] = useState({
    lat: initialLatitude,
    lng: initialLongitude,
    locked: false,
  });
  const [liveTime, setLiveTime] = useState(() => formatIndonesianDateTime());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveTime(formatIndonesianDateTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            locked: true,
          });
        },
        () => {
          // Keep passed fallback coordinates
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
      );
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (active) {
          setCameraState('fallback');
          setCameraError('Kamera langsung browser tidak tersedia. Gunakan tombol kamera perangkat di bawah.');
        }
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraState('ready');
      } catch {
        if (active) {
          setCameraState('fallback');
          setCameraError(
            'Izin kamera langsung tidak aktif. Anda tetap bisa memotret lewat tombol Kamera Perangkat di bawah.'
          );
        }
      }
    }

    void startCamera();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const handleTakeSnapshot = async () => {
    if (!videoRef.current || isCompressing) return;
    setCameraError(null);
    setIsCompressing(true);
    try {
      const compressed = compressVideoFrame(videoRef.current);
      onCapture({
        dataUrl: compressed.dataUrl,
        sizeKb: compressed.sizeKb,
        capturedAt: formatIndonesianDateTime(new Date()),
        latitude: Number.isFinite(gpsCoords.lat) ? gpsCoords.lat : initialLatitude,
        longitude: Number.isFinite(gpsCoords.lng) ? gpsCoords.lng : initialLongitude,
      });
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal mengambil gambar dari kamera.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      onCapture({
        dataUrl: compressed.dataUrl,
        sizeKb: compressed.sizeKb,
        capturedAt: formatIndonesianDateTime(new Date()),
        latitude: Number.isFinite(gpsCoords.lat) ? gpsCoords.lat : initialLatitude,
        longitude: Number.isFinite(gpsCoords.lng) ? gpsCoords.lng : initialLongitude,
      });
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setIsCompressing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
    >
      <div className="w-full max-w-[460px] overflow-hidden rounded-t-3xl bg-[var(--bg-card)] shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3.5">
          <div className="min-w-0">
            <h2
              id="camera-modal-title"
              className="text-base font-bold text-[var(--text-primary)]"
            >
              {title}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kamera"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-slate-950">
            {cameraState === 'fallback' ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-5 text-center text-white">
                <Camera className="h-10 w-10 text-slate-300" aria-hidden="true" />
                <p className="text-sm text-slate-200">{cameraError}</p>
              </div>
            ) : (
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-cover"
              />
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-3 text-xs text-white">
              <div className="flex items-center gap-1.5 font-semibold">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#39a7c7]" aria-hidden="true" />
                <span className="truncate">
                  {addressLabel || 'Lokasi GPS Terdeteksi'}
                </span>
              </div>
              <div className="font-mono-num mt-0.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
                <span>
                  {gpsCoords.lat.toFixed(5)}, {gpsCoords.lng.toFixed(5)}
                </span>
                <span>{liveTime}</span>
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {cameraState !== 'fallback' && cameraError && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] px-3 py-2 text-xs font-semibold text-[var(--status-danger)]"
            >
              {cameraError}
            </div>
          )}

          <div className="space-y-2.5">
            {cameraState === 'ready' && (
              <button
                type="button"
                onClick={handleTakeSnapshot}
                disabled={isCompressing}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-3 text-base font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                {isCompressing ? (
                  <>
                    <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Mengompresi foto...</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-5 w-5" aria-hidden="true" />
                    <span>Ambil Foto & Kunci GPS</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isCompressing}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-60"
            >
              <ImagePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {cameraState === 'ready'
                  ? 'Atau buka kamera / galeri perangkat'
                  : 'Buka Kamera / Galeri Perangkat'}
              </span>
            </button>

            <p className="text-center text-xs text-[var(--text-secondary)]">
              Foto otomatis dikompresi di perangkat Anda (target &lt; 135 KB) agar cepat diunggah dan hemat penyimpanan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
