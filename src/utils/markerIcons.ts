export type MarkerIconCategoryId =
  | 'basic'
  | 'shapes'
  | 'navigation'
  | 'places'
  | 'services';

export interface MarkerIconCategory {
  id: MarkerIconCategoryId;
  label: string;
}

export interface MarkerIconDef {
  id: string;
  label: string;
  category: MarkerIconCategoryId;
  /** SVG inner elements using currentColor / fill */
  svgBody: string;
  /** Anchor horizontal em fração (0 = esquerda, 0.5 = centro, 1 = direita). */
  hotspotX?: number;
  /** Anchor vertical em fração (0 = topo, 0.5 = centro, 1 = base). */
  hotspotY?: number;
}

export const MARKER_ICON_CATEGORIES: MarkerIconCategory[] = [
  { id: 'basic', label: 'Básicos' },
  { id: 'shapes', label: 'Formas' },
  { id: 'navigation', label: 'Navegação' },
  { id: 'places', label: 'Locais' },
  { id: 'services', label: 'Serviços' },
];

export const MARKER_FONT_FAMILIES: Array<{ value: string; label: string }> = [
  { value: 'Segoe UI, sans-serif', label: 'Segoe UI (Padrão)' },
  { value: 'Arial, sans-serif', label: 'Arial' },
  { value: 'Inter, sans-serif', label: 'Inter' },
  { value: 'Georgia, serif', label: 'Georgia (Serifada)' },
  { value: 'Consolas, monospace', label: 'Consolas (Monoespaçada)' },
  { value: 'Trebuchet MS, sans-serif', label: 'Trebuchet MS' },
  { value: 'Verdana, sans-serif', label: 'Verdana' },
  { value: 'Times New Roman, serif', label: 'Times New Roman (Serifada)' },
];

export const DEFAULT_MARKER_ICON_ID = 'pin';

/**
 * Biblioteca de modelos de marcadores no estilo Google Earth.
 * Cada SVG usa viewBox 32x32, com "COLOR" substituído pela cor escolhida.
 */
