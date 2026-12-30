import { invoke } from '@tauri-apps/api/core';
import type {
  AppSettings,
  FavoriteItem,
  GeoFeature,
  LayerItem,
  ProjectItem,
  SearchHistoryItem,
} from '@/types/geo';
import { DEFAULT_MARKER_STYLE } from '@/utils/markerStyle';
import { DEFAULT_LABEL_STYLE } from '@/utils/labelStyle';

function getDefaultHistoricalDate(): string {
  const d = new Date();
  d.setDate(d.getDate() - 3);
  return d.toISOString().slice(0, 10);
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeImageryProvider: 'esri_world_imagery',
  qualityProfile: 'balanced',
  terrainEnabled: true,
  verticalExaggeration: 1.0,
  showAtmosphere: true,
  showGrid: false,
  sunLightingEnabled: false,
  sunHourUtc: 15,
  historicalDate: getDefaultHistoricalDate(),
  sceneMode: '3d',
  cesiumIonToken: '',
  openTopoDataEnabled: true,
  markerIconId: DEFAULT_MARKER_STYLE.iconId,
  markerColor: DEFAULT_MARKER_STYLE.color,
  markerIconScale: DEFAULT_MARKER_STYLE.scale,
  markerShowLabel: DEFAULT_MARKER_STYLE.showLabel,
  markerLabelFont: DEFAULT_MARKER_STYLE.fontFamily,
  markerLabelSize: DEFAULT_MARKER_STYLE.fontSize,
  markerLabelColor: DEFAULT_MARKER_STYLE.labelColor,
  labelFont: DEFAULT_LABEL_STYLE.fontFamily,
  labelFontSize: DEFAULT_LABEL_STYLE.fontSize,
  labelColor: DEFAULT_LABEL_STYLE.color,
};

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

const LS_PREFIX = 'jps_earth_3d_';

function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet<T>(key: string, val: T): void {
  localStorage.setItem(LS_PREFIX + key, JSON.stringify(val));
}

export interface GeoFileReadResult {
  file_name: string;
  extension: string;
  is_binary: boolean;
  content_utf8?: string | null;
  bytes_base64?: string | null;
}

export interface GeoResourceItem {
  href: string;
  data_url: string;
}

function toFeatureRecord(feature: GeoFeature) {
  return {
    id: feature.id,
    project_id: feature.project_id,
    layer_id: feature.layer_id,
    name: feature.name,
    feature_type: feature.feature_type,
    geometry_json: JSON.stringify({
      coordinates: feature.coordinates,
      description: feature.description,
      folder: feature.folder,
    }),
    style_json: JSON.stringify(feature.style),
    metrics_json: feature.metrics ? JSON.stringify(feature.metrics) : null,
    created_at: feature.created_at,
    updated_at: feature.updated_at,
  };
}

