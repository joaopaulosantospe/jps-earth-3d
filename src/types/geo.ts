export type QualityProfile = 'economic' | 'balanced' | 'high_performance';

export type LeftTab =
  | 'explore'
  | 'search'
  | 'favorites'
  | 'history'
  | 'projects'
  | 'layers'
  | 'imports';

export type ActiveTool =
  | 'navigate'
  | 'marker'
  | 'label'
  | 'point'
  | 'line'
  | 'polygon'
  | 'measure_distance'
  | 'measure_area'
  | 'measure_circle'
  | 'route'
  | 'inspect';

export type SceneViewMode = '3d' | '2d' | 'columbus';

export type ImageryProviderId =
  | 'esri_world_imagery'
  | 'nasa_gibs_blue_marble'
  | 'nasa_gibs_historical'
  | 'osm_standard'
  | 'carto_dark_matter'
  | 'cesium_ion_bing';

export interface SatelliteProviderConfig {
  id: ImageryProviderId;
  name: string;
  shortName: string;
  category: 'satellite' | 'hybrid' | 'cartographic';
  attribution: string;
  maxZoom: number;
  resolutionNote: string;
  requiresApiKey: boolean;
  apiKeyName?: string;
  licenseNote: string;
  enabled: boolean;
}

export interface ImageryLoadStatus {
  providerId: ImageryProviderId;
  providerName: string;
  attribution: string;
  tilesLoading: number;
  isLoading: boolean;
  hasError: boolean;
  lastError?: string;
}

export interface GeocodingResult {
  id: string;
  displayName: string;
  shortName: string;
  lat: number;
  lon: number;
  category: string;
  type: string;
  boundingBox?: [number, number, number, number]; // [south, north, west, east]
  source: 'nominatim' | 'viacep' | 'coordinates' | 'marcador';
  featureId?: string;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  display_name: string;
  lat: number;
  lon: number;
  category?: string | null;
  created_at: string;
}

export interface FavoriteItem {
  id: string;
  name: string;
  description?: string | null;
  lat: number;
  lon: number;
  altitude: number;
  heading: number;
  pitch: number;
  created_at: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LayerItem {
  id: string;
  project_id: string;
  name: string;
  layer_type: 'vector' | 'imported' | 'measurement' | string;
  visible: boolean;
  opacity: number;
  source_format?: string | null;
  created_at: string;
}

export type FeatureType = 'marker' | 'label' | 'point' | 'line' | 'polygon' | 'route';

export interface CoordPoint {
  lon: number;
  lat: number;
  alt?: number;
}

export interface FeatureStyle {
  color: string;
  width: number;
  fillOpacity: number;
  /** Marcador importado com estilo original (KML/KMZ). */
  imported?: boolean;
  /** Ícone em data URL (KMZ embutido, ícone padrão do Google Earth ou KML avulso). */
  iconUrl?: string;
  /** Referência a um asset salvo no SQLite (ícones de arquivos importados via Tauri). */
  iconRef?: string;
  iconScale?: number;
  iconHotSpotX?: number;
  iconHotSpotY?: number;
  iconHotSpotXUnits?: 'fraction' | 'pixels';
  iconHotSpotYUnits?: 'fraction' | 'pixels';
  /** Opacidade da linha (alfa KML). */
  lineOpacity?: number;
  lineOutlineColor?: string;
  lineOutlineWidth?: number;
  polygonFillColor?: string;
  polygonFillOpacity?: number;
  polygonFill?: boolean;
  polygonOutlineColor?: string;
  polygonOutlineWidth?: number;
  labelScale?: number;
  labelColor?: string;
  fontFamily?: string;
  fontSize?: number;
  iconId?: string;
  showLabel?: boolean;
  altitudeMode?: string;
  /**
   * Snapshot do estilo original do marcador, capturado automaticamente antes
   * da primeira alteração de estilo. Permite "Voltar ao original" mesmo após
   * fechar o aplicativo. Não é renderizado nem exportado.
   */
  originalStyle?: FeatureStyle;
}

export interface FeatureMetrics {
  distanceMeters?: number;
  perimeterMeters?: number;
  areaSqMeters?: number;
  radiusMeters?: number;
  pointCount: number;
}

export interface GroundOverlayItem {
  id: string;
  name: string;
  imageDataUrl: string;
  north: number;
  south: number;
  east: number;
  west: number;
  opacity: number;
  visible: boolean;
}

export interface GeoFeature {
  id: string;
  project_id: string;
  layer_id: string;
  name: string;
  feature_type: FeatureType;
  coordinates: CoordPoint[];
  style: FeatureStyle;
  metrics?: FeatureMetrics;
  description?: string;
  /** Caminho da pasta (Folder) original do KML, ex.: "Chave: G43725". */
  folder?: string;
  created_at: string;
  updated_at: string;
}

export interface CameraTelemetry {
  lat: number;
  lon: number;
  cameraAltitudeMeters: number;
  terrainElevationMeters: number | null;
  headingDeg: number;
  pitchDeg: number;
  scaleText: string;
}

export interface AppSettings {
  activeImageryProvider: ImageryProviderId;
  qualityProfile: QualityProfile;
  terrainEnabled: boolean;
  verticalExaggeration: number;
  showAtmosphere: boolean;
  showGrid: boolean;
  sunLightingEnabled: boolean;
  sunHourUtc: number;
  historicalDate: string;
  sceneMode: SceneViewMode;
  cesiumIonToken: string;
  openTopoDataEnabled: boolean;
  /** Modelo padrão dos novos marcadores (biblioteca interna). */
  markerIconId: string;
  /** Cor padrão dos novos marcadores. */
  markerColor: string;
  /** Tamanho padrão do ícone (multiplicador do SVG 32px). */
  markerIconScale: number;
  /** Exibir rótulo do marcador por padrão. */
  markerShowLabel: boolean;
  /** Fonte do rótulo do marcador. */
  markerLabelFont: string;
  /** Tamanho da fonte do rótulo em pixels. */
  markerLabelSize: number;
  /** Cor do texto do rótulo. */
  markerLabelColor: string;
  /** Fonte padrão dos rótulos independentes inseridos no globo. */
  labelFont: string;
  /** Tamanho da fonte padrão dos rótulos independentes (px). */
  labelFontSize: number;
  /** Cor padrão do texto dos rótulos independentes. */
  labelColor: string;
}
