import { describe, expect, it } from 'vitest';
import {
  CESIUM_DEFAULT_FOV_RAD,
  HOME_GLOBE_HEIGHT_FRACTION,
  computeGlobeFramingAltitude,
} from '@/utils/globeFraming';

const WGS84_RADIUS_M = 6_378_137;

/** Fração da altura da viewport ocupada pelo globo para uma dada altitude. */
function projectedHeightFraction(
  altitude: number,
  width: number,
  height: number,
  fovRad = CESIUM_DEFAULT_FOV_RAD
): number {
  const aspect = width / height;
  const tanHalfFov = Math.tan(fovRad / 2);
  const tanHalfFovY = aspect > 1 ? tanHalfFov / aspect : tanHalfFov;
  const sinTheta = WGS84_RADIUS_M / (WGS84_RADIUS_M + altitude);
  const tanTheta = sinTheta / Math.sqrt(1 - sinTheta * sinTheta);
  return tanTheta / tanHalfFovY;
}

describe('globe framing', () => {
  it('frames the globe at 90% of viewport height on a 1536x768 (2:1) viewport', () => {
    const altitude = computeGlobeFramingAltitude(1536, 768);
    // ~18.990 km acima da superfície (o dobro do antigo HOME_ALT de 9.500 km).
    expect(altitude).toBeGreaterThan(18_900_000);
    expect(altitude).toBeLessThan(19_100_000);
    expect(projectedHeightFraction(altitude, 1536, 768)).toBeCloseTo(
      HOME_GLOBE_HEIGHT_FRACTION,
      4
    );
  });

  it('keeps the same proportional size across landscape, square and portrait viewports', () => {
    const viewports: Array<[number, number]> = [
      [1920, 1080],
      [1366, 768],
      [1280, 720],
      [1000, 1000],
      [800, 1200],
      [600, 1400],
    ];
    for (const [width, height] of viewports) {
      const altitude = computeGlobeFramingAltitude(width, height);
      expect(altitude).toBeGreaterThan(0);
      expect(projectedHeightFraction(altitude, width, height)).toBeCloseTo(
        HOME_GLOBE_HEIGHT_FRACTION,
        4
      );
    }
  });

  it('backs the camera off further for wider viewports', () => {
    const wide = computeGlobeFramingAltitude(2000, 800);
    const standard = computeGlobeFramingAltitude(1600, 900);
    const square = computeGlobeFramingAltitude(1000, 1000);
    expect(wide).toBeGreaterThan(standard);
    expect(standard).toBeGreaterThan(square);
  });

  it('falls back safely for invalid dimensions', () => {
    const altitude = computeGlobeFramingAltitude(0, 0);
    expect(Number.isFinite(altitude)).toBe(true);
    expect(altitude).toBeGreaterThan(0);
  });
});
