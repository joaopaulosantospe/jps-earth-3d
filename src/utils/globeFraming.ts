/**
 * Enquadramento inicial do globo (posição "Início").
 *
 * O Cesium usa FOV de 60° na maior dimensão da viewport: em janelas largas
 * (width > height) esse ângulo é horizontal e o FOV vertical efetivo fica
 * menor conforme o aspecto aumenta. Por isso a altitude precisa ser calculada
 * a partir das dimensões reais do contêiner para que o globo ocupe sempre a
 * mesma fração da altura visível (como na imagem de referência).
 */

const WGS84_RADIUS_M = 6_378_137;
/** FOV padrão do Cesium (`Camera`): 60° na maior dimensão da viewport. */
export const CESIUM_DEFAULT_FOV_RAD = Math.PI / 3;
/** Fração da altura da viewport ocupada pelo diâmetro aparente do globo. */
export const HOME_GLOBE_HEIGHT_FRACTION = 0.9;

/**
 * Altitude da câmera (em metros, sobre o ponto central) necessária para que o
 * diâmetro aparente do globo ocupe `fraction` da altura da viewport.
 *
 * Geometria: a câmera fica a `R + h` do centro da esfera; o raio aparente do
 * limbo visto da câmera é `theta = asin(R / (R + h))`. A projeção em
 * perspectiva ocupa `tan(theta) / tan(fovy / 2)` da metade da altura.
 */
export function computeGlobeFramingAltitude(
  viewportWidth: number,
  viewportHeight: number,
  fraction: number = HOME_GLOBE_HEIGHT_FRACTION,
  fovRad: number = CESIUM_DEFAULT_FOV_RAD
): number {
  const width = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1;
  const height = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 1;
  const aspect = width / height;
  const tanHalfFov = Math.tan(fovRad / 2);
  // Em retrato (aspect <= 1) o FOV de 60° já é o vertical.
  const tanHalfFovY = aspect > 1 ? tanHalfFov / aspect : tanHalfFov;

  const safeFraction = Math.min(0.98, Math.max(0.1, fraction));
  const tanTheta = safeFraction * tanHalfFovY;
  const sinTheta = tanTheta / Math.sqrt(1 + tanTheta * tanTheta);

  return WGS84_RADIUS_M * (1 / sinTheta - 1);
}
