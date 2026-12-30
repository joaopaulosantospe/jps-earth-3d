import type { CoordPoint } from '@/types/geo';

const EARTH_RADIUS_M = 6371008.8;
const DEG_TO_RAD = Math.PI / 180;

export function haversineDistanceMeters(a: CoordPoint, b: CoordPoint): number {
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLon = (b.lon - a.lon) * DEG_TO_RAD;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_M * c;
}

export function polylineDistanceMeters(coords: CoordPoint[]): number {
  if (coords.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineDistanceMeters(coords[i - 1], coords[i]);
  }
  return total;
}

function interpolateCoord(a: CoordPoint, b: CoordPoint, t: number): CoordPoint {
  const point: CoordPoint = {
    lat: a.lat + (b.lat - a.lat) * t,
    lon: a.lon + (b.lon - a.lon) * t,
  };
  if (a.alt !== undefined && b.alt !== undefined) {
    point.alt = a.alt + (b.alt - a.alt) * t;
  } else if (a.alt !== undefined) {
    point.alt = a.alt;
  } else if (b.alt !== undefined) {
    point.alt = b.alt;
  }
  return point;
}

/**
 * Ponto no meio do percurso de uma polilinha (metade da distância total),
 * e não um vértice intermediário. Em linhas de 2 pontos o vértice central
 * pelo índice é a própria extremidade — o que fazia o rótulo da linha cair
 * sobre o marcador do poste.
 */
export function polylineMidpoint(coords: CoordPoint[]): CoordPoint | null {
  if (coords.length === 0) return null;
  if (coords.length === 1) return { ...coords[0] };
  const total = polylineDistanceMeters(coords);
  if (total <= 0) return { ...coords[0] };
  const target = total / 2;
  let travelled = 0;
  for (let i = 1; i < coords.length; i++) {
    const segLen = haversineDistanceMeters(coords[i - 1], coords[i]);
    if (segLen <= 0) continue;
    if (travelled + segLen >= target) {
      const t = (target - travelled) / segLen;
      return interpolateCoord(coords[i - 1], coords[i], t);
    }
    travelled += segLen;
  }
  return { ...coords[coords.length - 1] };
}

export function polygonPerimeterMeters(coords: CoordPoint[]): number {
  if (coords.length < 2) return 0;
  let total = polylineDistanceMeters(coords);
  if (coords.length >= 3) {
    total += haversineDistanceMeters(coords[coords.length - 1], coords[0]);
  }
  return total;
}

/**
 * Spherical polygon area using Girard's excess / shoelace on unit sphere
 * (accurate for geographic polygons without planar projection distortion).
 */
export function polygonAreaSquareMeters(coords: CoordPoint[]): number {
  if (coords.length < 3) return 0;
  let area = 0;
  const len = coords.length;
  for (let i = 0; i < len; i++) {
    const p1 = coords[i];
    const p2 = coords[(i + 1) % len];
    const lon1 = p1.lon * DEG_TO_RAD;
    const lat1 = p1.lat * DEG_TO_RAD;
    const lon2 = p2.lon * DEG_TO_RAD;
    const lat2 = p2.lat * DEG_TO_RAD;
    area += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((area * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) return `${meters.toFixed(1)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatArea(sqMeters: number): string {
  if (!Number.isFinite(sqMeters) || sqMeters < 0) return '0 m²';
  if (sqMeters < 10_000) return `${sqMeters.toFixed(1)} m²`;
  if (sqMeters < 1_000_000) return `${(sqMeters / 10_000).toFixed(2)} ha`;
  return `${(sqMeters / 1_000_000).toFixed(3)} km²`;
}

export function formatAltitude(meters: number): string {
  if (!Number.isFinite(meters)) return '—';
  if (Math.abs(meters) < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lon).toFixed(5)}° ${lonDir}`;
}

export function computeScaleBarText(altitudeMeters: number): string {
  if (!Number.isFinite(altitudeMeters) || altitudeMeters <= 0) return '—';
  // Approximate ground span per ~120px at 60deg FOV
  const groundMeters = altitudeMeters * 0.14;
  if (groundMeters < 50) return '~25 m';
  if (groundMeters < 150) return '~100 m';
  if (groundMeters < 400) return '~250 m';
  if (groundMeters < 1000) return '~500 m';
  if (groundMeters < 3000) return '~2 km';
  if (groundMeters < 10_000) return '~5 km';
  if (groundMeters < 30_000) return '~20 km';
  if (groundMeters < 100_000) return '~50 km';
  if (groundMeters < 300_000) return '~200 km';
  if (groundMeters < 1_000_000) return '~500 km';
  return '~2.000 km';
}

/**
 * Parses decimal coordinates ("-23.5505, -46.6333" or "-23.5505 -46.6333")
 * or basic DMS strings ("23°33'01\"S 46°38'02\"W").
 */
export function parseCoordinatesInput(
  raw: string
): { lat: number; lon: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Decimal degrees: lat, lon or lat lon
  const decMatch = trimmed.match(
    /^([+-]?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)$/
  );
  if (decMatch) {
    const lat = Number(decMatch[1]);
    const lon = Number(decMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      return { lat, lon };
    }
  }

  // DMS: e.g. 23°33'01"S 46°38'02"W
  const dmsRegex =
    /(\d{1,3})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″\s]*([NSns])\s*[,;\s]*(\d{1,3})[°\s]+(\d{1,2})['′\s]+(\d{1,2}(?:\.\d+)?)["″\s]*([EWew])/;
  const dmsMatch = trimmed.match(dmsRegex);
  if (dmsMatch) {
    const lat =
      (Number(dmsMatch[1]) + Number(dmsMatch[2]) / 60 + Number(dmsMatch[3]) / 3600) *
      (dmsMatch[4].toUpperCase() === 'S' ? -1 : 1);
    const lon =
      (Number(dmsMatch[5]) + Number(dmsMatch[6]) / 60 + Number(dmsMatch[7]) / 3600) *
      (dmsMatch[8].toUpperCase() === 'W' ? -1 : 1);
    if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
      return { lat, lon };
    }
  }

  return null;
}
