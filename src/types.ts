import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'pelapor' | 'walikota' | 'petugas';

export type AgencyCode = 'none' | 'dishub' | 'dlh' | 'sda' | 'binamarga' | 'satpolpp';

export type ActiveAgencyCode = Exclude<AgencyCode, 'none'>;

export interface AgencyInfo {
  code: ActiveAgencyCode;
  shortName: string;
  fullName: string;
  scopeNote: string;
}

export const AGENCIES: AgencyInfo[] = [
  {
    code: 'dishub',
    shortName: 'Dishub',
    fullName: 'Dinas Perhubungan (Dishub)',
    scopeNote: 'Lampu lalu lintas, lampu jalan, rambu, dan parkir liar',
  },
  {
    code: 'dlh',
    shortName: 'DLH',
    fullName: 'Dinas Lingkungan Hidup (DLH)',
    scopeNote: 'Sampah menumpuk, limbah, dan kebersihan lingkungan',
  },
  {
    code: 'sda',
    shortName: 'SDA',
    fullName: 'Dinas Sumber Daya Air (SDA)',
    scopeNote: 'Banjir, genangan air, saluran tersumbat, dan drainase',
  },
  {
    code: 'binamarga',
    shortName: 'Bina Marga',
    fullName: 'Dinas Bina Marga',
    scopeNote: 'Jalan berlubang, trotoar rusak, dan jembatan penyeberangan',
  },
  {
    code: 'satpolpp',
    shortName: 'Satpol PP',
    fullName: 'Satuan Polisi Pamong Praja (Satpol PP)',
    scopeNote: 'Penertiban ketertiban umum dan pelanggaran ruang publik',
  },
];

export function getAgencyInfo(code: AgencyCode): AgencyInfo | null {
  if (code === 'none') return null;
  return AGENCIES.find((a) => a.code === code) ?? null;
}

export type ReportCategory =
  | 'Lampu lalu lintas atau lampu jalan mati'
  | 'Sampah menumpuk'
  | 'Banjir atau genangan'
  | 'Jalan atau trotoar rusak'
  | 'Parkir liar';

export const REPORT_CATEGORIES: ReportCategory[] = [
  'Lampu lalu lintas atau lampu jalan mati',
  'Sampah menumpuk',
  'Banjir atau genangan',
  'Jalan atau trotoar rusak',
  'Parkir liar',
];

export const CATEGORY_RECOMMENDED_AGENCY: Record<ReportCategory, ActiveAgencyCode> = {
  'Lampu lalu lintas atau lampu jalan mati': 'dishub',
  'Sampah menumpuk': 'dlh',
  'Banjir atau genangan': 'sda',
  'Jalan atau trotoar rusak': 'binamarga',
  'Parkir liar': 'dishub',
};

export type ReportStatus = 'masuk' | 'diteruskan' | 'dikerjakan' | 'selesai';

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl: string;
  role: UserRole;
  assignedAgency: AgencyCode;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoleAssignment {
  id: string;
  email: string;
  displayName: string;
  role: 'walikota' | 'petugas';
  assignedAgency: AgencyCode;
  assignedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReportRecord {
  id: string;
  ticketNumber: string;
  reporterUid: string;
  reporterName: string;
  category: ReportCategory;
  description: string;
  status: ReportStatus;
  recommendedAgency: ActiveAgencyCode;
  assignedAgency: AgencyCode;
  assignedAgencyName: string;
  mayorUid: string;
  mayorNote: string;
  latitude: number;
  longitude: number;
  address: string;
  kelurahan: string;
  kecamatan: string;
  citizenPhotoDataUrl: string;
  citizenPhotoCapturedAt: string;
  citizenPhotoSizeKb: number;
  officerUid: string;
  officerName: string;
  officerPhotoDataUrl: string;
  officerVerificationDistanceMeters: number;
  officerVerificationLocationMatched: boolean;
  officerVerificationCapturedAt: string;
  officerVerificationMetadataIntact: boolean;
  hasReview: boolean;
  reviewRating: number;
  slaHours: number;
  createdAt?: Timestamp;
  slaDeadlineAt?: Timestamp;
  forwardedAt?: Timestamp;
  startedAt?: Timestamp;
  completedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReportReview {
  id: string;
  reportId: string;
  reporterUid: string;
  reporterName: string;
  rating: number;
  comment: string;
  afterPhotoDataUrl: string;
  createdAt?: Timestamp;
}

export const JAKARTA_PUSAT_CENTER = {
  lat: -6.186486,
  lng: 106.834091,
};

export const BOOTSTRAP_ADMIN_EMAIL = 'anommahesa02@gmail.com';
