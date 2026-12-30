import type { CoordPoint } from '@/types/geo';
import { haversineDistanceMeters, polylineMidpoint } from '@/utils/geodesy';

/** Distância mínima (m) entre o rótulo de uma linha e um marcador para exibi-lo. */
export const LINE_LABEL_MARKER_CLEARANCE_M = 2.5;
/** Tamanho da célula da grade de marcadores em graus (~111 m em latitude). */
const MARKER_GRID_DEG = 0.001;

export type MarkerIndex = Map<string, CoordPoint[]>;

function gridKey(lat: number, lon: number): string {
  return `${Math.floor(lat / MARKER_GRID_DEG)}:${Math.floor(lon / MARKER_GRID_DEG)}`;
}

/** Agrupa coordenadas de marcadores em uma grade para consultas rápidas de proximidade. */
export function buildMarkerIndex(points: CoordPoint[]): MarkerIndex {
  const index: MarkerIndex = new Map();
  points.forEach((point) => {
    const key = gridKey(point.lat, point.lon);
    const bucket = index.get(key);
    if (bucket) bucket.push(point);
    else index.set(key, [point]);
  });
  return index;
}

export function isNearMarker(
  index: MarkerIndex,
  point: CoordPoint,
  clearanceMeters = LINE_LABEL_MARKER_CLEARANCE_M
): boolean {
  if (index.size === 0) return false;
  const latCell = Math.floor(point.lat / MARKER_GRID_DEG);
  const lonCell = Math.floor(point.lon / MARKER_GRID_DEG);
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLon = -1; dLon <= 1; dLon++) {
      const bucket = index.get(`${latCell + dLat}:${lonCell + dLon}`);
      if (!bucket) continue;
      if (bucket.some((marker) => haversineDistanceMeters(marker, point) <= clearanceMeters)) {
        return true;
      }
    }
  }
  return false;
}

export interface LineLabelPlacement {
  anchor: CoordPoint;
  /** Verdadeiro quando o rótulo da linha cairia sobre um marcador (evita dois rótulos no mesmo pino). */
  collidesWithMarker: boolean;
}

/**
 * Define onde o rótulo de uma linha deve ficar: no ponto médio real do traçado
 * (não em um vértice, que nas linhas de 2 pontos é a ponta e coincide com o
 * marcador do poste) e sinaliza quando ainda assim cairia sobre um marcador.
 */
export function getLineLabelPlacement(
  coords: CoordPoint[],
  markers: MarkerIndex
): LineLabelPlacement | null {
  const anchor = polylineMidpoint(coords);
  if (!anchor) return null;
  return { anchor, collidesWithMarker: isNearMarker(markers, anchor) };
}
