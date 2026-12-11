export interface ReverseGeocodeInfo {
  address: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  placeId: string;
  fromApi: boolean;
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<ReverseGeocodeInfo> {
  try {
    const response = await fetch(
      `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );

    if (response.status === 429) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      throw new Error('QUOTA_EXCEEDED');
    }

    if (response.ok) {
      const data = (await response.json()) as {
        address?: string;
        kelurahan?: string;
        kecamatan?: string;
        kota?: string;
        placeId?: string;
      };
      if (data.address) {
        return {
          address: data.address,
          kelurahan: data.kelurahan || 'Menteng',
          kecamatan: data.kecamatan || 'Jakarta Pusat',
          kota: data.kota || 'Jakarta Pusat',
          placeId: data.placeId || '',
          fromApi: true,
        };
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'QUOTA_EXCEEDED') {
      return {
        address: `Koordinat ${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        kelurahan: 'Menteng',
        kecamatan: 'Jakarta Pusat',
        kota: 'Jakarta Pusat',
        placeId: '',
        fromApi: false,
      };
    }
  }

  return {
    address: `Titik GPS (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    kelurahan: 'Menteng',
    kecamatan: 'Jakarta Pusat',
    kota: 'Jakarta Pusat',
    placeId: '',
    fromApi: false,
  };
}

export function formatIndonesianDateTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}
