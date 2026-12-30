import type { CoordPoint } from '@/types/geo';
import { haversineDistanceMeters } from '@/utils/geodesy';

export interface ElevationQueryResult {
  elevationMeters: number | null;
  source: string;
}

export interface ElevationProfilePoint {
  distanceMeters: number;
  elevationMeters: number;
  lat: number;
  lon: number;
}

/**
 * Queries real SRTM 90m elevation from OpenTopoData public API.
 * Respects rate limits and fails gracefully when offline.
 */
export async function fetchPointElevation(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<ElevationQueryResult> {
  try {
    const url = `https://api.opentopodata.org/v1/srtm90m?locations=${lat.toFixed(6)},${lon.toFixed(6)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) {
      return { elevationMeters: null, source: 'indisponível' };
    }
    const json = (await res.json()) as {
      status?: string;
      results?: Array<{ elevation?: number | null }>;
    };
    const val = json.results?.[0]?.elevation;
    if (typeof val === 'number' && Number.isFinite(val)) {
      return { elevationMeters: val, source: 'SRTM 90m (OpenTopoData)' };
    }
    return { elevationMeters: null, source: 'sem dados SRTM' };
  } catch {
    return { elevationMeters: null, source: 'offline' };
  }
}

/**
 * Samples points along a polyline/route and fetches an elevation profile
 * in a single OpenTopoData batch request (up to 40 points).
 */
export async function fetchElevationProfile(
  coords: CoordPoint[],
  sampleCount = 24,
  signal?: AbortSignal
): Promise<ElevationProfilePoint[]> {
  if (coords.length < 2) return [];

  // Build cumulative distances
  const cumDist: number[] = [0];
  for (let i = 1; i < coords.length; i++) {
    cumDist.push(cumDist[i - 1] + haversineDistanceMeters(coords[i - 1], coords[i]));
  }
  const totalDist = cumDist[cumDist.length - 1];
  if (totalDist <= 0) return [];

  const n = Math.min(Math.max(sampleCount, 4), 40);
  const sampled: Array<{ lat: number; lon: number; distanceMeters: number }> = [];

  for (let s = 0; s < n; s++) {
    const targetDist = (s / (n - 1)) * totalDist;
    let segIdx = 0;
    while (segIdx < cumDist.length - 2 && cumDist[segIdx + 1] < targetDist) {
      segIdx++;
    }
    const segStart = cumDist[segIdx];
    const segEnd = cumDist[segIdx + 1];
    const t = segEnd > segStart ? (targetDist - segStart) / (segEnd - segStart) : 0;
    const p0 = coords[segIdx];
    const p1 = coords[segIdx + 1];
    sampled.push({
      lat: p0.lat + (p1.lat - p0.lat) * t,
      lon: p0.lon + (p1.lon - p0.lon) * t,
      distanceMeters: targetDist,
    });
  }

  const locationsParam = sampled
    .map((p) => `${p.lat.toFixed(5)},${p.lon.toFixed(5)}`)
    .join('|');

  const res = await fetch(
    `https://api.opentopodata.org/v1/srtm90m?locations=${locationsParam}`,
    { signal }
  );
  if (!res.ok) {
    throw new Error(`Falha ao consultar perfil de elevação (HTTP ${res.status})`);
  }
  const json = (await res.json()) as {
    results?: Array<{ elevation?: number | null }>;
  };

  return sampled.map((pt, idx) => ({
    distanceMeters: pt.distanceMeters,
    elevationMeters: Number(json.results?.[idx]?.elevation ?? 0),
    lat: pt.lat,
    lon: pt.lon,
  }));
}