export const MARKER_ICONS: MarkerIconDef[] = [
  // ── Básicos ──────────────────────────────────────────────────────────────
  {
    id: 'pin',
    label: 'Alfinete',
    category: 'basic',
    hotspotX: 0.5,
    hotspotY: 0.95,
    svgBody:
      '<path d="M16 2C10.48 2 6 6.48 6 12c0 7.5 10 18 10 18s10-10.5 10-18c0-5.52-4.48-10-10-10zm0 13.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>',
  },
  {
    id: 'dot',
    label: 'Círculo',
    category: 'basic',
    svgBody:
      '<circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="4" fill="#fff"/>',
  },
  {
    id: 'target',
    label: 'Alvo',
    category: 'basic',
    svgBody:
      '<circle cx="16" cy="16" r="12" fill="none" stroke="COLOR" stroke-width="3"/><circle cx="16" cy="16" r="7" fill="none" stroke="COLOR" stroke-width="2.5"/><circle cx="16" cy="16" r="3"/>',
  },
  {
    id: 'star',
    label: 'Estrela',
    category: 'basic',
    svgBody:
      '<polygon points="16,2 20.2,11.2 30,12.2 22.6,18.9 24.6,28.8 16,23.8 7.4,28.8 9.4,18.9 2,12.2 11.8,11.2"/>',
  },
  {
    id: 'flag',
    label: 'Bandeira',
    category: 'basic',
    hotspotX: 0.5,
    hotspotY: 0.95,
    svgBody:
      '<rect x="15" y="3" width="3" height="26" rx="1.5"/><path d="M18 5h12l-3.5 5.5L30 16H18z"/>',
  },
  {
    id: 'heart',
    label: 'Coração',
    category: 'basic',
    svgBody:
      '<path d="M16 28S4 20.5 4 11.5C4 7.4 7.2 4.5 10.8 4.5c2.2 0 4.1 1.1 5.2 2.8 1.1-1.7 3-2.8 5.2-2.8C24.8 4.5 28 7.4 28 11.5 28 20.5 16 28 16 28z"/>',
  },
  {
    id: 'check',
    label: 'Confirmado',
    category: 'basic',
    svgBody:
      '<circle cx="16" cy="16" r="13"/><path d="M9.5 16.5l4.3 4.1 8.7-9.2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'close',
    label: 'Cancelado',
    category: 'basic',
    svgBody:
      '<circle cx="16" cy="16" r="13"/><path d="M11 11l10 10M21 11L11 21" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  },
  {
    id: 'plus',
    label: 'Adicionar',
    category: 'basic',
    svgBody:
      '<circle cx="16" cy="16" r="13"/><path d="M16 9v14M9 16h14" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>',
  },
  {
    id: 'info',
    label: 'Informação',
    category: 'basic',
    svgBody:
      '<circle cx="16" cy="16" r="13"/><rect x="14.5" y="13" width="3" height="10" rx="1" fill="#fff"/><circle cx="16" cy="9.5" r="1.8" fill="#fff"/>',
  },
  {
    id: 'warning',
    label: 'Alerta',
    category: 'basic',
    svgBody:
      '<path d="M16 3L30 28H2L16 3z"/><rect x="14.5" y="11" width="3" height="9" rx="1.5" fill="#fff"/><circle cx="16" cy="23.5" r="1.7" fill="#fff"/>',
  },

  // ── Formas ───────────────────────────────────────────────────────────────
  {
    id: 'square',
    label: 'Quadrado',
    category: 'shapes',
    svgBody: '<rect x="6" y="6" width="20" height="20" rx="2"/>',
  },
  {
    id: 'ring',
    label: 'Anel',
    category: 'shapes',
    svgBody:
      '<circle cx="16" cy="16" r="11.5" fill="none" stroke="COLOR" stroke-width="4.5"/>',
  },
  {
    id: 'diamond',
    label: 'Losango',
    category: 'shapes',
    svgBody: '<polygon points="16,3 29,16 16,29 3,16"/>',
  },
  {
    id: 'triangle',
    label: 'Triângulo',
    category: 'shapes',
    svgBody: '<polygon points="16,4 29,27 3,27"/>',
  },
  {
    id: 'hexagon',
    label: 'Hexágono',
    category: 'shapes',
    svgBody: '<polygon points="16,3 27.3,9.5 27.3,22.5 16,29 4.7,22.5 4.7,9.5"/>',
  },
  {
    id: 'pentagon',
    label: 'Pentágono',
    category: 'shapes',
    svgBody: '<polygon points="16,3 28.4,12.2 23.6,26.8 8.4,26.8 3.6,12.2"/>',
  },
  {
    id: 'octagon',
    label: 'Octógono',
    category: 'shapes',
    svgBody:
      '<polygon points="11,4 21,4 28,11 28,21 21,28 11,28 4,21 4,11"/>',
  },

  // ── Navegação ────────────────────────────────────────────────────────────
  {
    id: 'navigation',
    label: 'Seta de Navegação',
    category: 'navigation',
    svgBody: '<polygon points="16,2 28,29 16,23 4,29"/>',
  },
  {
    id: 'arrow-up',
    label: 'Seta para Cima',
    category: 'navigation',
    svgBody:
      '<polygon points="16,3 29,17 21,17 21,29 11,29 11,17 3,17"/>',
  },
  {
    id: 'arrow-down',
    label: 'Seta para Baixo',
    category: 'navigation',
    svgBody:
      '<polygon points="16,29 3,15 11,15 11,3 21,3 21,15 29,15"/>',
  },
  {
    id: 'arrow-left',
    label: 'Seta para Esquerda',
    category: 'navigation',
    svgBody:
      '<polygon points="3,16 17,3 17,11 29,11 29,21 17,21 17,29"/>',
  },
  {
    id: 'arrow-right',
    label: 'Seta para Direita',
    category: 'navigation',
    svgBody:
      '<polygon points="29,16 15,3 15,11 3,11 3,21 15,21 15,29"/>',
  },
  {
    id: 'route',
    label: 'Rota',
    category: 'navigation',
    svgBody:
      '<path d="M8 24C16 24 12 9 24 8" fill="none" stroke="COLOR" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 5"/><circle cx="7.5" cy="24.5" r="4"/><circle cx="24.5" cy="7.5" r="4"/>',
  },
  {
    id: 'compass',
    label: 'Bússola',
    category: 'navigation',
    svgBody:
      '<circle cx="16" cy="16" r="12.5" fill="none" stroke="COLOR" stroke-width="2.6"/><polygon points="16,5 21,16 11,16"/><polygon points="16,27 21,16 11,16" fill="#fff"/>',
  },
  {
    id: 'anchor',
    label: 'Porto / Âncora',
    category: 'navigation',
    svgBody:
      '<circle cx="16" cy="6.5" r="3" fill="none" stroke="COLOR" stroke-width="2.6"/><path d="M16 9.5V28M10.5 14h11M5 19c0 5.5 4.9 9 11 9s11-3.5 11-9" fill="none" stroke="COLOR" stroke-width="3" stroke-linecap="round"/><path d="M2.5 18.5L5 22l4-2.5M29.5 18.5L27 22l-4-2.5" fill="none" stroke="COLOR" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'plane',
    label: 'Aeroporto / Avião',
    category: 'navigation',
    svgBody:
      '<path d="M16 2l3 9 10 5v3l-10-2-2 8 4 3v2l-5-1.5L11 30v-2l4-3-2-8-10 2v-3l10-5 3-9z" stroke-linejoin="round"/>',
  },

  // ── Locais ───────────────────────────────────────────────────────────────
  {
    id: 'building',
    label: 'Prédio / Local',
    category: 'places',
    svgBody:
      '<path d="M6 28V6h12v6h8v16H6z"/><g fill="#fff"><rect x="9" y="9" width="2.8" height="2.8"/><rect x="13.2" y="9" width="2.8" height="2.8"/><rect x="9" y="14" width="2.8" height="2.8"/><rect x="13.2" y="14" width="2.8" height="2.8"/><rect x="9" y="19" width="2.8" height="2.8"/><rect x="13.2" y="19" width="2.8" height="2.8"/><rect x="20" y="15" width="2.8" height="2.8"/><rect x="20" y="20" width="2.8" height="2.8"/></g><rect x="12" y="23.5" width="4" height="4.5" fill="#fff"/>',
  },
  {
    id: 'house',
    label: 'Casa',
    category: 'places',
    svgBody:
      '<path d="M16 3.5L3 15h4v13h7v-8h4v8h7V15h4L16 3.5z" stroke-linejoin="round"/>',
  },
  {
    id: 'tree',
    label: 'Parque / Árvore',
    category: 'places',
    svgBody:
      '<polygon points="16,3 25,15 20,15 26,23 6,23 12,15 7,15"/><rect x="14" y="23" width="4" height="6"/>',
  },
  {
    id: 'mountain',
    label: 'Montanha',
    category: 'places',
    svgBody:
      '<polygon points="1,28 12,7 19,18 23,11 31,28" stroke-linejoin="round"/><polygon points="12,7 15.8,14 12.8,15.5 10.1,13" fill="#fff"/>',
  },
  {
    id: 'water',
    label: 'Água / Nascente',
    category: 'places',
    svgBody:
      '<path d="M16 3c-4.5 6-9 10.5-9 15.5C7 23.8 11 28 16 28s9-4.2 9-9.5C25 13.5 20.5 9 16 3z"/><path d="M11.5 18.5c1 1.8 2.7 2.7 4.5 2.7s3.5-.9 4.5-2.7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
  },
  {
    id: 'camp',
    label: 'Acampamento',
    category: 'places',
    svgBody:
      '<polygon points="16,4 30,28 2,28" stroke-linejoin="round"/><polygon points="16,14 21.5,28 10.5,28" fill="#fff"/>',
  },
  {
    id: 'camera',
    label: 'Foto / Câmera',
    category: 'places',
    svgBody:
      '<path d="M5 10h4l2-3h10l2 3h4a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V12a2 2 0 0 1 2-2zm11 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z"/>',
  },
  {
    id: 'sun',
    label: 'Clima / Sol',
    category: 'places',
    svgBody:
      '<circle cx="16" cy="16" r="6.2"/><g fill="none" stroke="COLOR" stroke-width="2.6" stroke-linecap="round"><path d="M16 2v4M16 26v4M2 16h4M26 16h4M6.1 6.1l2.8 2.8M23.1 23.1l2.8 2.8M25.9 6.1l-2.8 2.8M8.9 23.1l-2.8 2.8"/></g>',
  },
  {
    id: 'paw',
    label: 'Animal / Pegada',
    category: 'places',
    svgBody:
      '<ellipse cx="8" cy="11" rx="3" ry="4"/><ellipse cx="16" cy="7.5" rx="3" ry="4.2"/><ellipse cx="24" cy="11" rx="3" ry="4"/><path d="M16 14c-5 0-9 5.5-9 10 0 2.7 2 4 4.3 4 1.7 0 3.2-.9 4.7-.9s3 .9 4.7.9c2.3 0 4.3-1.3 4.3-4 0-4.5-4-10-9-10z"/>',
  },

  // ── Serviços e Transporte ────────────────────────────────────────────────
  {
    id: 'car',
    label: 'Veículo',
    category: 'services',
    svgBody:
      '<path d="M6 18l2-6h16l2 6v7h-3v-2H9v2H6v-7zm3.5-4L8.5 17h15l-1-3H9.5zM9 21a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm14 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"/>',
  },
  {
    id: 'bus',
    label: 'Ônibus',
    category: 'services',
    svgBody:
      '<rect x="4" y="5" width="24" height="19" rx="4"/><rect x="7.5" y="9" width="17" height="6" rx="1.5" fill="#fff"/><rect x="7" y="19" width="4" height="2.5" rx="1" fill="#fff"/><rect x="21" y="19" width="4" height="2.5" rx="1" fill="#fff"/><circle cx="10" cy="24" r="3.4"/><circle cx="22" cy="24" r="3.4"/>',
  },
  {
    id: 'fuel',
    label: 'Combustível',
    category: 'services',
    svgBody:
      '<rect x="4" y="9" width="14" height="19" rx="2.5"/><rect x="7" y="12.5" width="8" height="5" rx="1" fill="#fff"/><rect x="6" y="7" width="10" height="3" rx="1"/><path d="M18 13h3.2l4.3 4.3v7.2c0 2.2-3 2.2-3 0v-5.2h-1.5" fill="none" stroke="COLOR" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'parking',
    label: 'Estacionamento',
    category: 'services',
    svgBody:
      '<rect x="3" y="3" width="26" height="26" rx="6"/><path d="M12 24V8h5.8c3.1 0 5.2 1.9 5.2 4.8s-2.1 4.8-5.2 4.8H12" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  {
    id: 'hospital',
    label: 'Hospital',
    category: 'services',
    svgBody:
      '<rect x="3" y="3" width="26" height="26" rx="6"/><path d="M16 8v16M8 16h16" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round"/>',
  },
  {
    id: 'school',
    label: 'Escola',
    category: 'services',
    svgBody:
      '<polygon points="16,4 30,11 16,18 2,11"/><path d="M8 15.5v6.5c3.8 3 12.2 3 16 0v-6.5L16 20 8 15.5z"/><path d="M27.5 12.5v6" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round"/>',
  },
  {
    id: 'restaurant',
    label: 'Restaurante',
    category: 'services',
    svgBody:
      '<path d="M8 3v8c0 2 1.2 3.5 3 4v14h2.5V15c1.8-.5 3-2 3-4V3h-2v7h-1.5V3h-1.8v7H9.8V3H8z"/><path d="M24 3c-2.8 2.3-4.5 6.2-4.5 10.5 0 2.4 1.3 4 3.5 4.7V29h2.5V3H24z"/>',
  },
  {
    id: 'hotel',
    label: 'Hotel / Hospedagem',
    category: 'services',
    svgBody:
      '<path d="M3 28V9h3.2v9.5h9V12.5h7.3c3.6 0 6.5 2.9 6.5 6.5v9h-3.2v-4.2H6.2V28H3z"/><rect x="8.2" y="13.5" width="7" height="4.2" rx="1.8" fill="#fff"/>',
  },
  {
    id: 'shopping',
    label: 'Compras',
    category: 'services',
    svgBody:
      '<path d="M6 11h20l-1.6 17H7.6L6 11z"/><path d="M11 11V8.5a5 5 0 0 1 10 0V11" fill="none" stroke="COLOR" stroke-width="2.6" stroke-linecap="round"/>',
  },
  {
    id: 'police',
    label: 'Polícia / Segurança',
    category: 'services',
    svgBody:
      '<path d="M16 3l11 4v8c0 7-4.7 12.2-11 14-6.3-1.8-11-7-11-14V7l11-4z"/><polygon points="16,9 17.8,12.7 21.8,13.3 18.9,16.1 19.6,20.1 16,18.1 12.4,20.1 13.1,16.1 10.2,13.3 14.2,12.7" fill="#fff"/>',
  },
  {
    id: 'fire',
    label: 'Bombeiros / Fogo',
    category: 'services',
    svgBody:
      '<g transform="translate(4 4)"><path fill-rule="evenodd" d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z"/></g>',
  },
  {
    id: 'bolt',
    label: 'Energia / Poste',
    category: 'services',
    svgBody: '<polygon points="18,2 7,17 15,17 13,30 25,14 17,14"/>',
  },
  {
    id: 'tower',
    label: 'Torre / Antena',
    category: 'services',
    svgBody:
      '<circle cx="16" cy="9" r="3.5"/><path d="M10 4.5a9 9 0 0 0 0 9M22 4.5a9 9 0 0 1 0 9" fill="none" stroke="COLOR" stroke-width="2.2" stroke-linecap="round"/><polygon points="14,13 18,13 21,29 11,29"/>',
  },
  {
    id: 'factory',
    label: 'Indústria',
    category: 'services',
    svgBody:
      '<path d="M3 28V13l8 5v-5l8 5V8h10v20H3z"/><g fill="#fff"><rect x="20" y="12" width="2.8" height="2.8"/><rect x="25" y="12" width="2.8" height="2.8"/><rect x="20" y="17" width="2.8" height="2.8"/><rect x="25" y="17" width="2.8" height="2.8"/><rect x="20" y="22" width="2.8" height="2.8"/><rect x="25" y="22" width="2.8" height="2.8"/></g>',
  },
  {
    id: 'bank',
    label: 'Banco',
    category: 'services',
    svgBody:
      '<polygon points="16,3 30,11 2,11"/><rect x="5" y="13" width="4" height="11"/><rect x="11.5" y="13" width="4" height="11"/><rect x="16.5" y="13" width="4" height="11"/><rect x="23" y="13" width="4" height="11"/><rect x="3" y="25" width="26" height="4" rx="1"/>',
  },
];

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

export function normalizeMarkerColor(color?: string, fallback = '#2563EB'): string {
  return typeof color === 'string' && HEX_COLOR_RE.test(color) ? color : fallback;
}

export function findMarkerIconDef(iconId?: string): MarkerIconDef | undefined {
  if (!iconId) return undefined;
  return MARKER_ICONS.find((icon) => icon.id === iconId);
}

export function getMarkerIconDef(iconId?: string): MarkerIconDef {
  return findMarkerIconDef(iconId) ?? MARKER_ICONS[0];
}

export function getMarkerIconHotSpot(iconId?: string): { x: number; y: number } {
  const def = getMarkerIconDef(iconId);
  return {
    x: def.hotspotX ?? 0.5,
    y: def.hotspotY ?? 0.5,
  };
}

export function buildMarkerIconDataUrl(iconId: string, color = '#2563EB'): string {
  const def = findMarkerIconDef(iconId) ?? MARKER_ICONS[0];
  const safeColor = normalizeMarkerColor(color);
  const body = def.svgBody.replace(/COLOR/g, safeColor);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" fill="${safeColor}" stroke="#0b0c0e" stroke-width="1" stroke-linejoin="round">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
