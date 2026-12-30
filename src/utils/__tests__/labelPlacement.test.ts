import { describe, expect, it } from 'vitest';
import {
  buildMarkerIndex,
  getLineLabelPlacement,
  isNearMarker,
  LINE_LABEL_MARKER_CLEARANCE_M,
} from '@/utils/labelPlacement';

describe('labelPlacement', () => {
  const pole = { lat: -7.958376, lon: -35.35194 };
  const nextPole = { lat: -7.9581, lon: -35.3523 };

  it('places a 2-point line label at mid-span instead of on the pole endpoint', () => {
    const markers = buildMarkerIndex([pole, nextPole]);
    const placement = getLineLabelPlacement([pole, nextPole], markers);
    expect(placement).not.toBeNull();
    expect(placement!.collidesWithMarker).toBe(false);
    expect(placement!.anchor.lat).not.toBeCloseTo(pole.lat, 4);
    expect(placement!.anchor.lon).not.toBeCloseTo(pole.lon, 4);
    expect(placement!.anchor.lon).toBeCloseTo((pole.lon + nextPole.lon) / 2, 5);
  });

  it('flags a line label that would land on a marker (degenerate/short spans)', () => {
    const markers = buildMarkerIndex([pole]);
    const zeroLength = getLineLabelPlacement([pole, pole], markers)!;
    expect(zeroLength.collidesWithMarker).toBe(true);

    // Linha muito curta: o meio fica a menos de 2,5 m de um marcador.
    const shortLine = getLineLabelPlacement(
      [
        pole,
        { lat: pole.lat, lon: pole.lon + 0.0000003 },
      ],
      markers
    )!;
    expect(shortLine.collidesWithMarker).toBe(true);

    // Linha longa: o meio fica longe do marcador.
    const longLine = getLineLabelPlacement(
      [
        pole,
        { lat: pole.lat, lon: pole.lon + 0.0006 },
      ],
      markers
    )!;
    expect(longLine.collidesWithMarker).toBe(false);
  });

  it('does not flag markers across grid cell boundaries', () => {
    const marker = { lat: -7.958, lon: -35.3519999 };
    const index = buildMarkerIndex([marker]);
    expect(isNearMarker(index, { lat: -7.9580001, lon: -35.3520001 })).toBe(true);
    expect(isNearMarker(index, { lat: -7.959, lon: -35.36 })).toBe(false);
    expect(isNearMarker(buildMarkerIndex([]), marker)).toBe(false);
    expect(LINE_LABEL_MARKER_CLEARANCE_M).toBeGreaterThan(0);
  });
});
