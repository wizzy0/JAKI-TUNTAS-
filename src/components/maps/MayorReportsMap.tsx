import { useCallback, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { MapPin } from 'lucide-react';
import { JAKARTA_PUSAT_CENTER, ReportRecord } from '../../types';
import { hasGoogleMapsApiKey } from './GoogleMapsProvider';

interface MayorReportsMapProps {
  reports: ReportRecord[];
  onSelectReport?: (report: ReportRecord) => void;
}

function getMarkerPalette(report: ReportRecord) {
  if (report.status === 'selesai') {
    return { bg: '#1a7f4b', border: '#115e36', label: 'Selesai' };
  }
  const deadlineMs = report.slaDeadlineAt?.toMillis?.() ?? 0;
  const isOverdue = deadlineMs > 0 && Date.now() > deadlineMs;
  if (isOverdue) {
    return { bg: '#b42318', border: '#871810', label: 'Terlambat' };
  }
  if (report.status === 'masuk') {
    return { bg: '#b45309', border: '#853c06', label: 'Menunggu Disposisi' };
  }
  return { bg: '#0b6e8a', border: '#074e63', label: 'Diproses Instansi' };
}

function ReportPinWithInfoWindow({
  report,
  isOpen,
  onOpen,
  onClose,
  onSelectReport,
}: {
  report: ReportRecord;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSelectReport?: (report: ReportRecord) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const palette = getMarkerPalette(report);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: report.latitude, lng: report.longitude }}
        onClick={onOpen}
        title={`${report.ticketNumber} · ${report.category}`}
      >
        <Pin
          background={palette.bg}
          borderColor={palette.border}
          glyphColor="#ffffff"
          scale={1.05}
        />
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={250} onCloseClick={onClose}>
          <div className="space-y-1.5 p-1 text-slate-900">
            <div className="font-mono text-xs font-semibold text-slate-600">
              {report.ticketNumber} · {palette.label}
            </div>
            <div className="text-sm font-bold leading-snug">{report.category}</div>
            <div className="text-xs text-slate-700">
              Kel. {report.kelurahan}, Kec. {report.kecamatan}
            </div>
            {report.assignedAgencyName && (
              <div className="text-xs font-medium text-[#0b6e8a]">
                Instansi: {report.assignedAgencyName}
              </div>
            )}
            {onSelectReport && (
              <button
                type="button"
                onClick={() => onSelectReport(report)}
                className="mt-1 inline-flex rounded-md bg-[#0b6e8a] px-2.5 py-1 text-xs font-semibold text-white"
              >
                Lihat detail
              </button>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function MayorReportsMap({ reports, onSelectReport }: MayorReportsMapProps) {
  const apiStatus = useApiLoadingStatus();
  const hasKey = hasGoogleMapsApiKey();
  const [openReportId, setOpenReportId] = useState<string | null>(null);

  const handleClose = useCallback(() => setOpenReportId(null), []);

  const mapUnavailable =
    !hasKey ||
    apiStatus === APILoadingStatus.FAILED ||
    apiStatus === APILoadingStatus.AUTH_FAILURE;

  const firstReport = reports[0];
  const initialCenter = firstReport
    ? { lat: firstReport.latitude, lng: firstReport.longitude }
    : JAKARTA_PUSAT_CENTER;

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-4 py-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            Peta Sebaran Laporan
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            Ketuk pin untuk melihat instansi dan status penanganan
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#b45309]" aria-hidden="true" />
            Masuk
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0b6e8a]" aria-hidden="true" />
            Diproses
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#b42318]" aria-hidden="true" />
            Terlambat
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1a7f4b]" aria-hidden="true" />
            Selesai
          </span>
        </div>
      </div>

      <div className="h-[320px] w-full bg-[var(--bg-subtle)]">
        {mapUnavailable ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center">
            <MapPin className="h-8 w-8 text-[var(--accent-primary)]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Peta Google Maps tidak dapat dimuat saat ini
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              {reports.length} titik laporan tersimpan di database.
            </p>
          </div>
        ) : (
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={initialCenter}
            defaultZoom={12}
            gestureHandling="greedy"
            disableDefaultUI
            zoomControl
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            {reports.map((report) => (
              <ReportPinWithInfoWindow
                key={report.id}
                report={report}
                isOpen={openReportId === report.id}
                onOpen={() => setOpenReportId(report.id)}
                onClose={handleClose}
                onSelectReport={onSelectReport}
              />
            ))}
          </GoogleMap>
        )}
      </div>
    </div>
  );
}
