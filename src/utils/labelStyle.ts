import type { AppSettings, FeatureStyle, GeoFeature } from '@/types/geo';
import { normalizeMarkerColor } from '@/utils/markerIcons';
import { preserveOriginalMarkerStyle } from '@/utils/markerStyle';

/** Valores editáveis de tipografia de um rótulo independente no globo. */
export interface LabelStyleValue {
  fontFamily: string;
  fontSize: number;
  color: string;
}

export const LABEL_FONT_FAMILY_DEFAULT = 'Segoe UI, sans-serif';
export const LABEL_FONT_SIZE_MIN = 10;
export const LABEL_FONT_SIZE_MAX = 48;
export const LABEL_FONT_SIZE_DEFAULT = 18;
export const LABEL_TEXT_COLOR_DEFAULT = '#F1F3F5';

/** Paleta rápida de cores para rótulos independentes no globo. */
export const LABEL_TEXT_COLOR_PRESETS: Array<{ name: string; value: string }> = [
  { name: 'Branco', value: '#F1F3F5' },
  { name: 'Amarelo', value: '#FDE047' },
  { name: 'Ciano', value: '#67E8F9' },
  { name: 'Verde', value: '#86EFAC' },
  { name: 'Laranja', value: '#FDBA74' },
  { name: 'Vermelho', value: '#FCA5A5' },
  { name: 'Azul', value: '#93C5FD' },
  { name: 'Roxo', value: '#D8B4FE' },
  { name: 'Preto', value: '#111827' },
];

export const DEFAULT_LABEL_STYLE: LabelStyleValue = {
  fontFamily: LABEL_FONT_FAMILY_DEFAULT,
  fontSize: LABEL_FONT_SIZE_DEFAULT,
  color: LABEL_TEXT_COLOR_DEFAULT,
};

function parseHexRgb(color: string): [number, number, number] | null {
  const hex = color.trim().replace(/^#/, '');
  let r: number;
  let g: number;
  let b: number;
  if (hex.length === 3 || hex.length === 4) {
    r = parseInt(hex[0] + hex[0], 16);
    g = parseInt(hex[1] + hex[1], 16);
    b = parseInt(hex[2] + hex[2], 16);
  } else if (hex.length === 6 || hex.length === 8) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else {
    return null;
  }
  if (![r, g, b].every(Number.isFinite)) return null;
  return [r, g, b];
}

/**
 * Escolhe um contorno (preto ou branco) com contraste suficiente para o texto.
 * Usado no Cesium e na pré-visualização para manter a leitura sobre qualquer imagem.
 */
export function getLabelOutlineColor(color: string): string {
  const rgb = parseHexRgb(color);
  if (!rgb) return '#000000';
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45 ? '#000000' : '#FFFFFF';
}

export function clampLabelFontSize(size: number): number {
  if (!Number.isFinite(size)) return LABEL_FONT_SIZE_DEFAULT;
  return Math.min(
    LABEL_FONT_SIZE_MAX,
    Math.max(LABEL_FONT_SIZE_MIN, Math.round(size))
  );
}

export function labelStyleFromSettings(settings: AppSettings): LabelStyleValue {
  return {
    fontFamily: settings.labelFont || LABEL_FONT_FAMILY_DEFAULT,
    fontSize: clampLabelFontSize(settings.labelFontSize),
    color: normalizeMarkerColor(settings.labelColor, LABEL_TEXT_COLOR_DEFAULT),
  };
}

export function settingsPatchFromLabelStyle(
  patch: Partial<LabelStyleValue>
): Partial<AppSettings> {
  const next: Partial<AppSettings> = {};
  if (patch.fontFamily !== undefined) next.labelFont = patch.fontFamily;
  if (patch.fontSize !== undefined) next.labelFontSize = clampLabelFontSize(patch.fontSize);
  if (patch.color !== undefined) {
    next.labelColor = normalizeMarkerColor(patch.color, LABEL_TEXT_COLOR_DEFAULT);
  }
  return next;
}

export function labelStyleFromFeature(feature: GeoFeature): LabelStyleValue {
  const style = feature.style;
  return {
    fontFamily: style.fontFamily || LABEL_FONT_FAMILY_DEFAULT,
    fontSize: clampLabelFontSize(
      style.fontSize !== undefined
        ? style.fontSize
        : style.labelScale !== undefined
        ? 16 * style.labelScale
        : LABEL_FONT_SIZE_DEFAULT
    ),
    color: normalizeMarkerColor(
      style.labelColor || style.color,
      LABEL_TEXT_COLOR_DEFAULT
    ),
  };
}

export function featureStylePatchFromLabelStyle(
  style: FeatureStyle,
  patch: Partial<LabelStyleValue>
): FeatureStyle {
  // Guarda o estilo original antes da primeira edição (fonte, tamanho, cor),
  // permitindo "Voltar ao original" pelo menu de contexto.
  const next: FeatureStyle = { ...preserveOriginalMarkerStyle(style) };
  if (patch.fontFamily !== undefined) next.fontFamily = patch.fontFamily;
  if (patch.fontSize !== undefined) next.fontSize = clampLabelFontSize(patch.fontSize);
  if (patch.color !== undefined) {
    const normalized = normalizeMarkerColor(patch.color, LABEL_TEXT_COLOR_DEFAULT);
    next.labelColor = normalized;
    next.color = normalized;
  }
  next.showLabel = true;
  return next;
}

/** Cria o estilo inicial de um novo rótulo independente a partir dos padrões do usuário. */
export function buildNewLabelStyle(settings: AppSettings): FeatureStyle {
  const value = labelStyleFromSettings(settings);
  return {
    color: value.color,
    width: 1,
    fillOpacity: 0,
    fontFamily: value.fontFamily,
    fontSize: value.fontSize,
    labelColor: value.color,
    showLabel: true,
  };
}

/** Converte um rótulo existente para o estilo padrão atual, mantendo posição e texto. */
export function applyDefaultLabelStyle(
  feature: GeoFeature,
  settings: AppSettings
): GeoFeature {
  const defaults = labelStyleFromSettings(settings);
  return {
    ...feature,
    style: {
      // Mantém o snapshot original para desfazer a aplicação do padrão.
      ...preserveOriginalMarkerStyle(feature.style),
      color: defaults.color,
      labelColor: defaults.color,
      fontFamily: defaults.fontFamily,
      fontSize: defaults.fontSize,
      showLabel: true,
    },
  };
}
