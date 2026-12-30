import JSZip from 'jszip';
import type { CoordPoint, FeatureStyle, FeatureType, GeoFeature } from '@/types/geo';
import {
  polygonAreaSquareMeters,
  polygonPerimeterMeters,
  polylineDistanceMeters,
} from '@/utils/geodesy';
import { normalizeMarkerColor } from '@/utils/markerIcons';
import {
  LABEL_TEXT_COLOR_DEFAULT,
  clampLabelFontSize,
} from '@/utils/labelStyle';

function sanitizeCoord(lon: number, lat: number, alt?: number): CoordPoint | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return {
    lon,
    lat,
    alt: alt !== undefined && Number.isFinite(alt) ? alt : undefined,
  };
}

function computeMetrics(type: FeatureType, coords: CoordPoint[]) {
  if (type === 'line' || type === 'route') {
    return {
      distanceMeters: polylineDistanceMeters(coords),
      pointCount: coords.length,
    };
  }
  if (type === 'polygon') {
    return {
      perimeterMeters: polygonPerimeterMeters(coords),
      areaSqMeters: polygonAreaSquareMeters(coords),
      pointCount: coords.length,
    };
  }
  return { pointCount: coords.length };
}

function buildFeature(
  projectId: string,
  layerId: string,
  name: string,
  featureType: FeatureType,
  coordinates: CoordPoint[],
  description?: string
): GeoFeature {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    project_id: projectId,
    layer_id: layerId,
    name: name || 'Elemento sem nome',
    feature_type: featureType,
    coordinates,
    description,
    style: {
      color:
        featureType === 'polygon'
          ? '#00A3FF'
          : featureType === 'route'
          ? '#5CE1E6'
          : '#38BDF8',
      width: featureType === 'marker' ? 10 : 3,
      fillOpacity: 0.28,
    },
    metrics: computeMetrics(featureType, coordinates),
    created_at: now,
    updated_at: now,
  };
}

