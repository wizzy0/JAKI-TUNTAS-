import { Building2, HardHat, LogIn, RefreshCw, ShieldAlert, UserCheck } from 'lucide-react';
import { ActiveAgencyCode, AGENCIES, BOOTSTRAP_ADMIN_EMAIL, UserProfile, UserRole } from '../types';

interface PortalAuthGateProps {
  selectedPortal: UserRole;
  onSelectPortal: (portal: UserRole) => void;
  firebaseUserEmail: string | null;
  firebaseUserName: string | null;
  profile: UserProfile | null;
  authLoading: boolean;
  authError: string | null;
  demoAgencyOverride: ActiveAgencyCode;
  onChangeDemoAgency: (agency: ActiveAgencyCode) => void;
  onSignInGoogle: () => void;
  onEnterPortal: (portal: UserRole) => void;
  onRefreshRole: () => void;
  onSignOut: () => void;
}

const PORTAL_CARDS: Array<{
  id: UserRole;
  title: string;
  subtitle: string;
  icon: typeof UserCheck;
}> = [
  {
    id: 'pelapor',
    title: 'Sisi Pelapor (Warga)',
    subtitle: 'Ambil foto kamera & GPS, pantau riwayat laporan, dan beri ulasan.',
    icon: UserCheck,
  },
  {
    id: 'walikota',
    title: 'Sisi Wali Kota',
    subtitle: 'Terima laporan masuk, disposisikan ke instansi terkait, & pantau KPI.',
    icon: Building2,
  },
  {
    id: 'petugas',
    title: 'Sisi Petugas Instansi',
    subtitle: 'Tangani tugas dari Wali Kota dan unggah bukti selesai terverifikasi GPS.',
    icon: HardHat,
  },
];

export function PortalAuthGate({
  selectedPortal,
  onSelectPortal,
  firebaseUserEmail,
  firebaseUserName,
  profile,
  authLoading,
  authError,
  demoAgencyOverride,
  onChangeDemoAgency,
  onSignInGoogle,
  onEnterPortal,
  onRefreshRole,
  onSignOut,
}: PortalAuthGateProps) {
  const isBootstrapOwner =
    firebaseUserEmail?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  const canEnterSelected =
    Boolean(profile) &&
    (selectedPortal === 'pelapor' ||
      isBootstrapOwner ||
      profile?.role === selectedPortal);

  return (
    <div className="min-h-dvh bg-[var(--bg-app)] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-2xl space-y-6">
        <div className="space-y-2 text-center">
          <div className="text-sm font-semibold tracking-wide text-[var(--accent-primary)]">
            Kanal Pengaduan Terpadu Jakarta Pusat
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            JAKI Tuntas
          </h1>
          <p className="mx-auto max-w-lg text-[15px] text-[var(--text-secondary)]">
            Pilih sisi portal sesuai peran Anda. Seluruh laporan warga terhubung langsung ke Wali Kota dan diteruskan ke petugas instansi terkait.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Pilih portal peran">
          {PORTAL_CARDS.map((card) => {
            const Icon = card.icon;
            const active = selectedPortal === card.id;
            return (
              <button
                key={card.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectPortal(card.id)}
                className={`flex flex-col items-start gap-2.5 rounded-2xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]'
                }`}
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    active
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--accent-primary)]'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <div className="text-[15px] font-bold text-[var(--text-primary)]">
                    {card.title}
                  </div>
                  <p className="mt-1 text-sm leading-snug text-[var(--text-secondary)]">
                    {card.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 space-y-4">
          {!firebaseUserEmail ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  Masuk ke {PORTAL_CARDS.find((c) => c.id === selectedPortal)?.title}
                </h2>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Gunakan akun Google Anda untuk autentikasi aman dan sinkronisasi database real-time.
                </p>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--status-danger)] bg-[var(--status-danger-soft)] p-3 text-sm text-[var(--status-danger)]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={authLoading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-base font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
              >
                <LogIn className="h-5 w-5" aria-hidden="true" />
                <span>{authLoading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-3">
                <div>
                  <div className="text-sm text-[var(--text-secondary)]">Masuk sebagai</div>
                  <div className="text-base font-bold text-[var(--text-primary)]">
                    {firebaseUserName || firebaseUserEmail}
                  </div>
                  <div className="text-sm text-[var(--text-secondary)]">{firebaseUserEmail}</div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[40px] rounded-xl border border-[var(--border-hairline)] px-3.5 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Ganti akun
                </button>
              </div>

              {isBootstrapOwner && selectedPortal === 'petugas' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="owner-agency-preview"
                    className="block text-sm font-semibold text-[var(--text-primary)]"
                  >
                    Pilih Instansi Petugas untuk Mode Presentasi / Pengujian
                  </label>
                  <select
                    id="owner-agency-preview"
                    value={demoAgencyOverride}
                    onChange={(e) => onChangeDemoAgency(e.target.value as ActiveAgencyCode)}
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

              {canEnterSelected ? (
                <button
                  type="button"
                  onClick={() => onEnterPortal(selectedPortal)}
                  className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent-primary)] px-5 py-3 text-base font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
                >
                  Buka {PORTAL_CARDS.find((c) => c.id === selectedPortal)?.title}
                </button>
              ) : (
                <div className="space-y-3 rounded-xl border border-[var(--status-amber)] bg-[var(--status-amber-soft)] p-4">
                  <div className="flex items-start gap-2.5 text-[var(--status-amber)]">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                    <div className="text-sm leading-snug">
                      <span className="font-bold">Akses khusus belum terdaftar.</span>{' '}
                      Akun Anda saat ini berstatus <strong>{profile?.role ?? 'pelapor'}</strong>. Untuk membuka{' '}
                      <strong>{PORTAL_CARDS.find((c) => c.id === selectedPortal)?.title}</strong>, minta Wali Kota mendaftarkan email{' '}
                      <span className="font-mono-num">{firebaseUserEmail}</span> di menu Manajemen Peran.
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={onRefreshRole}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--status-amber)] bg-[var(--bg-card)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)]"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Periksa Ulang Izin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPortal('pelapor');
                        onEnterPortal('pelapor');
                      }}
                      className="inline-flex min-h-[40px] items-center rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-semibold text-white"
                    >
                      Masuk ke Portal Pelapor
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
