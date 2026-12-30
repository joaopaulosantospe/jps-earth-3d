import type {
  CoordPoint,
  FeatureMetrics,
  FeatureStyle,
  FeatureType,
  GeoFeature,
  LayerItem,
} from '@/types/geo';

export const PROJECT_FILE_FORMAT = 'jps-earth-3d-project';
export const PROJECT_FILE_VERSION = 1;
export const PROJECT_FILE_EXTENSION = 'jpsproj';

/** Conteúdo de um arquivo de projeto `.jpsproj` (JSON versionado). */
export interface ProjectFileData {
  format: typeof PROJECT_FILE_FORMAT;
  version: number;
  savedAt: string;
  project: {
    name: string;
    description: string | null;
  };
  layers: LayerItem[];
  features: GeoFeature[];
  /** Ícones (data URLs) referenciados por `style.iconRef`, para o projeto ficar portátil. */
  assets: Record<string, string>;
}

export interface ProjectFileSnapshot {
  project: {
    name: string;
    description?: string | null;
  };
  layers: LayerItem[];
  features: GeoFeature[];
  /** Assets conhecidos pelo app (id → data URL) para embutir os referenciados. */
  assetUrls?: Record<string, string>;
  savedAt?: string;
}

/** Assets referenciados por `iconRef` nas feições do projeto. */
export function collectReferencedAssets(
  features: GeoFeature[],
  assetUrls: Record<string, string>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const feature of features) {
    const ref = feature.style?.iconRef;
    if (ref && assetUrls[ref] && !out[ref]) {
      out[ref] = assetUrls[ref];
    }
  }
  return out;
}

export function buildProjectFile(snapshot: ProjectFileSnapshot): ProjectFileData {
  const name = snapshot.project.name.trim() || 'Projeto sem título';
  return {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    savedAt: snapshot.savedAt ?? new Date().toISOString(),
    project: {
      name,
      description: snapshot.project.description ?? null,
    },
    layers: snapshot.layers,
    features: snapshot.features,
    assets: collectReferencedAssets(snapshot.features, snapshot.assetUrls ?? {}),
  };
}