export function parseGeoJSON(
  text: string,
  projectId: string,
  layerId: string
): GeoFeature[] {
  const clean = text.replace(/^\uFEFF/, '').trim();
  const parsed = JSON.parse(clean) as Record<string, unknown>;
  const features: GeoFeature[] = [];

  const processGeometry = (
    geom: Record<string, unknown> | null | undefined,
    name: string,
    description?: string,
    props?: Record<string, unknown>
  ) => {
    if (!geom || typeof geom.type !== 'string') return;
    const type = geom.type;
    const coords = geom.coordinates as unknown;
    const isLabel = props?.featureType === 'label';

    const pushBuilt = (
      featureType: FeatureType,
      builtCoords: CoordPoint[],
      builtName: string
    ) => {
      const feature = buildFeature(
        projectId,
        layerId,
        builtName,
        featureType,
        builtCoords,
        description
      );
      if (featureType === 'label') {
        const rawFont =
          typeof props?.fontFamily === 'string' && props.fontFamily.trim()
            ? props.fontFamily
            : undefined;
        const rawSize =
          typeof props?.fontSize === 'number'
            ? props.fontSize
            : typeof props?.fontSize === 'string' && props.fontSize.trim() !== ''
            ? Number(props.fontSize)
            : NaN;
        const rawColor =
          typeof props?.labelColor === 'string'
            ? props.labelColor
            : typeof props?.color === 'string'
            ? props.color
            : undefined;
        const labelColor = rawColor
          ? normalizeMarkerColor(rawColor, LABEL_TEXT_COLOR_DEFAULT)
          : undefined;
        feature.style = {
          ...feature.style,
          showLabel: true,
          ...(rawFont ? { fontFamily: rawFont } : {}),
          ...(Number.isFinite(rawSize) ? { fontSize: clampLabelFontSize(rawSize) } : {}),
          ...(labelColor ? { labelColor, color: labelColor } : {}),
        };
      }
      features.push(feature);
    };

    if (type === 'Point' && Array.isArray(coords)) {
      const pt = sanitizeCoord(Number(coords[0]), Number(coords[1]), Number(coords[2]));
      if (pt) {
        pushBuilt(isLabel ? 'label' : 'marker', [pt], name);
      }
    } else if (type === 'MultiPoint' && Array.isArray(coords)) {
      coords.forEach((c, idx) => {
        if (Array.isArray(c)) {
          const pt = sanitizeCoord(Number(c[0]), Number(c[1]), Number(c[2]));
          if (pt) {
            pushBuilt(
              isLabel ? 'label' : 'marker',
              [pt],
              `${name} (${idx + 1})`
            );
          }
        }
      });
    } else if (type === 'LineString' && Array.isArray(coords)) {
      const pts = coords
        .map((c) =>
          Array.isArray(c) ? sanitizeCoord(Number(c[0]), Number(c[1]), Number(c[2])) : null
        )
        .filter((p): p is CoordPoint => p !== null);
      if (pts.length >= 2) {
        features.push(buildFeature(projectId, layerId, name, 'line', pts, description));
      }
    } else if (type === 'Polygon' && Array.isArray(coords) && Array.isArray(coords[0])) {
      const outer = coords[0] as unknown[];
      const pts = outer
        .map((c) =>
          Array.isArray(c) ? sanitizeCoord(Number(c[0]), Number(c[1]), Number(c[2])) : null
        )
        .filter((p): p is CoordPoint => p !== null);
      if (pts.length >= 3) {
        features.push(buildFeature(projectId, layerId, name, 'polygon', pts, description));
      }
    } else if (type === 'MultiLineString' && Array.isArray(coords)) {
      coords.forEach((line, idx) => {
        if (Array.isArray(line)) {
          const pts = line
            .map((c) =>
              Array.isArray(c) ? sanitizeCoord(Number(c[0]), Number(c[1]), Number(c[2])) : null
            )
            .filter((p): p is CoordPoint => p !== null);
          if (pts.length >= 2) {
            features.push(
              buildFeature(projectId, layerId, `${name} (${idx + 1})`, 'line', pts, description)
            );
          }
        }
      });
    } else if (type === 'MultiPolygon' && Array.isArray(coords)) {
      coords.forEach((poly, idx) => {
        if (Array.isArray(poly) && Array.isArray(poly[0])) {
          const pts = (poly[0] as unknown[])
            .map((c) =>
              Array.isArray(c) ? sanitizeCoord(Number(c[0]), Number(c[1]), Number(c[2])) : null
            )
            .filter((p): p is CoordPoint => p !== null);
          if (pts.length >= 3) {
            features.push(
              buildFeature(projectId, layerId, `${name} (${idx + 1})`, 'polygon', pts, description)
            );
          }
        }
      });
    } else if (type === 'GeometryCollection' && Array.isArray(geom.geometries)) {
      (geom.geometries as Array<Record<string, unknown>>).forEach((g, idx) =>
        processGeometry(g, `${name} (${idx + 1})`, description, props)
      );
    }
  };

  if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
    parsed.features.forEach((f: unknown, idx: number) => {
      if (f && typeof f === 'object') {
        const feat = f as Record<string, unknown>;
        const props = (feat.properties as Record<string, unknown>) ?? {};
        const name = String(props.name ?? props.title ?? `Feição ${idx + 1}`);
        const desc = props.description ? String(props.description) : undefined;
        processGeometry(feat.geometry as Record<string, unknown>, name, desc, props);
      }
    });
  } else if (parsed.type === 'Feature') {
    const props = (parsed.properties as Record<string, unknown>) ?? {};
    processGeometry(
      parsed.geometry as Record<string, unknown>,
      String(props.name ?? 'Feição GeoJSON'),
      props.description ? String(props.description) : undefined,
      props
    );
  } else {
    processGeometry(parsed, 'Geometria GeoJSON');
  }

  if (features.length === 0) {
    throw new Error('Nenhuma geometria válida encontrada no arquivo GeoJSON.');
  }
  return features;
}

function parseKmlCoordString(raw: string): CoordPoint[] {
  return raw
    .trim()
    .split(/\s+/)
    .map((tuple) => {
      const [lonS, latS, altS] = tuple.split(',');
      return sanitizeCoord(
        Number(lonS),
        Number(latS),
        altS !== undefined ? Number(altS) : undefined
      );
    })
    .filter((p): p is CoordPoint => p !== null);
}

function getElementsByLocalName(root: Document | Element, localName: string): Element[] {
  const byNs = Array.from(root.getElementsByTagNameNS('*', localName));
  if (byNs.length > 0) return byNs;
  return Array.from(root.getElementsByTagName(localName));
}

function getLocalName(el: Element): string {
  return (el.localName || el.nodeName.split(':').pop() || '').toLowerCase();
}

function directChildren(parent: Element, localName: string): Element[] {
  const target = localName.toLowerCase();
  return Array.from(parent.children).filter((child) => getLocalName(child) === target);
}

function directChild(parent: Element, localName: string): Element | null {
  const target = localName.toLowerCase();
  for (const child of Array.from(parent.children)) {
    if (getLocalName(child) === target) return child;
  }
  return null;
}

function childText(parent: Element, localName: string): string | undefined {
  const text = directChild(parent, localName)?.textContent?.trim();
  return text ? text : undefined;
}

function parseXmlSafely(rawXml: string): Document {
  const cleaned = rawXml.replace(/^\uFEFF/, '').trimStart();
  const parser = new DOMParser();
  let doc = parser.parseFromString(cleaned, 'application/xml');
  if (doc.querySelector('parsererror')) {
    // Sanitize unescaped ampersands common in exported third-party KMLs
    const escaped = cleaned.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
    doc = parser.parseFromString(escaped, 'application/xml');
  }
  if (doc.querySelector('parsererror')) {
    throw new Error('Arquivo XML geográfico malformado (erro de sintaxe XML).');
  }
  return doc;
}

