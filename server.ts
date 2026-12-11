import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ParsedGeocodeResult {
  address: string;
  kelurahan: string;
  kecamatan: string;
  kota: string;
  placeId: string;
}

function cleanAdminName(raw: string): string {
  return raw
    .replace(/^(Kelurahan|Kel\.|Kecamatan|Kec\.|Kota Administrasi|Kota)\s+/i, '')
    .trim();
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getComponentValue(
  components: Array<{ longText?: string; long_name?: string; types?: string[] }> | undefined,
  typesToFind: string[]
): string {
  if (!Array.isArray(components)) return '';
  for (const t of typesToFind) {
    const hit = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
    const val = hit?.longText || hit?.long_name;
    if (val) return val;
  }
  return '';
}

function extractConsistentGeocodeResult(
  rawResults: any[],
  queryLat: number,
  queryLng: number,
  mode: 'v4' | 'legacy'
): ParsedGeocodeResult | null {
  if (!Array.isArray(rawResults) || rawResults.length === 0) return null;

  const normalized = rawResults.map((res) => {
    const components = mode === 'v4' ? res?.addressComponents : res?.address_components;
    const loc = mode === 'v4' ? res?.location : res?.geometry?.location;
    const lat = typeof loc?.latitude === 'number' ? loc.latitude : typeof loc?.lat === 'number' ? loc.lat : null;
    const lng = typeof loc?.longitude === 'number' ? loc.longitude : typeof loc?.lng === 'number' ? loc.lng : null;
    const distance = lat !== null && lng !== null ? haversineMeters(queryLat, queryLng, lat, lng) : null;
    const types: string[] = Array.isArray(res?.types) ? res.types : [];
    return {
      raw: res,
      formattedAddress: (mode === 'v4' ? res?.formattedAddress : res?.formatted_address) || '',
      placeId: (mode === 'v4' ? res?.placeId : res?.place_id) || '',
      components: Array.isArray(components) ? components : [],
      types,
      distance,
      prov: getComponentValue(components, ['administrative_area_level_1']),
      kota: cleanAdminName(getComponentValue(components, ['administrative_area_level_2'])),
      kecamatan: cleanAdminName(
        getComponentValue(components, ['administrative_area_level_3', 'sublocality_level_1', 'locality'])
      ),
      kelurahan: cleanAdminName(
        getComponentValue(components, ['administrative_area_level_4', 'sublocality_level_2', 'neighborhood', 'sublocality'])
      ),
    };
  });

  // Authoritative political boundary results (ordered from broad to specific by Google)
  const politicalResults = normalized.filter((r) =>
    r.types.some((t) =>
      [
        'administrative_area_level_4',
        'administrative_area_level_3',
        'administrative_area_level_2',
        'administrative_area_level_1',
        'sublocality_level_2',
        'sublocality_level_1',
        'sublocality',
      ].includes(t)
    )
  );

  const authProv =
    politicalResults.find((r) => r.prov)?.prov ||
    normalized.find((r) => r.prov)?.prov ||
    '';
  const authKota =
    politicalResults.find((r) => r.kota)?.kota ||
    normalized.find((r) => r.kota)?.kota ||
    '';
  const authKecamatan =
    politicalResults.find((r) => r.kecamatan)?.kecamatan ||
    normalized.find((r) => r.kecamatan)?.kecamatan ||
    '';
  const authKelurahan =
    politicalResults.find((r) => r.kelurahan)?.kelurahan ||
    normalized.find((r) => r.kelurahan)?.kelurahan ||
    '';

  // Keep only results consistent with the authoritative province/city and within 10km (when coords present)
  const consistent = normalized.filter((r) => {
    if (!r.formattedAddress) return false;
    if (authProv && r.prov && r.prov !== authProv) return false;
    if (authKota && r.kota && r.kota !== authKota) return false;
    if (r.distance !== null && r.distance > 10000) return false;
    return true;
  });

  const pool = consistent.length > 0 ? consistent : normalized.filter((r) => Boolean(r.formattedAddress));
  if (pool.length === 0) return null;

  // Prefer specific street/route/premise results over pure plus_code or broad admin areas
  const primary =
    pool.find(
      (r) =>
        !r.types.includes('plus_code') &&
        r.types.some((t) =>
          ['street_address', 'route', 'intersection', 'premise', 'subpremise', 'neighborhood', 'sublocality_level_2', 'administrative_area_level_4'].includes(t)
        )
    ) ||
    pool.find((r) => !r.types.includes('plus_code')) ||
    pool[0];

  const kelurahan = primary.kelurahan || authKelurahan || primary.kecamatan || authKecamatan || 'Menteng';
  const kecamatan = primary.kecamatan || authKecamatan || primary.kota || authKota || 'Jakarta Pusat';
  const kota = primary.kota || authKota || 'Jakarta Pusat';

  return {
    address: primary.formattedAddress,
    kelurahan,
    kecamatan,
    kota,
    placeId: primary.placeId,
  };
}

export async function reverseGeocodeCoords(lat: number, lng: number, apiKey: string) {
  // Primary: Google Maps Platform Geocoding API v4
  const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  v4Url.searchParams.append('location.latitude', String(lat));
  v4Url.searchParams.append('location.longitude', String(lng));
  v4Url.searchParams.append('languageCode', 'id');

  const v4Res = await fetch(v4Url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask':
        'results.placeId,results.formattedAddress,results.addressComponents,results.location,results.types',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
  });

  if (v4Res.status === 429) {
    return { status: 429 as const, quotaExceeded: true };
  }

  if (v4Res.ok) {
    const v4Data = (await v4Res.json()) as { results?: any[]; error?: { status?: string } };
    if (v4Data.error?.status === 'RESOURCE_EXHAUSTED') {
      return { status: 429 as const, quotaExceeded: true };
    }
    const parsed = extractConsistentGeocodeResult(v4Data.results ?? [], lat, lng, 'v4');
    if (parsed && parsed.address) {
      return { status: 200 as const, data: parsed };
    }
  }

  // Secondary: Standard Geocoding REST API (for keys scoped to Geocoding API)
  const restUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
  restUrl.searchParams.append('latlng', `${lat},${lng}`);
  restUrl.searchParams.append('language', 'id');
  restUrl.searchParams.append('key', apiKey);

  const restRes = await fetch(restUrl.toString());
  if (restRes.status === 429) {
    return { status: 429 as const, quotaExceeded: true };
  }
  const restData = (await restRes.json()) as { status?: string; results?: any[]; error_message?: string };
  if (restData.status === 'OVER_QUERY_LIMIT' || restData.status === 'OVER_DAILY_LIMIT') {
    return { status: 429 as const, quotaExceeded: true };
  }
  if (restData.status === 'OK') {
    const parsed = extractConsistentGeocodeResult(restData.results ?? [], lat, lng, 'legacy');
    if (parsed && parsed.address) {
      return { status: 200 as const, data: parsed };
    }
  }

  return {
    status: 502 as const,
    error: restData.error_message || 'Alamat tidak ditemukan untuk koordinat tersebut.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/geocode/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Koordinat lat/lng tidak valid.' });
    }

    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
    if (!apiKey) {
      return res.status(503).json({ error: 'Kunci Google Maps API belum tersedia di server.' });
    }

    try {
      const result = await reverseGeocodeCoords(lat, lng, apiKey);
      if (result.status === 429) {
        return res.status(429).json({ error: 'Kuota Google Maps Platform tercapai.', quotaExceeded: true });
      }
      if (result.status === 200) {
        return res.json(result.data);
      }
      return res.status(result.status).json({ error: result.error });
    } catch (error) {
      console.error('Reverse geocode error:', error);
      return res.status(500).json({ error: 'Gagal memproses deteksi alamat.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'Endpoint tidak ditemukan.' });
      }
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`JAKI Tuntas server berjalan di http://0.0.0.0:${port}`);
  });
}

startServer();