export const sqliteClient = {
  async getSettings(): Promise<AppSettings> {
    if (!isTauriRuntime()) {
      return { ...DEFAULT_SETTINGS, ...lsGet<Partial<AppSettings>>('settings', {}) };
    }
    const raw = await invoke<string | null>('db_get_setting', { key: 'app_settings' });
    if (!raw) return DEFAULT_SETTINGS;
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    if (!isTauriRuntime()) {
      lsSet('settings', settings);
      return;
    }
    await invoke('db_set_setting', {
      key: 'app_settings',
      value: JSON.stringify(settings),
    });
  },

  async listHistory(limit = 50): Promise<SearchHistoryItem[]> {
    if (!isTauriRuntime()) {
      return lsGet<SearchHistoryItem[]>('history', []).slice(0, limit);
    }
    return invoke<SearchHistoryItem[]>('db_list_history', { limit });
  },

  async addHistory(
    query: string,
    displayName: string,
    lat: number,
    lon: number,
    category?: string
  ): Promise<SearchHistoryItem> {
    if (!isTauriRuntime()) {
      const item: SearchHistoryItem = {
        id: crypto.randomUUID(),
        query,
        display_name: displayName,
        lat,
        lon,
        category: category ?? null,
        created_at: new Date().toISOString(),
      };
      const items = [item, ...lsGet<SearchHistoryItem[]>('history', [])].slice(0, 100);
      lsSet('history', items);
      return item;
    }
    return invoke<SearchHistoryItem>('db_add_history', {
      query,
      displayName,
      lat,
      lon,
      category: category ?? null,
    });
  },

  async clearHistory(): Promise<void> {
    if (!isTauriRuntime()) {
      lsSet('history', []);
      return;
    }
    await invoke('db_clear_history');
  },

  async listFavorites(): Promise<FavoriteItem[]> {
    if (!isTauriRuntime()) {
      return lsGet<FavoriteItem[]>('favorites', []);
    }
    return invoke<FavoriteItem[]>('db_list_favorites');
  },

  async addFavorite(fav: Omit<FavoriteItem, 'id' | 'created_at'>): Promise<FavoriteItem> {
    if (!isTauriRuntime()) {
      const item: FavoriteItem = {
        ...fav,
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
      };
      lsSet('favorites', [item, ...lsGet<FavoriteItem[]>('favorites', [])]);
      return item;
    }
    return invoke<FavoriteItem>('db_add_favorite', {
      name: fav.name,
      description: fav.description ?? null,
      lat: fav.lat,
      lon: fav.lon,
      altitude: fav.altitude,
      heading: fav.heading,
      pitch: fav.pitch,
    });
  },

  async deleteFavorite(id: string): Promise<void> {
    if (!isTauriRuntime()) {
      lsSet(
        'favorites',
        lsGet<FavoriteItem[]>('favorites', []).filter((f) => f.id !== id)
      );
      return;
    }
    await invoke('db_delete_favorite', { id });
  },

  async listProjects(): Promise<ProjectItem[]> {
    if (!isTauriRuntime()) {
      const existing = lsGet<ProjectItem[]>('projects', []);
      if (existing.length === 0) {
        const now = new Date().toISOString();
        const def: ProjectItem = {
          id: 'default-project',
          name: 'Projeto Principal',
          description: 'Espaço de trabalho padrão JPS EARTH 3D',
          created_at: now,
          updated_at: now,
        };
        lsSet('projects', [def]);
        lsSet('layers_default-project', [
          {
            id: 'default-layer',
            project_id: 'default-project',
            name: 'Anotações e Medições',
            layer_type: 'vector',
            visible: true,
            opacity: 1,
            source_format: null,
            created_at: now,
          },
        ]);
        return [def];
      }
      return existing;
    }
    return invoke<ProjectItem[]>('db_list_projects');
  },

  async createProject(name: string, description?: string): Promise<ProjectItem> {
    if (!isTauriRuntime()) {
      const now = new Date().toISOString();
      const proj: ProjectItem = {
        id: crypto.randomUUID(),
        name,
        description: description ?? null,
        created_at: now,
        updated_at: now,
      };
      lsSet('projects', [proj, ...lsGet<ProjectItem[]>('projects', [])]);
      lsSet(`layers_${proj.id}`, [
        {
          id: crypto.randomUUID(),
          project_id: proj.id,
          name: 'Camada Principal',
          layer_type: 'vector',
          visible: true,
          opacity: 1,
          source_format: null,
          created_at: now,
        },
      ]);
      return proj;
    }
    return invoke<ProjectItem>('db_create_project', {
      name,
      description: description ?? null,
    });
  },

  async deleteProject(id: string): Promise<void> {
    if (!isTauriRuntime()) {
      lsSet(
        'projects',
        lsGet<ProjectItem[]>('projects', []).filter((p) => p.id !== id)
      );
      return;
    }
    await invoke('db_delete_project', { id });
  },

  async listLayers(projectId: string): Promise<LayerItem[]> {
    if (!isTauriRuntime()) {
      return lsGet<LayerItem[]>(`layers_${projectId}`, []);
    }
    return invoke<LayerItem[]>('db_list_layers', { projectId });
  },

  async createLayer(
    projectId: string,
    name: string,
    layerType: string,
    sourceFormat?: string
  ): Promise<LayerItem> {
    if (!isTauriRuntime()) {
      const layer: LayerItem = {
        id: crypto.randomUUID(),
        project_id: projectId,
        name,
        layer_type: layerType,
        visible: true,
        opacity: 1,
        source_format: sourceFormat ?? null,
        created_at: new Date().toISOString(),
      };
      lsSet(`layers_${projectId}`, [...lsGet<LayerItem[]>(`layers_${projectId}`, []), layer]);
      return layer;
    }
    return invoke<LayerItem>('db_create_layer', {
      projectId,
      name,
      layerType,
      sourceFormat: sourceFormat ?? null,
    });
  },

  async updateLayer(id: string, visible: boolean, opacity: number, projectId?: string): Promise<void> {
    if (!isTauriRuntime()) {
      if (projectId) {
        const layers = lsGet<LayerItem[]>(`layers_${projectId}`, []).map((l) =>
          l.id === id ? { ...l, visible, opacity } : l
        );
        lsSet(`layers_${projectId}`, layers);
      }
      return;
    }
    await invoke('db_update_layer', { id, visible, opacity });
  },

  async deleteLayer(id: string, projectId?: string): Promise<void> {
    if (!isTauriRuntime()) {
      if (projectId) {
        lsSet(
          `layers_${projectId}`,
          lsGet<LayerItem[]>(`layers_${projectId}`, []).filter((l) => l.id !== id)
        );
      }
      return;
    }
    await invoke('db_delete_layer', { id });
  },

  async listFeatures(projectId: string): Promise<GeoFeature[]> {
    if (!isTauriRuntime()) {
      return lsGet<GeoFeature[]>(`features_${projectId}`, []);
    }
    const rows = await invoke<
      Array<{
        id: string;
        project_id: string;
        layer_id: string;
        name: string;
        feature_type: string;
        geometry_json: string;
        style_json: string;
        metrics_json?: string | null;
        created_at: string;
        updated_at: string;
      }>
    >('db_list_features', { projectId });

    return rows.map((r) => {
      const geom = JSON.parse(r.geometry_json);
      return {
        id: r.id,
        project_id: r.project_id,
        layer_id: r.layer_id,
        name: r.name,
        feature_type: r.feature_type as GeoFeature['feature_type'],
        coordinates: geom.coordinates ?? [],
        description: geom.description,
        folder: geom.folder,
        style: JSON.parse(r.style_json),
        metrics: r.metrics_json ? JSON.parse(r.metrics_json) : undefined,
        created_at: r.created_at,
        updated_at: r.updated_at,
      };
    });
  },

  async upsertFeature(feature: GeoFeature): Promise<void> {
    if (!isTauriRuntime()) {
      const existing = lsGet<GeoFeature[]>(`features_${feature.project_id}`, []);
      const idx = existing.findIndex((f) => f.id === feature.id);
      if (idx >= 0) {
        existing[idx] = feature;
      } else {
        existing.unshift(feature);
      }
      lsSet(`features_${feature.project_id}`, existing);
      return;
    }
    await invoke('db_upsert_feature', { feature: toFeatureRecord(feature) });
  },

  /** Insere/atualiza várias feições em uma única transação SQLite (importações grandes). */
  async upsertFeatures(features: GeoFeature[]): Promise<void> {
    if (features.length === 0) return;
    if (!isTauriRuntime()) {
      for (const feature of features) {
        await this.upsertFeature(feature);
      }
      return;
    }
    await invoke('db_upsert_features', { features: features.map(toFeatureRecord) });
  },

  /** Assets de ícones (data URLs) persistidos no SQLite e compartilhados entre feições. */
  async listAssets(): Promise<Record<string, string>> {
    if (!isTauriRuntime()) {
      return lsGet<Record<string, string>>('assets', {});
    }
    const rows = await invoke<Array<{ id: string; data_url: string }>>('db_list_assets');
    const out: Record<string, string> = {};
    for (const row of rows) out[row.id] = row.data_url;
    return out;
  },

  async saveAsset(id: string, dataUrl: string): Promise<void> {
    if (!isTauriRuntime()) {
      const assets = lsGet<Record<string, string>>('assets', {});
      assets[id] = dataUrl;
      lsSet('assets', assets);
      return;
    }
    await invoke('db_save_asset', { id, dataUrl });
  },

  async deleteFeature(id: string, projectId?: string): Promise<void> {
    if (!isTauriRuntime()) {
      if (projectId) {
        lsSet(
          `features_${projectId}`,
          lsGet<GeoFeature[]>(`features_${projectId}`, []).filter((f) => f.id !== id)
        );
      }
      return;
    }
    await invoke('db_delete_feature', { id });
  },

  async getStartupGeoFile(): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    return invoke<string | null>('get_startup_geo_file');
  },

  /** Arquivo `.jpsproj` recebido como argumento (duplo clique no Explorer). */
  async getStartupProjectFile(): Promise<string | null> {
    if (!isTauriRuntime()) return null;
    return invoke<string | null>('get_startup_project_file');
  },

  async readGeoFile(path: string): Promise<GeoFileReadResult> {
    return invoke<GeoFileReadResult>('read_geo_file', { path });
  },

  /** Lê ícones locais (arquivos irmãos/pasta images) referenciados por um KML avulso. */
  async readGeoIconResources(kmlPath: string, hrefs: string[]): Promise<GeoResourceItem[]> {
    if (!isTauriRuntime() || hrefs.length === 0) return [];
    try {
      return await invoke<GeoResourceItem[]>('read_geo_icon_resources', {
        kmlPath,
        hrefs,
      });
    } catch {
      return [];
    }
  },

  async writeGeoFile(path: string, content: string, isBase64 = false): Promise<void> {
    return invoke('write_geo_file', { path, content, isBase64 });
  },

  /** Lê um arquivo de projeto `.jpsproj` (JSON) do disco. */
  async readProjectFile(path: string): Promise<string> {
    return invoke<string>('read_project_file', { path });
  },

  /** Grava um arquivo de projeto `.jpsproj` (JSON) no disco. */
  async writeProjectFile(path: string, content: string): Promise<void> {
    return invoke('write_project_file', { path, content });
  },

  async backupDatabase(destPath: string): Promise<void> {
    return invoke('db_backup', { destPath });
  },

  async restoreDatabase(srcPath: string): Promise<void> {
    return invoke('db_restore', { srcPath });
  },
};