// ---------------------------------------------------------------------------
// KML / KMZ style parsing (mantém cores, ícones, rótulos, pastas e balões)
// ---------------------------------------------------------------------------

interface KmlColor {
  hex: string;
  alpha: number;
}

interface KmlHotSpot {
  x: number;
  y: number;
  xunits: 'fraction' | 'pixels';
  yunits: 'fraction' | 'pixels';
}

interface KmlStyleData {
  iconHref?: string;
  iconColor?: KmlColor;
  iconScale?: number;
  iconHotSpot?: KmlHotSpot;
  lineColor?: KmlColor;
  lineWidth?: number;
  outerColor?: KmlColor;
  outerWidth?: number;
  polyColor?: KmlColor;
  polyFill?: boolean;
  polyOutline?: boolean;
  labelColor?: KmlColor;
  labelScale?: number;
}

interface KmlStyleContext {
  styles: Map<string, Element>;
  styleMaps: Map<string, Element>;
}

interface ResolvedKmlIcon {
  url: string;
  hotSpot?: KmlHotSpot;
}

/** Converte cor KML (aabbggrr) para hex CSS + alfa. */
function parseKmlColor(raw: string | null | undefined): KmlColor | null {
  const value = (raw ?? '').trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{8}$/.test(value)) return null;
  const alpha = parseInt(value.slice(0, 2), 16) / 255;
  const blue = value.slice(2, 4);
  const green = value.slice(4, 6);
  const red = value.slice(6, 8);
  return { hex: `#${red}${green}${blue}`.toUpperCase(), alpha };
}

