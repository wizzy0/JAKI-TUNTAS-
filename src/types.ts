export type ScreenNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type ReportCategory =
  | 'Banjir atau genangan'
  | 'Sampah menumpuk'
  | 'Parkir liar'
  | 'Jalan atau trotoar rusak'
  | 'Lampu jalan mati';

export const REPORT_CATEGORIES: ReportCategory[] = [
  'Banjir atau genangan',
  'Sampah menumpuk',
  'Parkir liar',
  'Jalan atau trotoar rusak',
  'Lampu jalan mati',
];

export type ReportStatus = 'dikerjakan' | 'selesai';

export interface NearbyReport {
  id: string;
  ticketNumber: string;
  title: string;
  category: ReportCategory;
  location: string;
  status: ReportStatus;
  remainingSlaText: string;
}

export const INITIAL_NEARBY_REPORTS: NearbyReport[] = [
  {
    id: 'cikini',
    ticketNumber: 'JKT-PST-0482',
    title: 'Genangan di Jl. Cikini Raya',
    category: 'Banjir atau genangan',
    location: 'Jl. Cikini Raya, Kelurahan Menteng',
    status: 'dikerjakan',
    remainingSlaText: 'Sisa waktu 2 hari',
  },
  {
    id: 'kebon-sirih',
    ticketNumber: 'JKT-PST-0474',
    title: 'Parkir liar di Jl. Kebon Sirih',
    category: 'Parkir liar',
    location: 'Jl. Kebon Sirih, Kelurahan Menteng',
    status: 'selesai',
    remainingSlaText: 'Selesai tepat waktu',
  },
];

export type SlaSeverity = 'amber' | 'danger' | 'success';

export interface OfficerTask {
  id: string;
  ticketNumber: string;
  title: string;
  category: ReportCategory;
  location: string;
  slaLabel: string;
  severity: SlaSeverity;
  isMainCitizenTicket?: boolean;
}

export interface KecamatanOverdueItem {
  name: string;
  count: number;
}

export const KECAMATAN_OVERDUE_DATA: KecamatanOverdueItem[] = [
  { name: 'Tanah Abang', count: 15 },
  { name: 'Kemayoran', count: 12 },
  { name: 'Johar Baru', count: 9 },
  { name: 'Sawah Besar', count: 7 },
  { name: 'Senen', count: 6 },
  { name: 'Cempaka Putih', count: 5 },
  { name: 'Gambir', count: 4 },
  { name: 'Menteng', count: 3 },
];
