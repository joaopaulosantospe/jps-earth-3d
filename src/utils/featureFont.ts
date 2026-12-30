import type { GeoFeature } from '@/types/geo';
import {
  LABEL_FONT_SIZE_MAX,
  LABEL_FONT_SIZE_MIN,
  clampLabelFontSize,
  labelStyleFromFeature,
} from '@/utils/labelStyle';
import {
  MARKER_LABEL_SIZE_MAX,
  MARKER_LABEL_SIZE_MIN,
  clampMarkerFontSize,
  markerStyleFromFeature,
  preserveOriginalMarkerStyle,
} from '@/utils/markerStyle';

/** Rótulos independentes usam a própria faixa de tamanho (10–48 px). */
function usesLabelFontRange(feature: GeoFeature): boolean {
  return feature.feature_type === 'label';
}

/** Menor tamanho de fonte aceito para a feição (limite do globo). */
export function featureFontSizeMin(feature: GeoFeature): number {
  return usesLabelFontRange(feature) ? LABEL_FONT_SIZE_MIN : MARKER_LABEL_SIZE_MIN;
}

/** Maior tamanho de fonte aceito para a feição (limite do globo). */
export function featureFontSizeMax(feature: GeoFeature): number {
  return usesLabelFontRange(feature) ? LABEL_FONT_SIZE_MAX : MARKER_LABEL_SIZE_MAX;
}

/** Tamanho atual da fonte do rótulo, calculado como o globo renderiza. */
export function getFeatureFontSize(feature: GeoFeature): number {
  const style = feature.style;
  if (usesLabelFontRange(feature)) return labelStyleFromFeature(feature).fontSize;
  if (feature.feature_type === 'marker' || feature.feature_type === 'point') {
    return markerStyleFromFeature(feature).fontSize;
  }
  // Linhas, rotas e polígonos: mesmo cálculo do rótulo no globo (9–28 px).
  return clampMarkerFontSize(style.fontSize ?? 11 * (style.labelScale ?? 1));
}

/**
 * Aumenta (`delta` positivo) ou diminui (`delta` negativo) o tamanho da fonte
 * do rótulo da feição em pixels. O estilo original é guardado antes da primeira
 * alteração para permitir "Voltar ao original". Nos limites, devolve a própria
 * feição sem mudanças.
 */
export function adjustFeatureFontSize(feature: GeoFeature, delta: number): GeoFeature {
  if (!Number.isFinite(delta) || delta === 0) return feature;
  const current = getFeatureFontSize(feature);
  const next = usesLabelFontRange(feature)
    ? clampLabelFontSize(current + delta)
    : clampMarkerFontSize(current + delta);
  if (next === current) return feature;
  return {
    ...feature,
    style: { ...preserveOriginalMarkerStyle(feature.style), fontSize: next },
  };
}
