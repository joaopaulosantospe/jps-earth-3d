import type { AppSettings, FeatureStyle, GeoFeature } from '@/types/geo';
import {
  DEFAULT_MARKER_ICON_ID,
  getMarkerIconDef,
  normalizeMarkerColor,
} from '@/utils/markerIcons';

/** Valores editáveis de aparência de um marcador (modelo, cor, tamanho e rótulo). */
export interface MarkerStyleValue {
  /** ID de um modelo interno. Vazio quando o marcador usa imagem personalizada. */
  iconId: string;
  color: string;
  scale: number;
  showLabel: boolean;
  fontFamily: string;
  fontSize: number;
  labelColor: string;
}

export const MARKER_SCALE_MIN = 0.6;
export const MARKER_SCALE_MAX = 2.5;
export const MARKER_SCALE_STEP = 0.05;
export const MARKER_LABEL_SIZE_MIN = 9;
export const MARKER_LABEL_SIZE_MAX = 28;

export const DEFAULT_MARKER_FONT_FAMILY = 'Segoe UI, sans-serif';
export const DEFAULT_MARKER_LABEL_COLOR = '#F1F3F5';
export const DEFAULT_MARKER_COLOR = '#38BDF8';

export const DEFAULT_MARKER_STYLE: MarkerStyleValue = {
  iconId: DEFAULT_MARKER_ICON_ID,
  color: DEFAULT_MARKER_COLOR,
  scale: 1.25,
  showLabel: true,
  fontFamily: DEFAULT_MARKER_FONT_FAMILY,
  fontSize: 12,
  labelColor: DEFAULT_MARKER_LABEL_COLOR,
};

/** Paleta rápida inspirada nos alfinetes do Google Earth. */
export const MARKER_COLOR_PRESETS: Array<{ name: string; value: string }> = [
  { name: 'Azul', value: '#38BDF8' },
  { name: 'Vermelho', value: '#EA4335' },
  { name: 'Laranja', value: '#FB8C00' },
  { name: 'Amarelo', value: '#FBBC05' },
  { name: 'Verde', value: '#34A853' },
  { name: 'Ciano', value: '#22D3EE' },
  { name: 'Roxo', value: '#A855F7' },
  { name: 'Rosa', value: '#EC4899' },
  { name: 'Branco', value: '#F8FAFC' },
  { name: 'Cinza', value: '#94A3B8' },
];

export const MARKER_LABEL_COLOR_PRESETS: Array<{ name: string; value: string }> = [
  { name: 'Branco', value: '#F1F3F5' },
  { name: 'Ciano', value: '#67E8F9' },
  { name: 'Amarelo', value: '#FDE047' },
  { name: 'Verde', value: '#86EFAC' },
  { name: 'Laranja', value: '#FDBA74' },
  { name: 'Vermelho', value: '#FCA5A5' },
];

export function clampMarkerScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_MARKER_STYLE.scale;
  return Math.min(MARKER_SCALE_MAX, Math.max(MARKER_SCALE_MIN, Math.round(scale * 100) / 100));
}

export function clampMarkerFontSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_MARKER_STYLE.fontSize;
  return Math.min(
    MARKER_LABEL_SIZE_MAX,
    Math.max(MARKER_LABEL_SIZE_MIN, Math.round(size))
  );
}

export function markerStyleFromSettings(settings: AppSettings): MarkerStyleValue {
  const iconDef = getMarkerIconDef(settings.markerIconId);
  return {
    iconId: iconDef.id,
    color: normalizeMarkerColor(settings.markerColor, DEFAULT_MARKER_COLOR),
    scale: clampMarkerScale(settings.markerIconScale),
    showLabel: settings.markerShowLabel !== false,
    fontFamily: settings.markerLabelFont || DEFAULT_MARKER_FONT_FAMILY,
    fontSize: clampMarkerFontSize(settings.markerLabelSize),
    labelColor: normalizeMarkerColor(settings.markerLabelColor, DEFAULT_MARKER_LABEL_COLOR),
  };
}

export function settingsPatchFromMarkerStyle(
  patch: Partial<MarkerStyleValue>
): Partial<AppSettings> {
  const next: Partial<AppSettings> = {};
  if (patch.iconId !== undefined) next.markerIconId = patch.iconId;
  if (patch.color !== undefined) next.markerColor = normalizeMarkerColor(patch.color);
  if (patch.scale !== undefined) next.markerIconScale = clampMarkerScale(patch.scale);
  if (patch.showLabel !== undefined) next.markerShowLabel = patch.showLabel;
  if (patch.fontFamily !== undefined) next.markerLabelFont = patch.fontFamily;
  if (patch.fontSize !== undefined) next.markerLabelSize = clampMarkerFontSize(patch.fontSize);
  if (patch.labelColor !== undefined) {
    next.markerLabelColor = normalizeMarkerColor(
      patch.labelColor,
      DEFAULT_MARKER_LABEL_COLOR
    );
  }
  return next;
}

