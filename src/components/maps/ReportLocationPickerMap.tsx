import { useCallback, useEffect, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  Map as GoogleMap,
  MapCameraChangedEvent,
  MapMouseEvent,
  Pin,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin } from 'lucide-react';
import { hasGoogleMapsApiKey } from './GoogleMapsProvider';

interface ReportLocationPickerMapProps {
  latitude: number;
  longitude: number;
  address: string;
  kelurahan: string;
  kecamatan: string;
  isLocating: boolean;
  onSelectPosition: (lat: number, lng: number) => void;
  onRequestGps: () => void;
}

export function ReportLocationPickerMap({
  latitude,
  longitude,
  address,
  kelurahan,
  kecamatan,
  isLocating,
  onSelectPosition,
  onRequestGps,
}: ReportLocationPickerMapProps) {
  const apiStatus = useApiLoadingStatus();
  const hasKey = hasGoogleMapsApiKey();
  const [camera, setCamera] = useState({
    center: { lat: latitude, lng: longitude },
    zoom: 16,
  });

  useEffect(() => {
    setCamera((prev) => ({
      ...prev,
      center: { lat: latitude, lng: longitude },
    }));
  }, [latitude, longitude]);

  const handleCameraChanged = useCallback((ev: MapCameraChangedEvent) => {
    setCamera({
      center: ev.detail.center,
      zoom: ev.detail.zoom,
    });
  }, []);

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail.latLng;
      if (latLng) {
        onSelectPosition(latLng.lat, latLng.lng);
      }
    },
    [onSelectPosition]
  );

  const mapUnavailable =
    !hasKey ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
      <div className="relative h-[220px] w-full bg-[var(--bg-subtle)]">
        {mapUnavailable ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
            <MapPin className="h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Peta interaktif Google Maps belum termuat
            </p>
            <p className="font-mono-num text-xs text-[var(--text-secondary)]">
              {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </p>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            center={camera.center}
            zoom={camera.zoom}
            onCameraChanged={handleCameraChanged}
            onClick={handleMapClick}
            gestureHandling="greedy"
            disableDefaultUI
            zoomControl
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <AdvancedMarker
              position={{ lat: latitude, lng: longitude }}
              draggable
              onDragEnd={(e) => {
                const pos = e.latLng;
                if (pos) {
                  onSelectPosition(pos.lat(), pos.lng());
                }
              }}
              title="Lokasi laporan warga"
            >
              <Pin
                background="#0b6e8a"
                borderColor="#095970"
                glyphColor="#ffffff"
                scale={1.15}
              />
            </AdvancedMarker>
          </GoogleMap>
        )}

        <button
          type="button"
          onClick={onRequestGps}
          disabled={isLocating}
          aria-label="Ambil ulang lokasi GPS saat ini"
          className="absolute right-3 bottom-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-sm font-semibold text-[var(--accent-primary)] shadow-sm hover:bg-[var(--accent-primary-soft)] disabled:opacity-60"
        >
          <Crosshair className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isLocating ? 'Mencari GPS...' : 'Gunakan GPS Saya'}</span>
        </button>
      </div>

      <div className="space-y-1.5 p-4">
        <div className="flex items-start gap-2.5">
          <MapPin
            className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-primary)]"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold leading-snug text-[var(--text-primary)]">
              {address}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-[var(--text-secondary)]">
              <span>Kel. {kelurahan}</span>
              <span aria-hidden="true">·</span>
              <span>Kec. {kecamatan}</span>
            </div>
            <div className="font-mono-num mt-1 text-xs text-[var(--text-secondary)]">
              GPS: {latitude.toFixed(6)}, {longitude.toFixed(6)} · Ketuk atau geser pin untuk koreksi
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
