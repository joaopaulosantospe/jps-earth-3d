import type { FeatureStyle, FeatureType, GeoFeature } from '@/types/geo';
import { normalizeMarkerColor } from '@/utils/markerIcons';
import {
  clampLabelFontSize,
  type LabelStyleValue,
} from '@/utils/labelStyle';
import {
  hasOriginalMarkerStyle,
  preserveOriginalMarkerStyle,
  restoreOriginalMarkerStyle,
} from '@/utils/markerStyle';

/** Tipos tratados como marcadores (alfinetes) na edição em lote. */
export const MARKER_FEATURE_TYPES: FeatureType[] = ['marker', 'point'];

export function isMarkerFeature(feature: GeoFeature): boolean {
  return MARKER_FEATURE_TYPES.includes(feature.feature_type);
}

/** Todas as feições pertencentes a uma camada. */
export function featuresInLayer(features: GeoFeature[], layerId: string): GeoFeature[] {
  return features.filter((f) => f.layer_id === layerId);
}

/** Marcadores pertencentes a uma camada. */
export function markersInLayer(features: GeoFeature[], layerId: string): GeoFeature[] {
  return features.filter((f) => f.layer_id === layerId && isMarkerFeature(f));
}

/** Edição em lote de tipografia/visibilidade dos rótulos de uma camada. */
export interface LayerLabelStylePatch extends Partial<LabelStyleValue> {
  /** Exibir (true) ou ocultar (false) os rótulos de todos os itens da camada. */
  showLabel?: boolean;
}

/**
 * Aplica uma transformação de estilo a todos os marcadores de uma camada.
 * Retorna as feições atualizadas (com `updated_at` renovado), preservando
 * geometria, nome, descrição e demais metadados de cada marcador.
 */
export function applyStyleToLayerMarkers(
  features: GeoFeature[],
  layerId: string,
  patchStyle: (style: FeatureStyle) => FeatureStyle,
  updatedAt: string = new Date().toISOString()
): GeoFeature[] {
  return markersInLayer(features, layerId).map((feature) => ({
    ...feature,
    // Guarda o estilo original antes da primeira edição, para permitir desfazer.
    style: patchStyle(preserveOriginalMarkerStyle(feature.style)),
    updated_at: updatedAt,
  }));
}

/**
 * Restaura o estilo original dos marcadores alterados de uma camada. Somente
 * marcadores com snapshot original são retornados; os demais não são tocados.
 */
export function restoreOriginalMarkersInLayer(
  features: GeoFeature[],
  layerId: string,
  updatedAt: string = new Date().toISOString()
): GeoFeature[] {
  return markersInLayer(features, layerId)
    .filter((feature) => hasOriginalMarkerStyle(feature.style))
    .map((feature) => ({
      ...feature,
      style: restoreOriginalMarkerStyle(feature.style),
      updated_at: updatedAt,
    }));
}

/**
 * Altera a fonte de todos os textos/rótulos de uma camada (marcadores, rótulos
 * independentes, linhas, rotas e polígonos). Preserva cores e geometria.
 */
export function applyFontToLayer(
  features: GeoFeature[],
  layerId: string,
  fontFamily: string,
  updatedAt: string = new Date().toISOString()
): GeoFeature[] {
  const family = fontFamily.trim();
  if (!family) return [];
  return featuresInLayer(features, layerId).map((feature) => ({
    ...feature,
    // Guarda o estilo original antes da primeira edição (qualquer tipo de
    // feição), permitindo desfazer a mudança de fonte pelo menu de contexto.
    style: {
      ...preserveOriginalMarkerStyle(feature.style),
      fontFamily: family,
    },
    updated_at: updatedAt,
  }));
}

/**
 * Altera fonte, tamanho, cor e visibilidade dos rótulos de todos os itens de
 * uma camada. A cor do rótulo é aplicada em `labelColor`; apenas rótulos
 * independentes (`feature_type === 'label'`) também têm `color` ajustado, para
 * não recolorir marcadores, linhas ou polígonos.
 */
export function applyLabelStyleToLayer(
  features: GeoFeature[],
  layerId: string,
  patch: LayerLabelStylePatch,
  updatedAt: string = new Date().toISOString()
): GeoFeature[] {
  return featuresInLayer(features, layerId).map((feature) => {
    // Guarda o estilo original antes da primeira edição (fonte, tamanho, cor
    // e visibilidade), permitindo desfazer pelo menu de contexto.
    const style: FeatureStyle = { ...preserveOriginalMarkerStyle(feature.style) };

    if (patch.fontFamily !== undefined) {
      style.fontFamily = patch.fontFamily;
    }
    if (patch.fontSize !== undefined) {
      const size = clampLabelFontSize(patch.fontSize);
      style.fontSize = size;
      style.labelScale = size / 16;
    }
    if (patch.color !== undefined) {
      const color = normalizeMarkerColor(patch.color, '#F1F3F5');
      style.labelColor = color;
      if (feature.feature_type === 'label') {
        style.color = color;
      }
    }
    if (patch.showLabel !== undefined) {
      style.showLabel = patch.showLabel;
    }

    return { ...feature, style, updated_at: updatedAt };
  });
}