function kmlColorToCss(color: KmlColor, alpha = color.alpha): string {
  if (alpha >= 0.999) return color.hex;
  const r = parseInt(color.hex.slice(1, 3), 16);
  const g = parseInt(color.hex.slice(3, 5), 16);
  const b = parseInt(color.hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
}

function parseKmlNumber(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

function parseKmlStyleElement(styleEl: Element): KmlStyleData {
  const data: KmlStyleData = {};

  const iconStyle = directChild(styleEl, 'IconStyle');
  if (iconStyle) {
    const iconEl = directChild(iconStyle, 'Icon');
    const href = iconEl ? childText(iconEl, 'href') : childText(iconStyle, 'href');
    if (href) data.iconHref = href;
    const color = parseKmlColor(childText(iconStyle, 'color'));
    if (color) data.iconColor = color;
    const scale = parseKmlNumber(childText(iconStyle, 'scale'));
    if (scale !== undefined) data.iconScale = scale;
    const hs = directChild(iconStyle, 'hotSpot');
    if (hs) {
      const x = Number(hs.getAttribute('x'));
      const y = Number(hs.getAttribute('y'));
      if (Number.isFinite(x) && Number.isFinite(y)) {
        data.iconHotSpot = {
          x,
          y,
          xunits: hs.getAttribute('xunits') === 'pixels' ? 'pixels' : 'fraction',
          yunits: hs.getAttribute('yunits') === 'pixels' ? 'pixels' : 'fraction',
        };
      }
    }
  }

  const lineStyle = directChild(styleEl, 'LineStyle');
  if (lineStyle) {
    const color = parseKmlColor(childText(lineStyle, 'color'));
    if (color) data.lineColor = color;
    const width = parseKmlNumber(childText(lineStyle, 'width'));
    if (width !== undefined) data.lineWidth = Math.max(1, Math.min(50, width));
    const outerColor = parseKmlColor(childText(lineStyle, 'outerColor'));
    if (outerColor) data.outerColor = outerColor;
    const outerWidth = parseKmlNumber(childText(lineStyle, 'outerWidth'));
    if (outerWidth !== undefined) data.outerWidth = Math.max(0, outerWidth);
  }

  const polyStyle = directChild(styleEl, 'PolyStyle');
  if (polyStyle) {
    const color = parseKmlColor(childText(polyStyle, 'color'));
    if (color) data.polyColor = color;
    const fill = childText(polyStyle, 'fill');
    if (fill !== undefined) data.polyFill = fill !== '0' && fill.toLowerCase() !== 'false';
    const outline = childText(polyStyle, 'outline');
    if (outline !== undefined) data.polyOutline = outline !== '0' && outline.toLowerCase() !== 'false';
  }

  const labelStyle = directChild(styleEl, 'LabelStyle');
  if (labelStyle) {
    const color = parseKmlColor(childText(labelStyle, 'color'));
    if (color) data.labelColor = color;
    const scale = parseKmlNumber(childText(labelStyle, 'scale'));
    if (scale !== undefined) data.labelScale = scale;
  }

  return data;
}

function mergeKmlStyles(base: KmlStyleData, override: KmlStyleData): KmlStyleData {
  const merged: KmlStyleData = { ...base };
  (Object.keys(override) as Array<keyof KmlStyleData>).forEach((key) => {
    const value = override[key];
    if (value !== undefined) {
      (merged as Record<string, unknown>)[key] = value;
    }
  });
  return merged;
}

function collectKmlStyles(doc: Document): KmlStyleContext {
  const styles = new Map<string, Element>();
  const styleMaps = new Map<string, Element>();
  getElementsByLocalName(doc, 'Style').forEach((el) => {
    const id = el.getAttribute('id');
    if (id) styles.set(id, el);
  });
  getElementsByLocalName(doc, 'StyleMap').forEach((el) => {
    const id = el.getAttribute('id');
    if (id) styleMaps.set(id, el);
  });
  return { styles, styleMaps };
}

function resolveKmlStyleUrl(
  rawUrl: string | undefined,
  ctx: KmlStyleContext,
  visited: Set<string>,
  depth = 0
): KmlStyleData {
  if (!rawUrl || depth > 8) return {};
  const url = rawUrl.trim();
  if (!url || visited.has(url)) return {};
  visited.add(url);

  const hashIdx = url.indexOf('#');
  const id = hashIdx >= 0 ? url.slice(hashIdx + 1) : url;

  const styleMapEl = ctx.styleMaps.get(id) ?? ctx.styleMaps.get(url);
  if (styleMapEl) {
    const pairs = getElementsByLocalName(styleMapEl, 'Pair');
    let normalUrl: string | undefined;
    for (const pair of pairs) {
      const key = directChild(pair, 'key')?.textContent?.trim().toLowerCase();
      if (key === 'normal') {
        normalUrl = childText(pair, 'styleUrl');
        break;
      }
    }
    if (!normalUrl && pairs[0]) {
      normalUrl = childText(pairs[0], 'styleUrl');
    }
    return resolveKmlStyleUrl(normalUrl, ctx, visited, depth + 1);
  }

  const styleEl = ctx.styles.get(id) ?? ctx.styles.get(url);
  if (styleEl) return parseKmlStyleElement(styleEl);
  return {};
}

function resolvePlacemarkKmlStyle(pm: Element, ctx: KmlStyleContext): KmlStyleData {
  let merged: KmlStyleData = {};
  const visited = new Set<string>();
  // Base: estilos referenciados via styleUrl (Style ou StyleMap)
  for (const su of directChildren(pm, 'styleUrl')) {
    merged = mergeKmlStyles(merged, resolveKmlStyleUrl(su.textContent ?? undefined, ctx, visited));
  }
  // Inline: <Style> dentro do Placemark sobrescreve o styleUrl
  for (const inlineStyle of directChildren(pm, 'Style')) {
    merged = mergeKmlStyles(merged, parseKmlStyleElement(inlineStyle));
  }
  return merged;
}

function getKmlFolderPath(pm: Element): string | undefined {
  const names: string[] = [];
  let node: Element | null = pm.parentElement;
  while (node) {
    if (getLocalName(node) === 'folder') {
      const folderName = directChild(node, 'name')?.textContent?.trim();
      if (folderName) names.unshift(folderName);
    }
    node = node.parentElement;
  }
  return names.length > 0 ? names.join(' / ') : undefined;
}

const GOOGLE_ICON_COLORS: Record<string, string> = {
  ylw: '#F9C80E',
  red: '#E53935',
  blu: '#1E88E5',
  grn: '#43A047',
  ltblu: '#4FC3F7',
  pnk: '#EC407A',
  purp: '#8E24AA',
  wht: '#F5F5F5',
  org: '#FB8C00',
  gry: '#757575',
};

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function googlePushpinSvg(colorHex: string): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 31C16 31 6 19.5 6 12a10 10 0 1 1 20 0c0 7.5-10 19-10 19z" fill="${colorHex}" stroke="#2b2b2b" stroke-width="1.2"/><circle cx="16" cy="12" r="4" fill="#ffffff" fill-opacity="0.85"/></svg>`
  );
}

function googlePaddleSvg(colorHex: string, shape: string): string {
  const shapes: Record<string, string> = {
    circle: '<circle cx="16" cy="16" r="11"/>',
    square: '<rect x="5.5" y="5.5" width="21" height="21" rx="2"/>',
    diamond: '<path d="M16 4 28 16 16 28 4 16Z"/>',
    star: '<path d="M16 3.5 19.6 11.5 28.3 12.4 21.8 18.3 23.7 26.9 16 22.5 8.3 26.9 10.2 18.3 3.7 12.4 12.4 11.5Z"/>',
    triangle: '<path d="M16 4.5 28.5 26.5H3.5Z"/>',
    open: `<circle cx="16" cy="16" r="10" fill="none" stroke="${colorHex}" stroke-width="3"/>`,
    blank: '<circle cx="16" cy="16" r="4"/>',
  };
  const markup = shapes[shape] ?? shapes.circle;
  const wrapper =
    shape === 'open'
      ? `<g>${markup}</g>`
      : `<g fill="${colorHex}" stroke="#2b2b2b" stroke-width="1.3">${markup}</g>`;
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${wrapper}</svg>`
  );
}

function genericGoogleShapeSvg(): string {
  return svgDataUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="10" fill="#29B6F6" stroke="#0b2a3a" stroke-width="1.5"/><circle cx="16" cy="16" r="3.5" fill="#E6F0FF"/></svg>`
  );
}