export function markerStyleFromFeature(feature: GeoFeature): MarkerStyleValue {
  const style = feature.style;
  const hasCustomIcon = Boolean(style.iconUrl || style.iconRef);
  const iconId = hasCustomIcon
    ? ''
    : getMarkerIconDef(style.iconId ?? DEFAULT_MARKER_ICON_ID).id;
  const fontSize =
    style.fontSize !== undefined
      ? clampMarkerFontSize(style.fontSize)
      : clampMarkerFontSize(11 * (style.labelScale ?? 0.9));
  return {
    iconId,
    color: normalizeMarkerColor(style.color, DEFAULT_MARKER_COLOR),
    scale: clampMarkerScale(style.iconScale ?? 1),
    showLabel: style.showLabel !== false,
    fontFamily: style.fontFamily || DEFAULT_MARKER_FONT_FAMILY,
    fontSize,
    labelColor: normalizeMarkerColor(style.labelColor, DEFAULT_MARKER_LABEL_COLOR),
  };
}

/** Remove o snapshot interno de estilo original (evita aninhamento). */
export function stripOriginalMarkerStyle(style: FeatureStyle): FeatureStyle {
  const { originalStyle: _originalStyle, ...rest } = style;
  return { ...rest };
}

/**
 * Preserva o estilo original antes da primeira alteração de um marcador.
 * Idempotente: edições subsequentes mantêm o snapshot capturado inicialmente.
 */
export function preserveOriginalMarkerStyle(style: FeatureStyle): FeatureStyle {
  if (style.originalStyle) return style;
  return { ...style, originalStyle: stripOriginalMarkerStyle(style) };
}

/** Indica se o marcador possui um estilo original guardado para restauração. */
export function hasOriginalMarkerStyle(style: FeatureStyle | null | undefined): boolean {
  return Boolean(style?.originalStyle);
}

/**
 * Restaura o estilo original capturado antes da primeira edição. Sem snapshot,
 * devolve o próprio estilo sem alterações.
 */
export function restoreOriginalMarkerStyle(style: FeatureStyle): FeatureStyle {
  if (!style.originalStyle) return style;
  return stripOriginalMarkerStyle(style.originalStyle);
}

export function featureStylePatchFromMarkerStyle(
  style: FeatureStyle,
  patch: Partial<MarkerStyleValue>
): FeatureStyle {
  const next: FeatureStyle = { ...preserveOriginalMarkerStyle(style) };
  if (patch.iconId !== undefined) {
    next.iconId = patch.iconId;
    // Ao escolher um modelo interno, deixa de usar imagem personalizada/importada.
    next.iconUrl = undefined;
    next.iconRef = undefined;
    next.iconHotSpotX = undefined;
    next.iconHotSpotY = undefined;
    next.iconHotSpotXUnits = undefined;
    next.iconHotSpotYUnits = undefined;
  }
  if (patch.color !== undefined) next.color = normalizeMarkerColor(patch.color);
  if (patch.scale !== undefined) next.iconScale = clampMarkerScale(patch.scale);
  if (patch.showLabel !== undefined) next.showLabel = patch.showLabel;
  if (patch.fontFamily !== undefined) next.fontFamily = patch.fontFamily;
  if (patch.fontSize !== undefined) next.fontSize = clampMarkerFontSize(patch.fontSize);
  if (patch.labelColor !== undefined) {
    next.labelColor = normalizeMarkerColor(patch.labelColor, DEFAULT_MARKER_LABEL_COLOR);
  }
  return next;
}

/** Aplica ou remove uma imagem personalizada (URL ou data URL) de um marcador. */
export function applyCustomMarkerIcon(
  style: FeatureStyle,
  iconUrl: string | undefined
): FeatureStyle {
  const next: FeatureStyle = { ...preserveOriginalMarkerStyle(style) };
  next.iconRef = undefined;
  next.iconHotSpotX = undefined;
  next.iconHotSpotY = undefined;
  next.iconHotSpotXUnits = undefined;
  next.iconHotSpotYUnits = undefined;
  if (iconUrl) {
    next.iconUrl = iconUrl;
    next.iconId = undefined;
  } else {
    next.iconUrl = undefined;
    next.iconId = getMarkerIconDef(style.iconId ?? DEFAULT_MARKER_ICON_ID).id;
  }
  return next;
}

/** Cria o estilo inicial de um novo marcador a partir dos padrões do usuário. */
export function buildNewMarkerStyle(settings: AppSettings): FeatureStyle {
  const value = markerStyleFromSettings(settings);
  return {
    color: value.color,
    width: 10,
    fillOpacity: 0.28,
    iconId: value.iconId,
    iconScale: value.scale,
    showLabel: value.showLabel,
    fontFamily: value.fontFamily,
    fontSize: value.fontSize,
    labelColor: value.labelColor,
  };
}

/** Converte um marcador existente para o estilo padrão atual (mantendo geometria/metadados). */
export function applyDefaultMarkerStyle(
  feature: GeoFeature,
  settings: AppSettings
): GeoFeature {
  const defaults = markerStyleFromSettings(settings);
  return {
    ...feature,
    style: {
      ...preserveOriginalMarkerStyle(feature.style),
      color: defaults.color,
      iconId: defaults.iconId,
      iconScale: defaults.scale,
      iconUrl: undefined,
      iconRef: undefined,
      iconHotSpotX: undefined,
      iconHotSpotY: undefined,
      iconHotSpotXUnits: undefined,
      iconHotSpotYUnits: undefined,
      showLabel: defaults.showLabel,
      fontFamily: defaults.fontFamily,
      fontSize: defaults.fontSize,
      labelColor: defaults.labelColor,
    },
  };
}