export function serializeProjectFile(snapshot: ProjectFileSnapshot): string {
  return JSON.stringify(buildProjectFile(snapshot), null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const FEATURE_TYPES: FeatureType[] = ['marker', 'label', 'point', 'line', 'polygon', 'route'];

function invalid(message: string): Error {
  return new Error(`Arquivo de projeto inválido: ${message}`);
}

function normalizeLayer(raw: unknown, index: number, now: string): LayerItem {
  if (!isRecord(raw)) throw invalid(`camada #${index + 1} com estrutura inesperada.`);
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name : null;
  if (!id) throw invalid(`camada #${index + 1} sem identificador.`);
  if (!name) throw invalid(`camada #${index + 1} sem nome.`);
  const opacity =
    typeof raw.opacity === 'number' && Number.isFinite(raw.opacity)
      ? Math.min(1, Math.max(0, raw.opacity))
      : 1;
  return {
    id,
    project_id: typeof raw.project_id === 'string' ? raw.project_id : '',
    name,
    layer_type:
      typeof raw.layer_type === 'string' && raw.layer_type ? raw.layer_type : 'vector',
    visible: raw.visible !== false,
    opacity,
    source_format: typeof raw.source_format === 'string' ? raw.source_format : null,
    created_at: typeof raw.created_at === 'string' ? raw.created_at : now,
  };
}

function normalizeCoordinates(raw: unknown, featureIndex: number): CoordPoint[] {
  if (!Array.isArray(raw)) {
    throw invalid(`elemento #${featureIndex + 1} sem lista de coordenadas.`);
  }
  return raw.map((point, pointIndex) => {
    if (
      !isRecord(point) ||
      typeof point.lat !== 'number' ||
      !Number.isFinite(point.lat) ||
      typeof point.lon !== 'number' ||
      !Number.isFinite(point.lon)
    ) {
      throw invalid(
        `coordenada #${pointIndex + 1} do elemento #${featureIndex + 1} é inválida.`
      );
    }
    const coord: CoordPoint = { lat: point.lat, lon: point.lon };
    if (typeof point.alt === 'number' && Number.isFinite(point.alt)) {
      coord.alt = point.alt;
    }
    return coord;
  });
}

function normalizeStyle(raw: unknown): FeatureStyle {
  const base: FeatureStyle = { color: '#38BDF8', width: 3, fillOpacity: 0.28 };
  if (!isRecord(raw)) return base;
  const style = { ...(raw as Partial<FeatureStyle>) } as FeatureStyle;
  if (typeof style.color !== 'string') style.color = base.color;
  if (typeof style.width !== 'number' || !Number.isFinite(style.width)) style.width = base.width;
  if (typeof style.fillOpacity !== 'number' || !Number.isFinite(style.fillOpacity)) {
    style.fillOpacity = base.fillOpacity;
  }
  return style;
}

function normalizeMetrics(raw: unknown, pointCount: number): FeatureMetrics {
  const metrics: FeatureMetrics = { pointCount };
  if (!isRecord(raw)) return metrics;
  if (typeof raw.pointCount === 'number' && Number.isFinite(raw.pointCount)) {
    metrics.pointCount = raw.pointCount;
  }
  for (const key of ['distanceMeters', 'perimeterMeters', 'areaSqMeters', 'radiusMeters'] as const) {
    const value = raw[key];
    if (typeof value === 'number' && Number.isFinite(value)) metrics[key] = value;
  }
  return metrics;
}

function normalizeFeature(raw: unknown, index: number, now: string): GeoFeature {
  if (!isRecord(raw)) throw invalid(`elemento #${index + 1} com estrutura inesperada.`);
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : null;
  if (!id) throw invalid(`elemento #${index + 1} sem identificador.`);
  const featureType =
    typeof raw.feature_type === 'string' &&
    FEATURE_TYPES.includes(raw.feature_type as FeatureType)
      ? (raw.feature_type as FeatureType)
      : null;
  if (!featureType) {
    throw invalid(`elemento #${index + 1} tem tipo desconhecido (${String(raw.feature_type)}).`);
  }
  const coordinates = normalizeCoordinates(raw.coordinates, index);
  const feature: GeoFeature = {
    id,
    project_id: typeof raw.project_id === 'string' ? raw.project_id : '',
    layer_id: typeof raw.layer_id === 'string' ? raw.layer_id : '',
    name:
      typeof raw.name === 'string' && raw.name.trim() ? raw.name : `Elemento #${index + 1}`,
    feature_type: featureType,
    coordinates,
    style: normalizeStyle(raw.style),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : now,
    updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : now,
  };
  if (raw.metrics !== undefined && raw.metrics !== null) {
    feature.metrics = normalizeMetrics(raw.metrics, coordinates.length);
  }
  if (typeof raw.description === 'string') feature.description = raw.description;
  if (typeof raw.folder === 'string') feature.folder = raw.folder;
  return feature;
}

/**
 * Lê e valida o texto de um arquivo `.jpsproj`. Lança erros em português com
 * mensagens claras para exibir ao usuário em caso de arquivo corrompido ou de
 * versão mais nova do que a suportada.
 */
export function parseProjectFile(text: string): ProjectFileData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw invalid('o conteúdo não é um JSON válido.');
  }
  if (!isRecord(raw)) throw invalid('estrutura inesperada.');
  if (raw.format !== PROJECT_FILE_FORMAT) {
    throw new Error('O arquivo selecionado não é um projeto do JPS EARTH 3D.');
  }
  const version = raw.version;
  if (typeof version !== 'number' || !Number.isFinite(version) || version < 1) {
    throw invalid('versão do formato ausente.');
  }
  if (version > PROJECT_FILE_VERSION) {
    throw new Error(
      `Arquivo criado em uma versão mais recente do JPS EARTH 3D (versão ${version}). Atualize o aplicativo para abri-lo.`
    );
  }
  if (!isRecord(raw.project) || typeof raw.project.name !== 'string' || !raw.project.name.trim()) {
    throw invalid('nome do projeto ausente.');
  }
  if (!Array.isArray(raw.layers)) throw invalid('lista de camadas ausente.');
  if (!Array.isArray(raw.features)) throw invalid('lista de elementos ausente.');

  const now = new Date().toISOString();
  const layers = raw.layers.map((layer, index) => normalizeLayer(layer, index, now));
  const features = raw.features.map((feature, index) => normalizeFeature(feature, index, now));

  const assets: Record<string, string> = {};
  if (isRecord(raw.assets)) {
    for (const [key, value] of Object.entries(raw.assets)) {
      if (typeof value === 'string' && value.length > 0) assets[key] = value;
    }
  }

  return {
    format: PROJECT_FILE_FORMAT,
    version: PROJECT_FILE_VERSION,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : now,
    project: {
      name: raw.project.name.trim(),
      description:
        typeof raw.project.description === 'string' ? raw.project.description : null,
    },
    layers,
    features,
    assets,
  };
}

/** Garante que o nome/caminho escolhido termine com `.jpsproj`. */
export function ensureProjectFileExtension(fileName: string): string {
  const trimmed = fileName.trim();
  if (!trimmed) return `projeto.${PROJECT_FILE_EXTENSION}`;
  return trimmed.toLowerCase().endsWith(`.${PROJECT_FILE_EXTENSION}`)
    ? trimmed
    : `${trimmed}.${PROJECT_FILE_EXTENSION}`;
}

/** Sugere um nome de arquivo seguro (sem caracteres inválidos do Windows) para o projeto. */
export function suggestProjectFileName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
    .slice(0, 80)
    .trim();
  return ensureProjectFileExtension(cleaned || 'jps-earth-3d-projeto');
}