/** Recria offline os ícones padrão do Google Earth (mapfiles/kml). */
function resolveBuiltinGoogleIcon(href: string): ResolvedKmlIcon | null {
  const lower = href.toLowerCase();
  if (!/^https?:\/\//.test(lower) || !lower.includes('/mapfiles/kml/')) return null;

  const pushpin = lower.match(/\/pushpin\/([a-z]+)-pushpin\.png/);
  if (pushpin) {
    return {
      url: googlePushpinSvg(GOOGLE_ICON_COLORS[pushpin[1]] ?? GOOGLE_ICON_COLORS.ylw),
      hotSpot: { x: 0.5, y: 1, xunits: 'fraction', yunits: 'fraction' },
    };
  }
  const paddle = lower.match(/\/paddle\/([a-z]+)-([a-z]+)\.png/);
  if (paddle) {
    return {
      url: googlePaddleSvg(
        GOOGLE_ICON_COLORS[paddle[1]] ?? GOOGLE_ICON_COLORS.ylw,
        paddle[2]
      ),
      hotSpot: { x: 0.5, y: 0.5, xunits: 'fraction', yunits: 'fraction' },
    };
  }
  if (lower.includes('/shapes/')) {
    return {
      url: genericGoogleShapeSvg(),
      hotSpot: { x: 0.5, y: 0.5, xunits: 'fraction', yunits: 'fraction' },
    };
  }
  return null;
}

function normalizeResourceHref(raw: string): string {
  let href = raw.trim();
  try {
    href = decodeURIComponent(href);
  } catch {
    // mantém o valor original
  }
  return href
    .split(/[?#]/)[0]
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .toLowerCase();
}

function resolveKmlIcon(
  href: string | undefined,
  resources?: Map<string, string>
): ResolvedKmlIcon | null {
  if (!href) return null;
  const raw = href.trim();
  if (!raw) return null;
  if (/^data:/i.test(raw)) return { url: raw };
  if (/^https?:\/\//i.test(raw)) {
    return resolveBuiltinGoogleIcon(raw) ?? { url: raw };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return null; // protocolo não suportado (ex.: file://)
  if (!resources) return null;
  const normalized = normalizeResourceHref(raw);
  if (!normalized) return null;
  const base = normalized.split('/').pop() ?? normalized;
  const found = resources.get(normalized) ?? resources.get(base);
  return found ? { url: found } : null;
}

function buildKmlFeatureStyle(
  kml: KmlStyleData,
  featureType: FeatureType,
  iconInfo: ResolvedKmlIcon | null,
  hasName: boolean
): FeatureStyle {
  const style: FeatureStyle = {
    color: featureType === 'polygon' ? '#00A3FF' : featureType === 'route' ? '#5CE1E6' : '#38BDF8',
    width: featureType === 'marker' || featureType === 'point' ? 10 : 3,
    fillOpacity: 0.28,
    imported: true,
    showLabel: hasName && kml.labelScale !== 0,
  };

  if (kml.labelScale !== undefined) style.labelScale = kml.labelScale;
  if (kml.labelColor) style.labelColor = kmlColorToCss(kml.labelColor);

  if (featureType === 'marker' || featureType === 'point') {
    if (kml.iconColor) style.color = kml.iconColor.hex;
    if (iconInfo) style.iconUrl = iconInfo.url;
    style.iconScale = kml.iconScale ?? 1;
    const hs = kml.iconHotSpot ?? iconInfo?.hotSpot;
    if (hs) {
      style.iconHotSpotX = hs.x;
      style.iconHotSpotY = hs.y;
      style.iconHotSpotXUnits = hs.xunits;
      style.iconHotSpotYUnits = hs.yunits;
    }
    return style;
  }

  if (featureType === 'line' || featureType === 'route') {
    style.color = kml.lineColor?.hex ?? '#FFFFFF';
    style.width = kml.lineWidth ?? 1;
    style.lineOpacity = kml.lineColor?.alpha ?? 1;
    if (kml.outerColor && kml.outerWidth !== undefined && kml.outerWidth > 0) {
      style.lineOutlineColor = kmlColorToCss(kml.outerColor);
      style.lineOutlineWidth = kml.outerWidth;
    }
    return style;
  }

  // Polígono: estilo de linha (contorno) + preenchimento
  const fillColor = kml.polyColor;
  const strokeColor = kml.lineColor ?? fillColor;
  const strokeHex = strokeColor?.hex ?? '#00A3FF';
  const fillHex = fillColor?.hex ?? strokeHex;
  style.color = strokeHex;
  style.width = kml.lineWidth ?? 2;
  style.fillOpacity = fillColor?.alpha ?? 0.28;
  style.polygonFill = kml.polyFill !== false;
  style.polygonFillColor = fillHex;
  style.polygonFillOpacity = fillColor?.alpha ?? style.fillOpacity;
  style.polygonOutlineColor = strokeColor ? kmlColorToCss(strokeColor) : strokeHex;
  style.polygonOutlineWidth = kml.polyOutline === false ? 0 : kml.lineWidth ?? 2;
  return style;
}

function getKmlAltitudeMode(pm: Element, geomEl: Element): string | undefined {
  return (
    directChild(geomEl, 'altitudeMode')?.textContent?.trim() ||
    directChild(geomEl, 'gx:altitudeMode')?.textContent?.trim() ||
    directChild(pm, 'altitudeMode')?.textContent?.trim() ||
    undefined
  );
}

export function parseKML(
  xmlText: string,
  projectId: string,
  layerId: string,
  resources?: Map<string, string>
): GeoFeature[] {
  const doc = parseXmlSafely(xmlText);
  const styleCtx = collectKmlStyles(doc);
  const features: GeoFeature[] = [];
  const placemarks = getElementsByLocalName(doc, 'Placemark');

  placemarks.forEach((pm, idx) => {
    const nameEl = directChild(pm, 'name');
    const rawName = nameEl?.textContent?.trim() ?? '';
    const hasName = rawName.length > 0;
    const name = rawName || `Placemark ${idx + 1}`;
    const desc = directChild(pm, 'description')?.textContent?.trim() || undefined;
    const folder = getKmlFolderPath(pm);
    const kmlStyle = resolvePlacemarkKmlStyle(pm, styleCtx);
    const iconInfo = resolveKmlIcon(kmlStyle.iconHref, resources);

    const pushFeature = (
      featureType: FeatureType,
      coordinates: CoordPoint[],
      label: string,
      geomEl: Element
    ) => {
      const now = new Date().toISOString();
      const style = buildKmlFeatureStyle(kmlStyle, featureType, iconInfo, hasName);
      const altitudeMode = getKmlAltitudeMode(pm, geomEl);
      if (altitudeMode) style.altitudeMode = altitudeMode;
      features.push({
        id: crypto.randomUUID(),
        project_id: projectId,
        layer_id: layerId,
        name: label,
        feature_type: featureType,
        coordinates,
        description: desc,
        style,
        metrics: computeMetrics(featureType, coordinates),
        folder,
        created_at: now,
        updated_at: now,
      });
    };

    const points = getElementsByLocalName(pm, 'Point');
    points.forEach((pointEl, pIdx) => {
      const coordText = directChild(pointEl, 'coordinates')?.textContent ?? '';
      const pts = parseKmlCoordString(coordText);
      if (pts.length >= 1) {
        const label = points.length > 1 ? `${name} (${pIdx + 1})` : name;
        pushFeature('marker', [pts[0]], label, pointEl);
      }
    });

    const lines = getElementsByLocalName(pm, 'LineString');
    lines.forEach((lineEl, lIdx) => {
      const coordText = directChild(lineEl, 'coordinates')?.textContent ?? '';
      const pts = parseKmlCoordString(coordText);
      if (pts.length >= 2) {
        const label = lines.length > 1 ? `${name} (${lIdx + 1})` : name;
        pushFeature('line', pts, label, lineEl);
      }
    });

    const polygons = getElementsByLocalName(pm, 'Polygon');
    polygons.forEach((polyEl, gIdx) => {
      const outer = directChild(polyEl, 'outerBoundaryIs') ?? polyEl;
      const coordText = directChild(outer, 'coordinates')?.textContent ?? '';
      const pts = parseKmlCoordString(coordText);
      if (pts.length >= 3) {
        const label = polygons.length > 1 ? `${name} (${gIdx + 1})` : name;
        pushFeature('polygon', pts, label, polyEl);
      }
    });

    // Support Google Earth <gx:Track> (<gx:coord>lon lat alt</gx:coord>)
    const gxTracks = getElementsByLocalName(pm, 'Track');
    gxTracks.forEach((trackEl, tIdx) => {
      const coordEls = getElementsByLocalName(trackEl, 'coord');
      const pts = coordEls
        .map((el) => {
          const parts = (el.textContent ?? '').trim().split(/\s+/);
          return sanitizeCoord(
            Number(parts[0]),
            Number(parts[1]),
            parts[2] !== undefined ? Number(parts[2]) : undefined
          );
        })
        .filter((p): p is CoordPoint => p !== null);
      if (pts.length >= 2) {
        const label = gxTracks.length > 1 ? `${name} (${tIdx + 1})` : name;
        pushFeature('route', pts, label, trackEl);
      }
    });
  });

  if (features.length === 0) {
    throw new Error('Nenhum Placemark com geometria válida encontrado no KML.');
  }
  return features;
}

function decodeGeoTextBytes(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x2000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function imageMimeFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'webp':
      return 'image/webp';
    case 'bmp':
      return 'image/bmp';
    case 'ico':
      return 'image/x-icon';
    default:
      return 'image/png';
  }
}

async function extractKmzResources(
  zip: JSZip,
  kmlText: string,
  kmlPath: string
): Promise<Map<string, string>> {
  const resources = new Map<string, string>();
  const hrefs = new Set<string>();
  const hrefRegex = /<href>\s*([^<]+?)\s*<\/href>/gi;
  let match: RegExpExecArray | null;
  while ((match = hrefRegex.exec(kmlText))) {
    hrefs.add(match[1].trim());
  }
  if (hrefs.size === 0) return resources;

  const candidateNames = new Set<string>();
  const candidateBases = new Set<string>();
  for (const raw of hrefs) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) continue; // data:, http:, https:, etc.
    const normalized = normalizeResourceHref(raw);
    if (!normalized) continue;
    candidateNames.add(normalized);
    const base = normalized.split('/').pop();
    if (base) candidateBases.add(base);
  }
  if (candidateNames.size === 0) return resources;

  const loweredKmlPath = kmlPath.replace(/\\/g, '/').toLowerCase();
  const kmlDir = loweredKmlPath.includes('/')
    ? loweredKmlPath.slice(0, loweredKmlPath.lastIndexOf('/') + 1)
    : '';
  const imageExt = /\.(png|jpe?g|gif|bmp|svg|webp|ico)$/i;
  const maxResourceBytes = 8 * 1024 * 1024;

  for (const entry of Object.values(zip.files)) {
    if (entry.dir || !imageExt.test(entry.name)) continue;
    const full = entry.name.replace(/\\/g, '/').toLowerCase();
    const base = full.split('/').pop() ?? full;
    const relative = kmlDir && full.startsWith(kmlDir) ? full.slice(kmlDir.length) : full;
    const matches =
      candidateNames.has(full) ||
      candidateNames.has(relative) ||
      candidateBases.has(base);
    if (!matches) continue;

    const bytes = await entry.async('uint8array');
    if (bytes.length === 0 || bytes.length > maxResourceBytes) continue;
    const dataUrl = `data:${imageMimeFromName(base)};base64,${bytesToBase64(bytes)}`;
    resources.set(relative, dataUrl);
    resources.set(full, dataUrl);
    resources.set(base, dataUrl);
    for (const candidate of candidateNames) {
      if (
        candidate === relative ||
        candidate === full ||
        candidate.split('/').pop() === base
      ) {
        resources.set(candidate, dataUrl);
      }
    }
  }
  return resources;
}

export async function parseKMZBuffer(
  data: ArrayBuffer | Uint8Array,
  projectId: string,
  layerId: string
): Promise<GeoFeature[]> {
  const zip = await JSZip.loadAsync(data);
  const kmlEntries = Object.values(zip.files).filter(
    (f) => !f.dir && f.name.toLowerCase().endsWith('.kml')
  );
  const primary =
    kmlEntries.find((f) => f.name.toLowerCase() === 'doc.kml') ??
    kmlEntries.find((f) => f.name.split('/').pop()?.toLowerCase() === 'doc.kml') ??
    kmlEntries[0];

  if (!primary) {
    throw new Error('Arquivo KMZ não contém nenhum arquivo .kml interno.');
  }
  const kmlBytes = await primary.async('uint8array');
  const kmlText = decodeGeoTextBytes(kmlBytes);
  const resources = await extractKmzResources(zip, kmlText, primary.name);
  return parseKML(kmlText, projectId, layerId, resources);
}

export async function parseKMZBase64(
  base64Data: string,
  projectId: string,
  layerId: string
): Promise<GeoFeature[]> {
  const binaryStr = atob(base64Data);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return parseKMZBuffer(bytes, projectId, layerId);
}

export function parseGPX(
  xmlText: string,
  projectId: string,
  layerId: string
): GeoFeature[] {
  const doc = parseXmlSafely(xmlText);
  const features: GeoFeature[] = [];

  getElementsByLocalName(doc, 'wpt').forEach((wpt, idx) => {
    const lat = Number(wpt.getAttribute('lat'));
    const lon = Number(wpt.getAttribute('lon'));
    const ele = getElementsByLocalName(wpt, 'ele')[0]?.textContent;
    const pt = sanitizeCoord(lon, lat, ele ? Number(ele) : undefined);
    const name =
      getElementsByLocalName(wpt, 'name')[0]?.textContent?.trim() || `Waypoint ${idx + 1}`;
    if (pt) {
      features.push(buildFeature(projectId, layerId, name, 'marker', [pt]));
    }
  });

  getElementsByLocalName(doc, 'trk').forEach((trk, idx) => {
    const name =
      getElementsByLocalName(trk, 'name')[0]?.textContent?.trim() || `Trilha ${idx + 1}`;
    const pts = getElementsByLocalName(trk, 'trkpt')
      .map((ptEl) => {
        const lat = Number(ptEl.getAttribute('lat'));
        const lon = Number(ptEl.getAttribute('lon'));
        const ele = getElementsByLocalName(ptEl, 'ele')[0]?.textContent;
        return sanitizeCoord(lon, lat, ele ? Number(ele) : undefined);
      })
      .filter((p): p is CoordPoint => p !== null);
    if (pts.length >= 2) {
      features.push(buildFeature(projectId, layerId, name, 'route', pts));
    }
  });

  getElementsByLocalName(doc, 'rte').forEach((rte, idx) => {
    const name =
      getElementsByLocalName(rte, 'name')[0]?.textContent?.trim() || `Rota ${idx + 1}`;
    const pts = getElementsByLocalName(rte, 'rtept')
      .map((ptEl) => {
        const lat = Number(ptEl.getAttribute('lat'));
        const lon = Number(ptEl.getAttribute('lon'));
        return sanitizeCoord(lon, lat);
      })
      .filter((p): p is CoordPoint => p !== null);
    if (pts.length >= 2) {
      features.push(buildFeature(projectId, layerId, name, 'route', pts));
    }
  });

  if (features.length === 0) {
    throw new Error('Nenhum waypoint, trilha ou rota válida encontrada no GPX.');
  }
  return features;
}

export function exportFeaturesToGeoJSON(features: GeoFeature[]): string {
  const collection = {
    type: 'FeatureCollection',
    generator: 'JPS EARTH 3D — JPSNEXO Digital Solutions',
    features: features.map((f) => {
      let geometry: Record<string, unknown>;
      if (
        f.feature_type === 'marker' ||
        f.feature_type === 'point' ||
        f.feature_type === 'label'
      ) {
        const c = f.coordinates[0] ?? { lon: 0, lat: 0 };
        geometry = {
          type: 'Point',
          coordinates: c.alt !== undefined ? [c.lon, c.lat, c.alt] : [c.lon, c.lat],
        };
      } else if (f.feature_type === 'polygon') {
        const ring = f.coordinates.map((c) =>
          c.alt !== undefined ? [c.lon, c.lat, c.alt] : [c.lon, c.lat]
        );
        if (ring.length >= 3) {
          const first = ring[0];
          const last = ring[ring.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) {
            ring.push([...first]);
          }
        }
        geometry = { type: 'Polygon', coordinates: [ring] };
      } else {
        geometry = {
          type: 'LineString',
          coordinates: f.coordinates.map((c) =>
            c.alt !== undefined ? [c.lon, c.lat, c.alt] : [c.lon, c.lat]
          ),
        };
      }

      return {
        type: 'Feature',
        id: f.id,
        properties: {
          name: f.name,
          description: f.description ?? '',
          featureType: f.feature_type,
          metrics: f.metrics ?? null,
          color: f.style.color,
          ...(f.feature_type === 'label'
            ? {
                labelColor: f.style.labelColor ?? f.style.color,
                fontFamily: f.style.fontFamily,
                fontSize: f.style.fontSize,
              }
            : {}),
        },
        geometry,
      };
    }),
  };

  return JSON.stringify(collection, null, 2);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportFeaturesToKML(features: GeoFeature[], docName = 'JPS EARTH 3D'): string {
  const placemarks = features
    .map((f) => {
      const coordStr = f.coordinates
        .map((c) => `${c.lon},${c.lat},${c.alt ?? 0}`)
        .join(' ');

      let geomXml = '';
      if (
        f.feature_type === 'marker' ||
        f.feature_type === 'point' ||
        f.feature_type === 'label'
      ) {
        geomXml = `<Point><coordinates>${coordStr}</coordinates></Point>`;
      } else if (f.feature_type === 'polygon') {
        const first = f.coordinates[0];
        const closed = first ? `${coordStr} ${first.lon},${first.lat},${first.alt ?? 0}` : coordStr;
        geomXml = `<Polygon><outerBoundaryIs><LinearRing><coordinates>${closed}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      } else {
        geomXml = `<LineString><tessellate>1</tessellate><coordinates>${coordStr}</coordinates></LineString>`;
      }

      return `    <Placemark>
      <name>${escapeXml(f.name)}</name>
      ${f.description ? `<description>${escapeXml(f.description)}</description>` : ''}
      ${geomXml}
    </Placemark>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(docName)}</name>
${placemarks}
  </Document>
</kml>`;
}

export async function exportFeaturesToKMZBase64(
  features: GeoFeature[],
  docName = 'JPS EARTH 3D'
): Promise<string> {
  const kml = exportFeaturesToKML(features, docName);
  const zip = new JSZip();
  zip.file('doc.kml', kml);
  return zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
}
