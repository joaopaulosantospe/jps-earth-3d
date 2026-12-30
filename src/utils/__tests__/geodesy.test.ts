import { describe, expect, it } from 'vitest';
import {
  formatArea,
  formatCoordinates,
  formatDistance,
  haversineDistanceMeters,
  parseCoordinatesInput,
  polygonAreaSquareMeters,
  polygonPerimeterMeters,
  polylineDistanceMeters,
  polylineMidpoint,
} from '@/utils/geodesy';

describe('geodesy utilities', () => {
  it('calculates Haversine distance between Brasília and São Paulo (~873 km)', () => {
    const brasilia = { lat: -15.7801, lon: -47.9292 };
    const saoPaulo = { lat: -23.5505, lon: -46.6333 };
    const dist = haversineDistanceMeters(brasilia, saoPaulo);
    expect(dist).toBeGreaterThan(860_000);
    expect(dist).toBeLessThan(890_000);
  });

  it('calculates polyline distance and polygon perimeter/area accurately', () => {
    const square = [
      { lat: 0, lon: 0 },
      { lat: 0, lon: 0.01 },
      { lat: 0.01, lon: 0.01 },
      { lat: 0.01, lon: 0 },
    ];
    expect(polylineDistanceMeters(square)).toBeGreaterThan(3_300);
    expect(polygonPerimeterMeters(square)).toBeGreaterThan(4_400);
    const area = polygonAreaSquareMeters(square);
    // ~1.11km x 1.11km = ~1.23 km²
    expect(area).toBeGreaterThan(1_200_000);
    expect(area).toBeLessThan(1_260_000);
  });

  it('finds the midpoint along the polyline, not an endpoint/vertex', () => {
    // Linha de 2 pontos: o meio fica entre as extremidades (não na ponta).
    const segment = [
      { lat: -7.958376, lon: -35.35194 },
      { lat: -7.958376, lon: -35.3523 },
    ];
    const mid = polylineMidpoint(segment);
    expect(mid).not.toBeNull();
    expect(mid!.lat).toBeCloseTo(-7.958376, 7);
    expect(mid!.lon).toBeCloseTo(-35.35212, 5);

    // Linha com 3 pontos: metade do percurso (2º trecho é maior).
    const path = [
      { lat: 0, lon: 0 },
      { lat: 0, lon: 0.01 },
      { lat: 0, lon: 0.03 },
    ];
    const pathMid = polylineMidpoint(path)!;
    expect(pathMid.lon).toBeCloseTo(0.015, 5);

    // Interpola altitude quando presente.
    const withAlt = polylineMidpoint([
      { lat: 0, lon: 0, alt: 10 },
      { lat: 0, lon: 0.01, alt: 30 },
    ])!;
    expect(withAlt.alt).toBeCloseTo(20, 5);

    // Casos degenerados.
    expect(polylineMidpoint([])).toBeNull();
    expect(polylineMidpoint([{ lat: 1, lon: 2 }])).toEqual({ lat: 1, lon: 2 });
    expect(
      polylineMidpoint([
        { lat: 1, lon: 2 },
        { lat: 1, lon: 2 },
      ])
    ).toEqual({ lat: 1, lon: 2 });
  });

  it('parses decimal and DMS coordinate inputs', () => {
    expect(parseCoordinatesInput('-23.5505, -46.6333')).toEqual({
      lat: -23.5505,
      lon: -46.6333,
    });
    const dms = parseCoordinatesInput('23°33\'00"S 46°38\'00"W');
    expect(dms).not.toBeNull();
    expect(dms!.lat).toBeCloseTo(-23.55, 2);
    expect(dms!.lon).toBeCloseTo(-46.6333, 2);
    expect(parseCoordinatesInput('999, 999')).toBeNull();
  });

  it('formats distance, area, and coordinates', () => {
    expect(formatDistance(450)).toBe('450.0 m');
    expect(formatDistance(2500)).toBe('2.50 km');
    expect(formatArea(500)).toBe('500.0 m²');
    expect(formatArea(25000)).toBe('2.50 ha');
    expect(formatCoordinates(-15.78, -47.92)).toContain('S');
    expect(formatCoordinates(-15.78, -47.92)).toContain('W');
  });
});
