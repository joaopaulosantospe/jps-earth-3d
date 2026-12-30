import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { open as tauriOpenDialog, save as tauriSaveDialog } from '@tauri-apps/plugin-dialog';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { emit } from '@tauri-apps/api/event';
import { Check, Palette, Type, Undo2, X as XIcon } from 'lucide-react';
import { TopBar } from '@/components/TopBar';
import { LeftSidebar } from '@/components/LeftSidebar';
import { RightInspector } from '@/components/RightInspector';
import { StatusFooter } from '@/components/StatusFooter';
import { SettingsModal } from '@/components/SettingsModal';
import { MarkerLibraryModal } from '@/components/MarkerLibraryModal';
import { LabelSettingsModal } from '@/components/LabelSettingsModal';
import { LayerFontModal } from '@/components/LayerFontModal';
import { FeatureBalloon } from '@/components/FeatureBalloon';
import { FeatureContextMenu } from '@/components/FeatureContextMenu';
import { TitleBar } from '@/components/TitleBar';
import { GlobeToolbar } from '@/components/GlobeToolbar';
import {
  UnsavedChangesModal,
  type UnsavedChangesReason,
} from '@/components/UnsavedChangesModal';
import { PhotoViewerModal } from '@/components/PhotoViewerModal';
import { RoutePlannerModal, type RouteRequest } from '@/components/RoutePlannerModal';
import { CesiumGlobe, type GlobeHandle } from '@/modules/globe/CesiumGlobe';
import {
  FlightSimulatorHUD,
  type FlightTelemetry,
} from '@/modules/globe/FlightSimulatorHUD';
import { DEFAULT_SETTINGS, isTauriRuntime, sqliteClient } from '@/database/sqliteClient';
import { getProviderConfig } from '@/services/imagery/providers';
import { searchGeographic } from '@/services/geocoding/geocodingService';
import {
  fetchElevationProfile,
  fetchPointElevation,
  type ElevationProfilePoint,
} from '@/services/elevation/elevationService';
import {
  exportFeaturesToGeoJSON,
  exportFeaturesToKML,
  exportFeaturesToKMZBase64,
  parseGeoJSON,
  parseGPX,
  parseKML,
  parseKMZBase64,
  parseKMZBuffer,
} from '@/utils/geoFormats';
import {
  buildKmlResourceMap,
  extractKmlExternalIconHrefs,
  hashAssetContent,
} from '@/utils/kmlResources';
import {
  formatArea,
  formatDistance,
  haversineDistanceMeters,
  polygonAreaSquareMeters,
  polygonPerimeterMeters,
  polylineDistanceMeters,
} from '@/utils/geodesy';
import {
  ensureProjectFileExtension,
  parseProjectFile,
  serializeProjectFile,
  suggestProjectFileName,
  PROJECT_FILE_EXTENSION,
} from '@/utils/projectFile';
import { buildMarkerIconDataUrl } from '@/utils/markerIcons';
import { buildNewMarkerStyle, restoreOriginalMarkerStyle } from '@/utils/markerStyle';
import { adjustFeatureFontSize } from '@/utils/featureFont';
import {
  applyFontToLayer,
  applyLabelStyleToLayer,
  applyStyleToLayerMarkers,
  isMarkerFeature,
  markersInLayer,
  type LayerLabelStylePatch,
} from '@/utils/layerStyle';
import {
  buildNewLabelStyle,
  getLabelOutlineColor,
  labelStyleFromSettings,
} from '@/utils/labelStyle';
import type {
  ActiveTool,
  AppSettings,
  CameraTelemetry,
  CoordPoint,
  FavoriteItem,
  FeatureStyle,
  FeatureType,
  GeoFeature,
  GeocodingResult,
  GroundOverlayItem,
  ImageryLoadStatus,
  LayerItem,
  LeftTab,
  ProjectItem,
  SearchHistoryItem,
} from '@/types/geo';

interface ToastState {
  message: string;
  kind: 'info' | 'success' | 'error';
  undoFeatureId?: string;
}

/** Associa cada projeto local ao último arquivo `.jpsproj` salvo/aberto. */
const PROJECT_PATHS_STORAGE_KEY = 'jps_earth_3d_project_paths';

function loadProjectFilePaths(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PROJECT_PATHS_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [projectId, path] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof path === 'string' && path.trim()) out[projectId] = path;
    }
    return out;
  } catch {
    return {};
  }
}

export function App() {
  const globeRef = useRef<GlobeHandle | null>(null);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<LeftTab>('favorites');
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [leftWidth, setLeftWidth] = useState(310);
  // Inspetor Geográfico inicia recolhido (só a faixa com o botão de expandir).
  const [rightCollapsed, setRightCollapsed] = useState(true);
  const [rightWidth, setRightWidth] = useState(290);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Splash screen: a janela "splash" fica visível enquanto o React monta.
  // Após 1,4s avisamos o Rust (evento "app-ready") para exibir a janela
  // principal e fechar o splash. O Rust tem um fallback de segurança.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if ('__TAURI_INTERNALS__' in window) {
        void emit('app-ready').catch(() => undefined);
      }
    }, 1400);
    return () => window.clearTimeout(timer);
  }, []);
  const [markerLibrary, setMarkerLibrary] = useState<{
    open: boolean;
    target: 'default' | 'selected';
  }>({ open: false, target: 'default' });
  const [labelSettingsOpen, setLabelSettingsOpen] = useState(false);
  /** Editor de estilo aberto pelo botão direito em uma camada. */
  const [layerStyleEditor, setLayerStyleEditor] = useState<{
    layerId: string;
    kind: 'font' | 'markers' | 'labels';
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [activeTool, setActiveTool] = useState<ActiveTool>('navigate');
  const [draftPoints, setDraftPoints] = useState<CoordPoint[]>([]);
  const [isTourPlaying, setIsTourPlaying] = useState(false);
  const [flightMode, setFlightMode] = useState(false);
  const [flightTelemetry, setFlightTelemetry] = useState<FlightTelemetry>({
    speedKnots: 0,
    altitudeMeters: 0,
    headingDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    throttlePct: 55,
  });
  const [groundOverlays] = useState<GroundOverlayItem[]>([]);
  const [elevationProfile, setElevationProfile] = useState<ElevationProfilePoint[]>([]);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [activePhoto, setActivePhoto] = useState<{ url: string; title: string } | null>(null);
  const [routeRequest, setRouteRequest] = useState<RouteRequest | null>(null);
  const [undoFeatureIds, setUndoFeatureIds] = useState<string[]>([]);
  /** Menu de contexto (botão direito) aberto sobre uma feição do globo. */
  const [featureMenu, setFeatureMenu] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('default-project');
  const [projectReady, setProjectReady] = useState(false);
  /** Incrementado para forçar recarga das camadas/feições do projeto atual (ex.: restaurar backup). */
  const [projectReloadKey, setProjectReloadKey] = useState(0);
  /** Projeto atual tem alterações ainda não gravadas no arquivo `.jpsproj`. */
  const [isProjectDirty, setIsProjectDirty] = useState(false);
  /** Arquivo `.jpsproj` associado ao projeto atual (se já salvo/aberto). */
  const [projectFilePath, setProjectFilePath] = useState<string | null>(null);
  /** Diálogo personalizado de alterações não salvas (fechar sistema / abrir projeto). */
  const [unsavedPrompt, setUnsavedPrompt] = useState<UnsavedChangesReason | null>(null);
  const [unsavedPromptBusy, setUnsavedPromptBusy] = useState(false);
  // Lê a associação projeto → arquivo `.jpsproj` uma única vez (inicializador lazy).
  const [initialProjectFilePaths] = useState<Record<string, string>>(loadProjectFilePaths);
  const projectFilePathsRef = useRef<Record<string, string>>(initialProjectFilePaths);
  const pendingPromptActionRef = useRef<UnsavedChangesReason | null>(null);
  /** No navegador, evita o aviso nativo duplicado depois de o usuário decidir no diálogo próprio. */
  const allowBrowserUnloadRef = useRef(false);
  const isProjectDirtyRef = useRef(false);
  isProjectDirtyRef.current = isProjectDirty;
  /** IDs dos projetos com alterações ainda não gravadas no arquivo `.jpsproj`. */
  const dirtyProjectIdsRef = useRef<Set<string>>(new Set());
  const activeProjectIdRef = useRef(activeProjectId);
  activeProjectIdRef.current = activeProjectId;
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [features, setFeatures] = useState<GeoFeature[]>([]);
  /**
   * Cópia síncrona das feições para edições em lote consecutivas (sliders,
   * cliques rápidos) não sobrescreverem umas às outras antes do próximo render.
   */
  const featuresRef = useRef<GeoFeature[]>([]);
  featuresRef.current = features;
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
  const [selectedFeatureId, setSelectedFeatureId] = useState<string | null>(null);
  const [balloonDismissedId, setBalloonDismissedId] = useState<string | null>(null);

  const [inspectedPoint, setInspectedPoint] = useState<{
    lat: number;
    lon: number;
    elevationMeters: number | null;
    source: string;
  } | null>(null);

  const [telemetry, setTelemetry] = useState<CameraTelemetry>({
    lat: -15.7801,
    lon: -47.9292,
    cameraAltitudeMeters: 19_000_000,
    terrainElevationMeters: null,
    headingDeg: 0,
    pitchDeg: -90,
    scaleText: '~2.000 km',
  });

  const [imageryStatus, setImageryStatus] = useState<ImageryLoadStatus>({
    providerId: 'esri_world_imagery',
    providerName: 'ESRI Satélite',
    attribution: 'Esri, Maxar, Earthstar Geographics',
    tilesLoading: 0,
    isLoading: false,
    hasError: false,
  });

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (
      message: string,
      kind: ToastState['kind'] = 'info',
      undoFeatureId?: string
    ) => {
      setToast({ message, kind, undoFeatureId });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, undoFeatureId ? 6500 : 3800);
    },
    []
  );

  // Load initial state from SQLite
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [loadedSettings, loadedProjects, loadedFavs, loadedHist, loadedAssets] =
          await Promise.all([
            sqliteClient.getSettings(),
            sqliteClient.listProjects(),
            sqliteClient.listFavorites(),
            sqliteClient.listHistory(),
            sqliteClient.listAssets(),
          ]);
        if (!mounted) return;
        setSettings(loadedSettings);
        setProjects(loadedProjects);
        setFavorites(loadedFavs);
        setHistory(loadedHist);
        setAssetUrls(loadedAssets);
        if (loadedProjects.length > 0) {
          setActiveProjectId(loadedProjects[0].id);
        }
      } catch (err) {
        console.error('Erro ao inicializar dados locais:', err);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const markProjectDirty = useCallback((projectId?: string) => {
    const target = projectId ?? activeProjectIdRef.current;
    if (!target) return;
    dirtyProjectIdsRef.current.add(target);
    if (target === activeProjectIdRef.current) {
      isProjectDirtyRef.current = true;
      setIsProjectDirty(true);
    }
  }, []);

  const persistProjectPath = useCallback((projectId: string, path: string | null) => {
    const next = { ...projectFilePathsRef.current };
    if (path) next[projectId] = path;
    else delete next[projectId];
    projectFilePathsRef.current = next;
    try {
      localStorage.setItem(PROJECT_PATHS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* localStorage indisponível: associação vale só nesta sessão */
    }
  }, []);

  // Load layers & features when activeProjectId changes
  useEffect(() => {
    if (!activeProjectId) return;
    let mounted = true;
    setProjectReady(false);
    // Cada projeto mantém seu próprio estado de alterações em relação ao arquivo.
    const projectDirty = dirtyProjectIdsRef.current.has(activeProjectId);
    isProjectDirtyRef.current = projectDirty;
    setIsProjectDirty(projectDirty);
    setProjectFilePath(projectFilePathsRef.current[activeProjectId] ?? null);
    setUndoFeatureIds([]);
    setSelectedFeatureId(null);
    setFeatureMenu(null);
    (async () => {
      try {
        const [loadedLayers, loadedFeatures] = await Promise.all([
          sqliteClient.listLayers(activeProjectId),
          sqliteClient.listFeatures(activeProjectId),
        ]);
        if (!mounted) return;
        setLayers(loadedLayers);
        setFeatures(loadedFeatures);
        setSelectedFeatureId(null);
      } catch (err) {
        console.error('Erro ao carregar projeto:', err);
      } finally {
        if (mounted) setProjectReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [activeProjectId, projectReloadKey]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      void sqliteClient.saveSettings(next);
      return next;
    });
  }, []);

  const handleSelectTool = useCallback((tool: ActiveTool) => {
    globeRef.current?.cancelDrawing();
    setActiveTool(tool);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (isTauriRuntime()) {
      const win = getCurrentWindow();
      const current = await win.isFullscreen();
      await win.setFullscreen(!current);
      setIsFullscreen(!current);
    } else {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    }
  }, []);

  const handleUndoFeature = useCallback(
    async (targetId?: string) => {
      const idToRemove = targetId ?? undoFeatureIds[0];
      if (!idToRemove) return;
      await sqliteClient.deleteFeature(idToRemove, activeProjectId);
      setFeatures((prev) => prev.filter((f) => f.id !== idToRemove));
      setUndoFeatureIds((prev) => prev.filter((id) => id !== idToRemove));
      if (selectedFeatureId === idToRemove) setSelectedFeatureId(null);
      setToast(null);
      markProjectDirty(activeProjectId);
    },
    [undoFeatureIds, activeProjectId, selectedFeatureId, markProjectDirty]
  );

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function stripHtmlText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

  // Search handler
  const handleSubmitSearch = useCallback(async () => {
    const rawQ = searchQuery.trim();
    if (!rawQ) return;
    setIsSearching(true);
    setSearchError(null);
    setActiveTab('search');
    if (leftCollapsed) setLeftCollapsed(false);

    try {
      const normQ = normalizeSearchText(rawQ);
      const localMatches: GeocodingResult[] = [];
      for (const f of features) {
        if (f.coordinates.length === 0) continue;
        const plainDesc = f.description ? stripHtmlText(f.description) : '';
        const haystack = normalizeSearchText(
          `${f.name} ${f.folder ?? ''} ${plainDesc}`
        );
        if (haystack.includes(normQ)) {
          const c = f.coordinates[0];
          const detailParts = [f.folder, plainDesc.slice(0, 120)].filter(Boolean);
          localMatches.push({
            id: `feat-${f.id}`,
            featureId: f.id,
            shortName: f.name,
            displayName:
              detailParts.length > 0
                ? detailParts.join(' — ')
                : `${
                    f.feature_type === 'label' ? 'Rótulo' : 'Marcador'
                  } (${c.lat.toFixed(5)}, ${c.lon.toFixed(5)})`,
            lat: c.lat,
            lon: c.lon,
            category: f.feature_type,
            type: f.feature_type,
            source: 'marcador',
          });
          if (localMatches.length >= 25) break;
        }
      }

      let remoteResults: GeocodingResult[] = [];
      let remoteError: string | null = null;
      try {
        remoteResults = await searchGeographic(rawQ);
      } catch (err) {
        remoteError =
          err instanceof Error ? err.message : 'Erro na pesquisa geográfica.';
      }

      const combined = [...localMatches, ...remoteResults];
      setSearchResults(combined);

      if (combined.length === 0) {
        setSearchError(
          remoteError ?? 'Nenhum local ou marcador encontrado para a consulta informada.'
        );
      } else {
        const top = combined[0];
        if (top.featureId) {
          const feat = features.find((f) => f.id === top.featureId);
          if (feat) {
            globeRef.current?.flyToFeature(feat);
            setSelectedFeatureId(feat.id);
            setBalloonDismissedId(null);
            setRightCollapsed(false);
          }
        } else {
          globeRef.current?.flyTo(
            top.lat,
            top.lon,
            top.source === 'coordinates' ? 12_000 : 18_000
          );
        }
        const histItem = await sqliteClient.addHistory(
          rawQ,
          top.displayName,
          top.lat,
          top.lon,
          top.category
        );
        setHistory((prev) => [histItem, ...prev.slice(0, 49)]);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Erro na pesquisa geográfica.');
    } finally {
      setIsSearching(false);
    }
  }, [searchQuery, leftCollapsed, features]);

  const handleSelectSearchResult = useCallback(
    (res: GeocodingResult) => {
      if (res.featureId) {
        const feat = features.find((f) => f.id === res.featureId);
        if (feat) {
          globeRef.current?.flyToFeature(feat);
          setSelectedFeatureId(feat.id);
          setBalloonDismissedId(null);
          setRightCollapsed(false);
          return;
        }
      }
      globeRef.current?.flyTo(res.lat, res.lon, 10_000);
    },
    [features]
  );

  const handleSaveResultToFavorites = useCallback(
    async (res: GeocodingResult) => {
      const fav = await sqliteClient.addFavorite({
        name: res.shortName,
        description: res.displayName,
        lat: res.lat,
        lon: res.lon,
        altitude: 10_000,
        heading: 0,
        pitch: -55,
      });
      setFavorites((prev) => [fav, ...prev]);
      showToast(`"${res.shortName}" salvo nos Favoritos.`, 'success');
    },
    [showToast]
  );

  const handleSaveCurrentViewAsFavorite = useCallback(
    async (name: string) => {
      const fav = await sqliteClient.addFavorite({
        name,
        description: 'Vista salva manualmente',
        lat: telemetry.lat,
        lon: telemetry.lon,
        altitude: telemetry.cameraAltitudeMeters,
        heading: telemetry.headingDeg,
        pitch: telemetry.pitchDeg,
      });
      setFavorites((prev) => [fav, ...prev]);
      showToast(`Favorito "${name}" salvo.`, 'success');
    },
    [telemetry, showToast]
  );

  const handleInspectLocation = useCallback(
    async (lat: number, lon: number, alt: number | null) => {
      setRightCollapsed(false);
      setInspectedPoint({
        lat,
        lon,
        elevationMeters: alt,
        source: settings.openTopoDataEnabled ? 'Consultando SRTM 90m...' : 'Elipsoide WGS84',
      });
      if (settings.openTopoDataEnabled) {
        const res = await fetchPointElevation(lat, lon);
        setInspectedPoint({
          lat,
          lon,
          elevationMeters: res.elevationMeters ?? alt,
          source: res.source,
        });
      }
    },
    [settings.openTopoDataEnabled]
  );

  const handleCreateFeatureFromTool = useCallback(
    async (tool: ActiveTool, points: CoordPoint[]) => {
      const targetLayer = layers[0];
      if (!targetLayer) return;

      const featureType: FeatureType =
        tool === 'marker'
          ? 'marker'
          : tool === 'label'
          ? 'label'
          : tool === 'point'
          ? 'point'
          : tool === 'polygon' || tool === 'measure_area' || tool === 'measure_circle'
          ? 'polygon'
          : tool === 'route'
          ? 'route'
          : 'line';

      let finalPoints = points;
      let radiusMeters: number | undefined;
      if (tool === 'measure_circle' && points.length === 2) {
        const [center, edge] = points;
        radiusMeters = haversineDistanceMeters(center, edge);
        const steps = 48;
        const earthR = 6371008.8;
        const lat1 = (center.lat * Math.PI) / 180;
        const lon1 = (center.lon * Math.PI) / 180;
        const angDist = radiusMeters / earthR;
        finalPoints = Array.from({ length: steps }, (_, i) => {
          const brng = (2 * Math.PI * i) / steps;
          const lat2 = Math.asin(
            Math.sin(lat1) * Math.cos(angDist) +
              Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng)
          );
          const lon2 =
            lon1 +
            Math.atan2(
              Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1),
              Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
            );
          return {
            lat: (lat2 * 180) / Math.PI,
            lon: (lon2 * 180) / Math.PI,
          };
        });
      }

      const labelMap: Record<FeatureType, string> = {
        marker: 'Marcador',
        label: 'Rótulo',
        point: 'Ponto',
        line: 'Linha / Medição',
        polygon: tool === 'measure_circle' ? 'Círculo / Raio' : 'Polígono / Área',
        route: 'Rota',
      };

      const count = features.filter((f) => f.feature_type === featureType).length + 1;
      const now = new Date().toISOString();

      const metrics =
        featureType === 'line' || featureType === 'route'
          ? {
              distanceMeters: polylineDistanceMeters(finalPoints),
              pointCount: finalPoints.length,
            }
          : featureType === 'polygon'
          ? {
              perimeterMeters: polygonPerimeterMeters(finalPoints),
              areaSqMeters: polygonAreaSquareMeters(finalPoints),
              radiusMeters,
              pointCount: finalPoints.length,
            }
          : { pointCount: finalPoints.length };

      const newFeature: GeoFeature = {
        id: crypto.randomUUID(),
        project_id: activeProjectId,
        layer_id: targetLayer.id,
        name: `${labelMap[featureType]} #${count}`,
        feature_type: featureType,
        coordinates: finalPoints,
        style:
          featureType === 'label'
            ? buildNewLabelStyle(settings)
            : featureType === 'marker' || featureType === 'point'
            ? buildNewMarkerStyle(settings)
            : {
                color:
                  featureType === 'route'
                    ? '#5CE1E6'
                    : featureType === 'polygon'
                    ? '#00A3FF'
                    : '#38BDF8',
                width: 3,
                fillOpacity: 0.28,
              },
        metrics,
        created_at: now,
        updated_at: now,
      };

      await sqliteClient.upsertFeature(newFeature);
      setFeatures((prev) => [newFeature, ...prev]);
      setUndoFeatureIds((prev) => [newFeature.id, ...prev.slice(0, 19)]);
      setSelectedFeatureId(newFeature.id);
      setRightCollapsed(false);
      markProjectDirty(activeProjectId);
      if (
        featureType !== 'marker' &&
        featureType !== 'point' &&
        featureType !== 'label'
      ) {
        setActiveTool('navigate');
      }
      showToast(`${newFeature.name} salvo no projeto.`, 'success', newFeature.id);
    },
    [activeProjectId, layers, features, settings, showToast, markProjectDirty]
  );

  const handleUpdateFeature = useCallback(
    async (updated: GeoFeature) => {
      const withTime = { ...updated, updated_at: new Date().toISOString() };
      setFeatures((prev) => prev.map((f) => (f.id === withTime.id ? withTime : f)));
      await sqliteClient.upsertFeature(withTime);
      markProjectDirty();
    },
    [markProjectDirty]
  );

  /**
   * Persiste e aplica um lote de feições atualizadas (estilo em lote). Atualiza
   * o estado imediatamente para o Cesium recriar as entidades no mapa.
   */
  const commitLayerFeatureUpdates = useCallback(
    async (updated: GeoFeature[], message: string) => {
      if (updated.length === 0) return 0;
      const byId = new Map(updated.map((f) => [f.id, f]));
      const next = featuresRef.current.map((f) => byId.get(f.id) ?? f);
      featuresRef.current = next;
      setFeatures(next);
      await sqliteClient.upsertFeatures(updated);
      markProjectDirty();
      showToast(
        message,
        'success'
      );
      return updated.length;
    },
    [showToast, markProjectDirty]
  );

  /**
   * Altera o estilo de todos os marcadores de uma camada de uma vez
   * (menu da camada, Inspetor ou Biblioteca de Marcadores).
   */
  const handleUpdateLayerMarkersStyle = useCallback(
    async (layerId: string, patchStyle: (style: FeatureStyle) => FeatureStyle) => {
      const updated = applyStyleToLayerMarkers(featuresRef.current, layerId, patchStyle);
      if (updated.length === 0) return 0;
      return commitLayerFeatureUpdates(
        updated,
        updated.length === 1
          ? 'Estilo aplicado ao marcador da camada.'
          : `Estilo aplicado a ${updated.length} marcadores da camada.`
      );
    },
    [commitLayerFeatureUpdates]
  );

  /** Altera fonte, tamanho, cor e visibilidade dos rótulos de uma camada. */
  const handleUpdateLayerLabels = useCallback(
    async (layerId: string, patch: LayerLabelStylePatch) => {
      const updated = applyLabelStyleToLayer(featuresRef.current, layerId, patch);
      if (updated.length === 0) return 0;
      return commitLayerFeatureUpdates(
        updated,
        updated.length === 1
          ? 'Rótulos do item da camada atualizados.'
          : `Rótulos de ${updated.length} itens da camada atualizados.`
      );
    },
    [commitLayerFeatureUpdates]
  );

  /** Altera a fonte de todos os textos/rótulos de uma camada. */
  const handleUpdateLayerFont = useCallback(
    async (layerId: string, fontFamily: string) => {
      const updated = applyFontToLayer(featuresRef.current, layerId, fontFamily);
      if (updated.length === 0) return 0;
      return commitLayerFeatureUpdates(
        updated,
        updated.length === 1
          ? 'Fonte aplicada ao item da camada.'
          : `Fonte aplicada a ${updated.length} itens da camada.`
      );
    },
    [commitLayerFeatureUpdates]
  );

  const handleDeleteFeature = useCallback(
    async (id: string) => {
      await sqliteClient.deleteFeature(id, activeProjectId);
      setFeatures((prev) => prev.filter((f) => f.id !== id));
      if (selectedFeatureId === id) setSelectedFeatureId(null);
      markProjectDirty(activeProjectId);
    },
    [activeProjectId, selectedFeatureId, markProjectDirty]
  );

  const finalizeImportedFeatures = useCallback(
    async (fileName: string, ext: string, parsedFeatures: GeoFeature[]) => {
      const newLayer = await sqliteClient.createLayer(
        activeProjectId,
        fileName,
        'imported',
        ext
      );
      let assigned = parsedFeatures.map((f) => ({
        ...f,
        layer_id: newLayer.id,
      }));

      // Ícones (data URLs) são salvos uma única vez na tabela `assets` e referenciados
      // por `iconRef`, evitando repetir base64 em cada feição importada.
      const newAssets: Array<{ id: string; dataUrl: string }> = [];
      if (isTauriRuntime()) {
        const idByDataUrl = new Map<string, string>();
        for (const [id, url] of Object.entries(assetUrls)) {
          if (!idByDataUrl.has(url)) idByDataUrl.set(url, id);
        }
        assigned = await Promise.all(
          assigned.map(async (f) => {
            const iconUrl = f.style.iconUrl;
            if (!iconUrl || !iconUrl.startsWith('data:')) return f;
            let assetId = idByDataUrl.get(iconUrl);
            if (!assetId) {
              assetId = await hashAssetContent(iconUrl);
              idByDataUrl.set(iconUrl, assetId);
              if (!assetUrls[assetId] && !newAssets.some((a) => a.id === assetId)) {
                newAssets.push({ id: assetId, dataUrl: iconUrl });
              }
            }
            const nextStyle = { ...f.style };
            delete nextStyle.iconUrl;
            nextStyle.iconRef = assetId;
            return { ...f, style: nextStyle };
          })
        );
        for (const asset of newAssets) {
          await sqliteClient.saveAsset(asset.id, asset.dataUrl);
        }
        if (newAssets.length > 0) {
          setAssetUrls((prev) => {
            const next = { ...prev };
            for (const asset of newAssets) next[asset.id] = asset.dataUrl;
            return next;
          });
        }
      }

      await sqliteClient.upsertFeatures(assigned);
      setLayers((prev) => [...prev, newLayer]);
      setFeatures((prev) => [...assigned, ...prev]);
      markProjectDirty(activeProjectId);
      if (assigned.length > 0) {
        // Enquadra todo o conteúdo importado, como o Google Earth ao abrir o arquivo
        globeRef.current?.flyToFeatures(assigned);
      }
      showToast(
        `Importado "${fileName}" (${assigned.length} elementos).`,
        'success'
      );
    },
    [activeProjectId, assetUrls, showToast, markProjectDirty]
  );

  const importBrowserFile = useCallback(
    async (file: File) => {
      const fileName = file.name;
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      let importedFeatures: GeoFeature[] = [];

      if (ext === 'geojson' || ext === 'json') {
        importedFeatures = parseGeoJSON(await file.text(), activeProjectId, '__pending__');
      } else if (ext === 'kml') {
        importedFeatures = parseKML(await file.text(), activeProjectId, '__pending__');
      } else if (ext === 'kmz') {
        importedFeatures = await parseKMZBuffer(
          await file.arrayBuffer(),
          activeProjectId,
          '__pending__'
        );
      } else if (ext === 'gpx') {
        importedFeatures = parseGPX(await file.text(), activeProjectId, '__pending__');
      } else {
        throw new Error(`Formato não suportado: .${ext}`);
      }

      await finalizeImportedFeatures(fileName, ext, importedFeatures);
    },
    [activeProjectId, finalizeImportedFeatures]
  );

  const importGeoFromPath = useCallback(
    async (selected: string) => {
      const readRes = await sqliteClient.readGeoFile(selected);
      const fileName = readRes.file_name;
      const ext = readRes.extension;
      const textContent = readRes.content_utf8 ?? '';
      const base64Content = readRes.bytes_base64 ?? '';

      let importedFeatures: GeoFeature[] = [];
      if (ext === 'geojson' || ext === 'json') {
        importedFeatures = parseGeoJSON(textContent, activeProjectId, '__pending__');
      } else if (ext === 'kml') {
        const iconHrefs = extractKmlExternalIconHrefs(textContent);
        let resources: Map<string, string> | undefined;
        if (iconHrefs.length > 0) {
          const items = await sqliteClient.readGeoIconResources(selected, iconHrefs);
          if (items.length > 0) resources = buildKmlResourceMap(items);
        }
        importedFeatures = parseKML(textContent, activeProjectId, '__pending__', resources);
      } else if (ext === 'kmz') {
        importedFeatures = await parseKMZBase64(
          base64Content,
          activeProjectId,
          '__pending__'
        );
      } else if (ext === 'gpx') {
        importedFeatures = parseGPX(textContent, activeProjectId, '__pending__');
      } else {
        throw new Error(`Formato não suportado: .${ext}`);
      }
      await finalizeImportedFeatures(fileName, ext, importedFeatures);
    },
    [activeProjectId, finalizeImportedFeatures]
  );

  const startupFileHandled = useRef(false);
  useEffect(() => {
    if (!isTauriRuntime() || startupFileHandled.current || !projectReady) return;
    startupFileHandled.current = true;
    (async () => {
      try {
        const startupFile = await sqliteClient.getStartupGeoFile();
        if (startupFile) await importGeoFromPath(startupFile);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Erro ao abrir arquivo geográfico.',
          'error'
        );
      }
    })();
  }, [projectReady, importGeoFromPath, showToast]);

  // Import KML / KMZ / GeoJSON / GPX
  const handleImportFile = useCallback(async () => {
    try {
      if (isTauriRuntime()) {
        const selected = await tauriOpenDialog({
          multiple: false,
          filters: [
            {
              name: 'Arquivos Geográficos',
              extensions: ['kml', 'kmz', 'geojson', 'json', 'gpx'],
            },
          ],
        });
        if (!selected || typeof selected !== 'string') return;
        await importGeoFromPath(selected);
      } else {
        const file = await new Promise<File | null>((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.kml,.kmz,.geojson,.json,.gpx';
          input.style.display = 'none';
          document.body.appendChild(input);
          const cleanup = () => input.remove();
          input.onchange = () => {
            const f = input.files?.[0] ?? null;
            cleanup();
            resolve(f);
          };
          input.addEventListener('cancel', () => {
            cleanup();
            resolve(null);
          });
          input.click();
        });
        if (!file) return;
        await importBrowserFile(file);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao importar arquivo geográfico.',
        'error'
      );
    }
  }, [importGeoFromPath, importBrowserFile, showToast]);

  // Export KML / KMZ / GeoJSON
  const handleExportFile = useCallback(
    async (format: 'kml' | 'kmz' | 'geojson') => {
      if (features.length === 0) {
        showToast('Nenhuma feição no projeto para exportar.', 'error');
        return;
      }
      try {
        const projName =
          projects.find((p) => p.id === activeProjectId)?.name || 'jps-earth-3d';
        const isBase64 = format === 'kmz';
        const payload =
          format === 'geojson'
            ? exportFeaturesToGeoJSON(features)
            : format === 'kml'
            ? exportFeaturesToKML(features, projName)
            : await exportFeaturesToKMZBase64(features, projName);

        if (isTauriRuntime()) {
          const dest = await tauriSaveDialog({
            defaultPath: `jps-earth-export.${format}`,
            filters: [{ name: format.toUpperCase(), extensions: [format] }],
          });
          if (!dest) return;
          await sqliteClient.writeGeoFile(dest, payload, isBase64);
          showToast(`Exportado com sucesso em .${format.toUpperCase()}.`, 'success');
        } else {
          const blob = isBase64
            ? new Blob(
                [Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))],
                { type: 'application/vnd.google-earth.kmz' }
              )
            : new Blob([payload], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `jps-earth-export.${format}`;
          a.click();
          URL.revokeObjectURL(url);
          showToast(`Download .${format.toUpperCase()} iniciado.`, 'success');
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Erro ao exportar arquivo.',
          'error'
        );
      }
    },
    [features, projects, activeProjectId, showToast]
  );

  // SQLite Backup & Restore
  const handleBackupDb = useCallback(async () => {
    if (!isTauriRuntime()) {
      showToast('Backup SQLite disponível no aplicativo desktop Tauri.', 'info');
      return;
    }
    try {
      const dest = await tauriSaveDialog({
        defaultPath: 'jps-earth-3d-backup.sqlite',
        filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }],
      });
      if (!dest) return;
      await sqliteClient.backupDatabase(dest);
      showToast('Backup SQLite criado com sucesso.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Falha no backup.', 'error');
    }
  }, [showToast]);

  const handleRestoreDb = useCallback(async () => {
    if (!isTauriRuntime()) {
      showToast('Restauração SQLite disponível no aplicativo desktop Tauri.', 'info');
      return;
    }
    try {
      const src = await tauriOpenDialog({
        multiple: false,
        filters: [{ name: 'SQLite Database', extensions: ['sqlite', 'db'] }],
      });
      if (!src || typeof src !== 'string') return;
      await sqliteClient.restoreDatabase(src);
      const [loadedProjects, loadedFavs, loadedHist] = await Promise.all([
        sqliteClient.listProjects(),
        sqliteClient.listFavorites(),
        sqliteClient.listHistory(),
      ]);
      setProjects(loadedProjects);
      setFavorites(loadedFavs);
      setHistory(loadedHist);
      // O backup restaurado pode não corresponder mais aos arquivos .jpsproj associados.
      projectFilePathsRef.current = {};
      try {
        localStorage.removeItem(PROJECT_PATHS_STORAGE_KEY);
      } catch {
        /* localStorage indisponível */
      }
      setProjectFilePath(null);
      dirtyProjectIdsRef.current.clear();
      isProjectDirtyRef.current = false;
      setIsProjectDirty(false);
      if (loadedProjects[0]) {
        setActiveProjectId(loadedProjects[0].id);
        setProjectReloadKey((k) => k + 1);
      }
      showToast('Banco de dados restaurado com sucesso.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao restaurar backup.',
        'error'
      );
    }
  }, [showToast]);

  // ---------------------------------------------------------------------------
  // Projeto: Salvar / Salvar como / Abrir / Finalizar Sistema
  // ---------------------------------------------------------------------------

  /** Serializa o projeto atual e grava em um arquivo `.jpsproj`. */
  const saveProject = useCallback(
    async (mode: 'save' | 'saveAs'): Promise<boolean> => {
      const project = projects.find((p) => p.id === activeProjectId);
      const projectName = project?.name?.trim() || 'Projeto';
      const existingPath = projectFilePathsRef.current[activeProjectId] ?? null;
      try {
        const content = serializeProjectFile({
          project: {
            name: projectName,
            description: project?.description ?? null,
          },
          layers,
          features,
          assetUrls,
        });

        if (isTauriRuntime()) {
          // "Salvar" sobrescreve o arquivo já associado; sem arquivo (ou em
          // "Salvar como") pergunta o destino ao usuário.
          let dest: string | null = mode === 'save' ? existingPath : null;
          if (!dest) {
            const chosen = await tauriSaveDialog({
              title: mode === 'saveAs' ? 'Salvar projeto como' : 'Salvar projeto',
              defaultPath: existingPath ?? suggestProjectFileName(projectName),
              filters: [
                { name: 'Projeto JPS EARTH 3D', extensions: [PROJECT_FILE_EXTENSION] },
              ],
            });
            if (!chosen || typeof chosen !== 'string') return false;
            dest = ensureProjectFileExtension(chosen);
          }
          await sqliteClient.writeProjectFile(dest, content);
          persistProjectPath(activeProjectId, dest);
          setProjectFilePath(dest);
        } else {
          // Navegador: baixa o arquivo `.jpsproj` (sem acesso a caminhos do disco).
          let fileName: string | null = mode === 'save' ? existingPath : null;
          if (!fileName) {
            const suggested = suggestProjectFileName(projectName);
            const answer =
              typeof window.prompt === 'function'
                ? window.prompt('Nome do arquivo do projeto:', suggested)
                : suggested;
            if (answer === null) return false;
            fileName = ensureProjectFileExtension(answer.trim() || suggested);
          }
          const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          a.click();
          URL.revokeObjectURL(url);
          persistProjectPath(activeProjectId, fileName);
          setProjectFilePath(fileName);
        }

        dirtyProjectIdsRef.current.delete(activeProjectId);
        if (activeProjectId === activeProjectIdRef.current) {
          isProjectDirtyRef.current = false;
          setIsProjectDirty(false);
        }
        showToast(`Projeto "${projectName}" salvo com sucesso.`, 'success');
        return true;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Não foi possível salvar o projeto.',
          'error'
        );
        return false;
      }
    },
    [activeProjectId, assetUrls, features, layers, persistProjectPath, projects, showToast]
  );

  const handleSaveProject = useCallback(() => saveProject('save'), [saveProject]);
  const handleSaveProjectAs = useCallback(() => saveProject('saveAs'), [saveProject]);

  /**
   * Carrega o conteúdo de um `.jpsproj` como um novo projeto local (com novos
   * IDs para evitar colisões no SQLite) e o torna o projeto ativo.
   */
  const loadProjectFromFile = useCallback(
    async (content: string, filePath: string | null) => {
      const data = parseProjectFile(content);

      const existingNames = new Set(projects.map((p) => p.name.trim().toLowerCase()));
      let name = data.project.name.trim() || 'Projeto importado';
      if (existingNames.has(name.toLowerCase())) {
        let n = 2;
        while (existingNames.has(`${name} (${n})`.toLowerCase())) n += 1;
        name = `${name} (${n})`;
      }

      const project = await sqliteClient.createProject(
        name,
        data.project.description ?? undefined
      );
      try {
        const defaultLayers = await sqliteClient.listLayers(project.id);

        const layerIdMap = new Map<string, string>();
        let fallbackLayerId: string | null = null;
        for (const layer of data.layers) {
          const created = await sqliteClient.createLayer(
            project.id,
            layer.name || 'Camada',
            layer.layer_type || 'vector',
            layer.source_format ?? undefined
          );
          if (!layer.visible || layer.opacity !== 1) {
            await sqliteClient.updateLayer(created.id, layer.visible, layer.opacity, project.id);
          }
          layerIdMap.set(layer.id, created.id);
          if (!fallbackLayerId) fallbackLayerId = created.id;
        }
        for (const layer of defaultLayers) {
          await sqliteClient.deleteLayer(layer.id, project.id);
        }
        if (!fallbackLayerId) {
          const created = await sqliteClient.createLayer(project.id, 'Camada Principal', 'vector');
          fallbackLayerId = created.id;
        }

        const assetEntries = Object.entries(data.assets);
        for (const [assetId, dataUrl] of assetEntries) {
          await sqliteClient.saveAsset(assetId, dataUrl);
        }
        if (assetEntries.length > 0) {
          setAssetUrls((prev) => ({ ...prev, ...data.assets }));
        }

        const now = new Date().toISOString();
        const importedFeatures: GeoFeature[] = data.features.map((feature) => ({
          ...feature,
          id: crypto.randomUUID(),
          project_id: project.id,
          layer_id: layerIdMap.get(feature.layer_id) ?? (fallbackLayerId as string),
          created_at: feature.created_at || now,
          updated_at: feature.updated_at || now,
        }));
        await sqliteClient.upsertFeatures(importedFeatures);

        setProjects((prev) => [project, ...prev]);
        persistProjectPath(project.id, filePath);
        setActiveProjectId(project.id);
        showToast(
          `Projeto "${name}" aberto (${importedFeatures.length} ${
            importedFeatures.length === 1 ? 'elemento' : 'elementos'
          }).`,
          'success'
        );
      } catch (err) {
        // Não deixa um projeto parcialmente importado no banco local.
        await sqliteClient.deleteProject(project.id).catch(() => undefined);
        throw err;
      }
    },
    [persistProjectPath, projects, showToast]
  );

  const performOpenProject = useCallback(async () => {
    try {
      if (isTauriRuntime()) {
        const selected = await tauriOpenDialog({
          title: 'Abrir projeto',
          multiple: false,
          filters: [
            { name: 'Projeto JPS EARTH 3D', extensions: [PROJECT_FILE_EXTENSION] },
          ],
        });
        if (!selected || typeof selected !== 'string') return;
        const content = await sqliteClient.readProjectFile(selected);
        await loadProjectFromFile(content, selected);
      } else {
        const file = await new Promise<File | null>((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = `.${PROJECT_FILE_EXTENSION}`;
          input.style.display = 'none';
          document.body.appendChild(input);
          const cleanup = () => input.remove();
          input.onchange = () => {
            const f = input.files?.[0] ?? null;
            cleanup();
            resolve(f);
          };
          input.addEventListener('cancel', () => {
            cleanup();
            resolve(null);
          });
          input.click();
        });
        if (!file) return;
        await loadProjectFromFile(await file.text(), file.name);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Não foi possível abrir o projeto.',
        'error'
      );
    }
  }, [loadProjectFromFile, showToast]);

  // Arquivo `.jpsproj` aberto por duplo clique no Explorer (associação Windows):
  // carrega como novo projeto local assim que o projeto inicial estiver pronto.
  const startupProjectHandled = useRef(false);
  useEffect(() => {
    if (!isTauriRuntime() || startupProjectHandled.current || !projectReady) return;
    startupProjectHandled.current = true;
    (async () => {
      try {
        const startupProject = await sqliteClient.getStartupProjectFile();
        if (!startupProject) return;
        const content = await sqliteClient.readProjectFile(startupProject);
        await loadProjectFromFile(content, startupProject);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Não foi possível abrir o arquivo de projeto.',
          'error'
        );
      }
    })();
  }, [projectReady, loadProjectFromFile, showToast]);

  /** Fecha o aplicativo de fato (sem re-disparar a confirmação de saída). */
  const performExit = useCallback(() => {
    if (isTauriRuntime()) {
      // `destroy` força o fechamento sem emitir `closeRequested` novamente.
      void getCurrentWindow()
        .destroy()
        .catch(() => {
          void getCurrentWindow().close().catch(() => undefined);
        });
      return;
    }
    allowBrowserUnloadRef.current = true;
    window.close();
    window.setTimeout(() => {
      if (!document.hidden) {
        allowBrowserUnloadRef.current = false;
        showToast(
          'Não foi possível fechar a janela automaticamente. Feche a aba ou janela do navegador.',
          'info'
        );
      }
    }, 300);
  }, [showToast]);

  const openUnsavedPrompt = useCallback((reason: UnsavedChangesReason) => {
    pendingPromptActionRef.current = reason;
    setUnsavedPrompt(reason);
  }, []);

  const requestExit = useCallback(() => {
    if (isProjectDirtyRef.current) {
      openUnsavedPrompt('exit');
      return;
    }
    performExit();
  }, [openUnsavedPrompt, performExit]);

  const handleOpenProject = useCallback(() => {
    if (isProjectDirtyRef.current) {
      openUnsavedPrompt('open');
      return;
    }
    void performOpenProject();
  }, [openUnsavedPrompt, performOpenProject]);

  const resolveUnsavedPrompt = useCallback(
    (action: UnsavedChangesReason) => {
      pendingPromptActionRef.current = null;
      setUnsavedPrompt(null);
      setUnsavedPromptBusy(false);
      if (action === 'exit') performExit();
      else void performOpenProject();
    },
    [performExit, performOpenProject]
  );

  const handleUnsavedSave = useCallback(async () => {
    const action = pendingPromptActionRef.current;
    if (!action) return;
    setUnsavedPromptBusy(true);
    const saved = await saveProject('save');
    if (!saved) {
      // Salvamento cancelado ou com erro: permanece no projeto com o diálogo aberto.
      setUnsavedPromptBusy(false);
      return;
    }
    resolveUnsavedPrompt(action);
  }, [resolveUnsavedPrompt, saveProject]);

  const handleUnsavedDiscard = useCallback(() => {
    const action = pendingPromptActionRef.current;
    if (!action) return;
    resolveUnsavedPrompt(action);
  }, [resolveUnsavedPrompt]);

  const handleUnsavedCancel = useCallback(() => {
    if (unsavedPromptBusy) return;
    pendingPromptActionRef.current = null;
    setUnsavedPrompt(null);
  }, [unsavedPromptBusy]);

  // Intercepta o fechamento da janela (X próprio, Alt+F4, botão da barra de
  // tarefas): se o projeto atual tiver alterações não salvas, cancela o
  // fechamento e exibe o diálogo personalizado.
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let disposed = false;
    let unlisten: (() => void) | undefined;
    const win = getCurrentWindow();
    void win
      .onCloseRequested((event) => {
        if (!isProjectDirtyRef.current) return;
        event.preventDefault();
        pendingPromptActionRef.current = 'exit';
        setUnsavedPrompt('exit');
      })
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  // Fallback para execução no navegador: aviso nativo ao fechar a aba com
  // alterações. No Tauri o fechamento é tratado por `onCloseRequested`.
  useEffect(() => {
    if (isTauriRuntime()) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isProjectDirtyRef.current || allowBrowserUnloadRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (unsavedPrompt) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) void handleSaveProjectAs();
        else void handleSaveProject();
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        handleOpenProject();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (activeTool !== 'navigate' && draftPoints.length > 0) {
          globeRef.current?.undoLastPoint();
        } else {
          void handleUndoFeature();
        }
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        globeRef.current?.resetHome();
      } else if (e.key === 'r' || e.key === 'R') {
        globeRef.current?.resetNorth();
      } else if (e.key === '+' || e.key === '=') {
        globeRef.current?.zoomIn();
      } else if (e.key === '-') {
        globeRef.current?.zoomOut();
      } else if (e.key === 'F11') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (e.key === 'Escape') {
        globeRef.current?.cancelDrawing();
        setActiveTool('navigate');
        setFlightMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    toggleFullscreen,
    activeTool,
    draftPoints.length,
    handleUndoFeature,
    unsavedPrompt,
    handleSaveProject,
    handleSaveProjectAs,
    handleOpenProject,
  ]);

  const selectedFeature = useMemo(
    () => features.find((f) => f.id === selectedFeatureId) ?? null,
    [features, selectedFeatureId]
  );

  const selectedMarker = useMemo(
    () =>
      selectedFeature &&
      (selectedFeature.feature_type === 'marker' || selectedFeature.feature_type === 'point')
        ? selectedFeature
        : null,
    [selectedFeature]
  );

  const labelDefaults = useMemo(() => labelStyleFromSettings(settings), [settings]);

  /** Nome da camada da feição selecionada (para o rótulo da edição em lote). */
  const selectedLayerName = useMemo(() => {
    if (!selectedFeature) return undefined;
    return layers.find((l) => l.id === selectedFeature.layer_id)?.name;
  }, [layers, selectedFeature]);

  /** Quantidade de marcadores na camada da feição selecionada. */
  const selectedLayerMarkerCount = useMemo(
    () => (selectedFeature ? markersInLayer(features, selectedFeature.layer_id).length : 0),
    [features, selectedFeature]
  );

  /** Camada atualmente aberta no editor de estilo do menu de contexto. */
  const layerStyleEditorLayer = useMemo(
    () =>
      layerStyleEditor
        ? layers.find((layer) => layer.id === layerStyleEditor.layerId) ?? null
        : null,
    [layerStyleEditor, layers]
  );

  const layerStyleEditorFeatures = useMemo(
    () =>
      layerStyleEditorLayer
        ? features.filter((f) => f.layer_id === layerStyleEditorLayer.id)
        : [],
    [layerStyleEditorLayer, features]
  );

  /** Alvo do modal de marcadores quando aberto pelo menu da camada. */
  const markerLayerTarget = useMemo(() => {
    if (layerStyleEditor?.kind !== 'markers' || !layerStyleEditorLayer) return null;
    const markers = layerStyleEditorFeatures.filter(isMarkerFeature);
    if (markers.length === 0) return null;
    return {
      layerId: layerStyleEditorLayer.id,
      layerName: layerStyleEditorLayer.name,
      markerCount: markers.length,
      sample: markers[0],
    };
  }, [layerStyleEditor, layerStyleEditorLayer, layerStyleEditorFeatures]);

  /** Alvo do modal de rótulos quando aberto pelo menu da camada. */
  const labelLayerTarget = useMemo(() => {
    if (layerStyleEditor?.kind !== 'labels' || !layerStyleEditorLayer) return null;
    if (layerStyleEditorFeatures.length === 0) return null;
    const sample =
      layerStyleEditorFeatures.find((f) => f.feature_type === 'label') ??
      layerStyleEditorFeatures.find(isMarkerFeature) ??
      layerStyleEditorFeatures[0];
    return {
      layerId: layerStyleEditorLayer.id,
      layerName: layerStyleEditorLayer.name,
      featureCount: layerStyleEditorFeatures.length,
      sample,
      labelsVisible: layerStyleEditorFeatures.every(
        (f) => f.feature_type === 'label' || f.style.showLabel !== false
      ),
    };
  }, [layerStyleEditor, layerStyleEditorLayer, layerStyleEditorFeatures]);

  /** Fonte atual da camada exibida no modal de fonte. */
  const layerStyleEditorFont = useMemo(() => {
    const withFont = layerStyleEditorFeatures.find((f) => f.style.fontFamily);
    return withFont?.style.fontFamily || labelDefaults.fontFamily;
  }, [layerStyleEditorFeatures, labelDefaults.fontFamily]);

  /** Feição sobre a qual o menu de contexto foi aberto. */
  const menuFeature = useMemo(
    () => (featureMenu ? features.find((f) => f.id === featureMenu.id) ?? null : null),
    [featureMenu, features]
  );

  useEffect(() => {
    setElevationProfile([]);
    setBalloonDismissedId(null);
  }, [selectedFeatureId]);

  // Balão original do KML (<description> com HTML), exibido como no Google Earth
  const balloonFeature = useMemo(() => {
    if (!selectedFeature) return null;
    if (selectedFeature.id === balloonDismissedId) return null;
    const desc = selectedFeature.description ?? '';
    return /<[a-z][\s\S]*>/i.test(desc) ? selectedFeature : null;
  }, [selectedFeature, balloonDismissedId]);

  const handleCaptureSnapshot = useCallback(() => {
    const dataUrl = globeRef.current?.captureSnapshot();
    if (!dataUrl) {
      showToast('Não foi possível capturar a imagem do globo.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `jps-earth-3d-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    a.click();
    showToast('Captura PNG salva com sucesso.', 'success');
  }, [showToast]);

  const handleToggleTour = useCallback(() => {
    if (isTourPlaying) {
      globeRef.current?.stopTour();
      setIsTourPlaying(false);
      return;
    }
    const waypoints: CoordPoint[] =
      selectedFeature && selectedFeature.coordinates.length >= 2
        ? selectedFeature.coordinates.map((c) => ({ ...c, alt: 4_500 }))
        : favorites.map((f) => ({ lat: f.lat, lon: f.lon, alt: f.altitude }));

    if (waypoints.length === 0) {
      showToast('Adicione Favoritos ou selecione uma Rota para iniciar o Tour.', 'info');
      return;
    }
    setIsTourPlaying(true);
    globeRef.current?.startTour(waypoints, () => setIsTourPlaying(false));
  }, [isTourPlaying, selectedFeature, favorites, showToast]);

  const handleLoadElevationProfile = useCallback(
    async (f: GeoFeature) => {
      setIsLoadingProfile(true);
      try {
        const profile = await fetchElevationProfile(f.coordinates);
        setElevationProfile(profile);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Falha ao obter perfil de elevação.',
          'error'
        );
      } finally {
        setIsLoadingProfile(false);
      }
    },
    [showToast]
  );

  const liveDraftMetric = useMemo(() => {
    if (draftPoints.length === 0) return null;
    if (activeTool === 'polygon' || activeTool === 'measure_area') {
      const perim = polygonPerimeterMeters(draftPoints);
      const area = draftPoints.length >= 3 ? polygonAreaSquareMeters(draftPoints) : 0;
      return `${draftPoints.length} vértices | Perím: ${formatDistance(perim)} | Área: ${formatArea(area)}`;
    }
    const dist = polylineDistanceMeters(draftPoints);
    return `${draftPoints.length} pontos | Distância: ${formatDistance(dist)}`;
  }, [draftPoints, activeTool]);

  const tracedRoutes = useMemo(
    () =>
      features.filter(
        (f) => f.feature_type === 'route' && !f.style.imported && f.name.startsWith('Rota:')
      ),
    [features]
  );

  const canUndo =
    (activeTool !== 'navigate' && draftPoints.length > 0) ||
    undoFeatureIds.length > 0 ||
    tracedRoutes.length > 0;

  const handleGlobalUndo = useCallback(() => {
    if (activeTool !== 'navigate' && draftPoints.length > 0) {
      globeRef.current?.undoLastPoint();
      return;
    }
    const targetId = undoFeatureIds[0] ?? tracedRoutes[0]?.id;
    if (targetId) {
      void handleUndoFeature(targetId);
    }
  }, [activeTool, draftPoints.length, undoFeatureIds, tracedRoutes, handleUndoFeature]);

  return (
    <div
      className="w-screen h-screen flex flex-col bg-jps-bg text-jps-text overflow-hidden"
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
        }
      }}
      onDrop={(e) => {
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
        if (['kml', 'kmz', 'geojson', 'json', 'gpx'].includes(ext)) {
          e.preventDefault();
          void importBrowserFile(file).catch((err) => {
            showToast(
              err instanceof Error ? err.message : 'Erro ao importar arquivo.',
              'error'
            );
          });
        }
      }}
    >
      <TitleBar isFullscreen={isFullscreen} />

      <TopBar
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSubmitSearch={handleSubmitSearch}
        isSearching={isSearching}
        activeTool={activeTool}
        onSelectTool={handleSelectTool}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenMarkerLibrary={() =>
          setMarkerLibrary({ open: true, target: 'default' })
        }
        onOpenLabelSettings={() => setLabelSettingsOpen(true)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        isTourPlaying={isTourPlaying}
        onToggleTour={handleToggleTour}
        onCaptureSnapshot={handleCaptureSnapshot}
        flightMode={flightMode}
        onToggleFlightMode={() => setFlightMode((m) => !m)}
        onEnterStreetLevel={() => globeRef.current?.enterStreetLevel()}
        canUndo={canUndo}
        onUndo={handleGlobalUndo}
        isProjectDirty={isProjectDirty}
        onSaveProject={() => void handleSaveProject()}
        onSaveProjectAs={() => void handleSaveProjectAs()}
        onOpenProject={handleOpenProject}
        onExitApp={requestExit}
        onImportFile={handleImportFile}
        onExportFile={handleExportFile}
        onBackupDb={handleBackupDb}
        onRestoreDb={handleRestoreDb}
        onOpenTab={(tab) => {
          setLeftCollapsed(false);
          setActiveTab(tab);
        }}
        onToggleLeftPanel={() => setLeftCollapsed((c) => !c)}
        onToggleRightPanel={() => setRightCollapsed((c) => !c)}
        leftCollapsed={leftCollapsed}
        rightCollapsed={rightCollapsed}
      />

      <div className="flex-1 flex min-h-0 relative">
        <LeftSidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((c) => !c)}
          width={leftWidth}
          onResizeWidth={setLeftWidth}
          searchResults={searchResults}
          searchError={searchError}
          onSelectSearchResult={handleSelectSearchResult}
          onSaveResultToFavorites={handleSaveResultToFavorites}
          favorites={favorites}
          onFlyToFavorite={(fav) =>
            globeRef.current?.flyTo(fav.lat, fav.lon, fav.altitude)
          }
          onDeleteFavorite={async (id) => {
            await sqliteClient.deleteFavorite(id);
            setFavorites((prev) => prev.filter((f) => f.id !== id));
          }}
          onSaveCurrentViewAsFavorite={handleSaveCurrentViewAsFavorite}
          history={history}
          onFlyToHistory={(h) => globeRef.current?.flyTo(h.lat, h.lon, 15_000)}
          onClearHistory={async () => {
            await sqliteClient.clearHistory();
            setHistory([]);
          }}
          projects={projects}
          activeProjectId={activeProjectId}
          onSelectProject={setActiveProjectId}
          onCreateProject={async (name, desc) => {
            const p = await sqliteClient.createProject(name, desc);
            setProjects((prev) => [p, ...prev]);
            setActiveProjectId(p.id);
          }}
          onDeleteProject={async (id) => {
            await sqliteClient.deleteProject(id);
            persistProjectPath(id, null);
            dirtyProjectIdsRef.current.delete(id);
            setProjects((prev) => {
              const next = prev.filter((p) => p.id !== id);
              if (activeProjectId === id && next[0]) {
                setActiveProjectId(next[0].id);
              }
              return next;
            });
          }}
          onBackupDb={handleBackupDb}
          onRestoreDb={handleRestoreDb}
          layers={layers}
          features={features}
          onCreateLayer={async (name) => {
            const l = await sqliteClient.createLayer(activeProjectId, name, 'vector');
            setLayers((prev) => [...prev, l]);
            markProjectDirty(activeProjectId);
          }}
          onToggleLayer={async (id, visible, opacity) => {
            await sqliteClient.updateLayer(id, visible, opacity, activeProjectId);
            setLayers((prev) =>
              prev.map((l) => (l.id === id ? { ...l, visible, opacity } : l))
            );
            markProjectDirty(activeProjectId);
          }}
          onDeleteLayer={async (id) => {
            await sqliteClient.deleteLayer(id, activeProjectId);
            setLayers((prev) => prev.filter((l) => l.id !== id));
            setFeatures((prev) => prev.filter((f) => f.layer_id !== id));
            markProjectDirty(activeProjectId);
          }}
          onSelectFeature={(id) => {
            setSelectedFeatureId(id);
            setRightCollapsed(false);
          }}
          onFlyToFeature={(f) => globeRef.current?.flyToFeature(f)}
          onDeleteFeature={handleDeleteFeature}
          onImportFile={handleImportFile}
          onExportFile={handleExportFile}
          onOpenLayerStyle={(layerId, kind) =>
            setLayerStyleEditor({ layerId, kind })
          }
        />

        {/* Central 3D Globe Area */}
        <main className="flex-1 relative min-w-0 h-full bg-jps-bg">
          <CesiumGlobe
            ref={globeRef}
            settings={settings}
            activeTool={activeTool}
            features={features}
            layers={layers}
            assetUrls={assetUrls}
            groundOverlays={groundOverlays}
            flightMode={flightMode}
            onFlightTelemetry={setFlightTelemetry}
            selectedFeatureId={selectedFeatureId}
            onTelemetryChange={setTelemetry}
            onImageryStatusChange={setImageryStatus}
            onInspectLocation={handleInspectLocation}
            onDraftPointsChange={setDraftPoints}
            onCreateFeatureFromTool={handleCreateFeatureFromTool}
            onSelectFeature={(id) => {
              setSelectedFeatureId(id);
              setRightCollapsed(false);
            }}
            onContextMenuFeature={(id, x, y) => {
              if (!id) {
                setFeatureMenu(null);
                return;
              }
              // Atalho: já seleciona e abre o Inspetor com as opções da feição
              setSelectedFeatureId(id);
              setRightCollapsed(false);
              setFeatureMenu({ id, x, y });
            }}
          />

          {/* Barra de navegação flutuante sobre o globo (estilo Google Earth) */}
          <GlobeToolbar
            canUndo={canUndo}
            onUndo={handleGlobalUndo}
            onHome={() => globeRef.current?.resetHome()}
            onResetNorth={() => globeRef.current?.resetNorth()}
            headingDeg={telemetry.headingDeg}
            onZoomIn={() => globeRef.current?.zoomIn()}
            onZoomOut={() => globeRef.current?.zoomOut()}
            onTiltUp={() => globeRef.current?.tiltUp()}
            onTiltDown={() => globeRef.current?.tiltDown()}
            sceneMode={settings.sceneMode}
            onUpdateSettings={handleUpdateSettings}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          {/* Menu de contexto (botão direito) — atalho de edição das feições */}
          {featureMenu && menuFeature && (
            <FeatureContextMenu
              feature={menuFeature}
              x={featureMenu.x}
              y={featureMenu.y}
              onClose={() => setFeatureMenu(null)}
              onEditProperties={() => {
                setSelectedFeatureId(menuFeature.id);
                setRightCollapsed(false);
              }}
              onOpenMarkerLibrary={() => {
                setSelectedFeatureId(menuFeature.id);
                setRightCollapsed(false);
                setMarkerLibrary({ open: true, target: 'selected' });
              }}
              onFlyTo={() => globeRef.current?.flyToFeature(menuFeature)}
              onDelete={() => {
                void handleDeleteFeature(menuFeature.id);
              }}
              onLoadProfile={() => {
                setSelectedFeatureId(menuFeature.id);
                setRightCollapsed(false);
                void handleLoadElevationProfile(menuFeature);
              }}
              onStartTour={() => {
                setSelectedFeatureId(menuFeature.id);
                setRightCollapsed(false);
                setIsTourPlaying(true);
                globeRef.current?.startTour(
                  menuFeature.coordinates.map((c) => ({ ...c, alt: 4_500 })),
                  () => setIsTourPlaying(false)
                );
              }}
              onRestoreOriginalStyle={() => {
                void handleUpdateFeature({
                  ...menuFeature,
                  style: restoreOriginalMarkerStyle(menuFeature.style),
                });
                showToast('Estilo original restaurado.', 'success');
              }}
              onAdjustFontSize={(delta) => {
                void handleUpdateFeature(adjustFeatureFontSize(menuFeature, delta));
              }}
            />
          )}

          {/* Balão original de feições importadas (KML/KMZ) */}
          {balloonFeature && (
            <FeatureBalloon
              feature={balloonFeature}
              onClose={() => setBalloonDismissedId(balloonFeature.id)}
              onOpenPhoto={(url, title) => setActivePhoto({ url, title })}
              onRouteAction={(mode, lat, lon, label) =>
                setRouteRequest({ mode, lat, lon, label })
              }
            />
          )}

          {flightMode && (
            <FlightSimulatorHUD
              telemetry={flightTelemetry}
              onExit={() => setFlightMode(false)}
            />
          )}

          {/* Persistent HUD for traced routes */}
          {activeTool === 'navigate' && !flightMode && tracedRoutes.length > 0 && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 jps-panel-glass border border-jps-electric/60 rounded-lg px-3 py-1.5 flex items-center gap-3 shadow-panel text-xs max-w-[90%]">
              <span className="text-jps-cyan font-medium truncate">
                {tracedRoutes[0].name}
              </span>
              <button
                type="button"
                onClick={() => void handleDeleteFeature(tracedRoutes[0].id)}
                className="px-2.5 py-0.5 rounded bg-jps-danger/20 hover:bg-jps-danger/40 border border-jps-danger/60 text-jps-text flex items-center gap-1 shrink-0"
              >
                <Undo2 className="w-3 h-3" />
                <span>Desfazer Rota</span>
              </button>
            </div>
          )}

          {/* Active Drawing / Measurement HUD */}
          {activeTool !== 'navigate' && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 w-max max-w-[95%] jps-panel-glass border border-jps-electric/60 rounded-lg px-3 py-1.5 flex items-center gap-3 shadow-panel text-xs">
              {(activeTool === 'marker' || activeTool === 'point') && (
                <img
                  src={buildMarkerIconDataUrl(
                    settings.markerIconId,
                    settings.markerColor
                  )}
                  alt=""
                  className="w-5 h-5 object-contain shrink-0"
                />
              )}
              {activeTool === 'label' && (
                <span
                  aria-hidden="true"
                  className="shrink-0 px-1 font-semibold leading-none"
                  style={{
                    fontFamily: labelDefaults.fontFamily,
                    fontSize: '13px',
                    color: labelDefaults.color,
                    textShadow: `0 0 2px ${getLabelOutlineColor(labelDefaults.color)}, 0 1px 1px ${getLabelOutlineColor(labelDefaults.color)}`,
                  }}
                >
                  Aa
                </span>
              )}
              <span className="text-jps-cyan font-medium">
                {activeTool === 'inspect'
                  ? 'Clique no globo para consultar coordenadas e altitude'
                  : activeTool === 'label'
                  ? 'Clique no globo para inserir um rótulo de texto'
                  : activeTool === 'marker' || activeTool === 'point'
                  ? 'Clique no globo para posicionar o marcador'
                  : activeTool === 'measure_circle'
                  ? draftPoints.length === 0
                    ? 'Clique no centro do círculo'
                    : 'Clique na borda para definir o raio'
                  : liveDraftMetric || 'Clique no globo para adicionar vértices'}
              </span>
              {(activeTool === 'marker' || activeTool === 'point') && (
                <button
                  type="button"
                  onClick={() =>
                    setMarkerLibrary({ open: true, target: 'default' })
                  }
                  title="Escolher modelo, cor, tamanho e fonte dos marcadores"
                  className="px-2 py-0.5 rounded bg-jps-elevated hover:bg-jps-electric/20 text-jps-sky hover:text-jps-text flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Palette className="w-3 h-3" />
                  <span>Modelo e fonte</span>
                </button>
              )}
              {activeTool === 'label' && (
                <button
                  type="button"
                  onClick={() => setLabelSettingsOpen(true)}
                  title="Escolher fonte, tamanho e cor dos rótulos"
                  className="px-2 py-0.5 rounded bg-jps-elevated hover:bg-jps-electric/20 text-jps-sky hover:text-jps-text flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Type className="w-3 h-3" />
                  <span>Fonte e cor</span>
                </button>
              )}
              {draftPoints.length >= 1 && (
                <button
                  type="button"
                  onClick={() => globeRef.current?.undoLastPoint()}
                  title="Desfazer último ponto (Ctrl+Z)"
                  className="px-2 py-0.5 rounded bg-jps-elevated hover:bg-jps-electric/20 text-jps-sky hover:text-jps-text flex items-center gap-1"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>Desfazer</span>
                </button>
              )}
              {draftPoints.length >= 2 && (
                <button
                  type="button"
                  onClick={() => globeRef.current?.finishDrawing()}
                  className="px-2 py-0.5 rounded bg-jps-electric hover:bg-jps-electricHover text-white flex items-center gap-1"
                >
                  <Check className="w-3 h-3" />
                  <span>Concluir</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  globeRef.current?.cancelDrawing();
                  setActiveTool('navigate');
                }}
                className="px-2 py-0.5 rounded bg-jps-elevated hover:bg-jps-danger/30 text-jps-muted hover:text-jps-text flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <XIcon className="w-3 h-3" />
                <span>Sair (Esc)</span>
              </button>
            </div>
          )}

          {/* Toast Notification */}
          {toast && (
            <div
              className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-lg border text-xs shadow-panel flex items-center gap-3 ${
                toast.kind === 'error'
                  ? 'bg-jps-danger/20 border-jps-danger text-jps-text'
                  : toast.kind === 'success'
                  ? 'bg-jps-success/20 border-jps-success text-jps-text'
                  : 'jps-panel-glass border-jps-electric text-jps-text'
              }`}
            >
              <span>{toast.message}</span>
              {toast.undoFeatureId && (
                <button
                  type="button"
                  onClick={() => void handleUndoFeature(toast.undoFeatureId)}
                  className="px-2 py-0.5 rounded bg-jps-elevated hover:bg-jps-electric text-jps-cyan hover:text-white border border-jps-border flex items-center gap-1 font-medium"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>Desfazer</span>
                </button>
              )}
            </div>
          )}
        </main>

        <RightInspector
          collapsed={rightCollapsed}
          onToggleCollapse={() => setRightCollapsed((c) => !c)}
          width={rightWidth}
          onResizeWidth={setRightWidth}
          inspectedPoint={inspectedPoint}
          selectedFeature={selectedFeature}
          onUpdateFeature={handleUpdateFeature}
          onDeleteFeature={handleDeleteFeature}
          onFlyToFeature={(f) => globeRef.current?.flyToFeature(f)}
          onLoadElevationProfile={handleLoadElevationProfile}
          onStartRouteTour={(f) => {
            setIsTourPlaying(true);
            globeRef.current?.startTour(
              f.coordinates.map((c) => ({ ...c, alt: 4_500 })),
              () => setIsTourPlaying(false)
            );
          }}
          elevationProfile={elevationProfile}
          isLoadingProfile={isLoadingProfile}
          providerConfig={getProviderConfig(settings.activeImageryProvider)}
          imageryStatus={imageryStatus}
          assetUrls={assetUrls}
          layerName={selectedLayerName}
          layerMarkerCount={selectedLayerMarkerCount}
          onUpdateFeaturesInLayer={handleUpdateLayerMarkersStyle}
          onOpenMarkerLibrary={() =>
            setMarkerLibrary({ open: true, target: 'selected' })
          }
        />
      </div>

      <StatusFooter telemetry={telemetry} imageryStatus={imageryStatus} />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onFlyToCoords={(lat, lon, alt) =>
          globeRef.current?.flyTo(lat, lon, alt)
        }
      />

      <MarkerLibraryModal
        open={markerLibrary.open || Boolean(markerLayerTarget)}
        initialTarget={markerLayerTarget ? 'layer' : markerLibrary.target}
        layerTarget={markerLayerTarget}
        onClose={() => {
          setMarkerLibrary((prev) => ({ ...prev, open: false }));
          setLayerStyleEditor((prev) => (prev?.kind === 'markers' ? null : prev));
        }}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        selectedMarker={markerLayerTarget ? null : selectedMarker}
        onUpdateFeature={handleUpdateFeature}
        onUpdateFeaturesInLayer={handleUpdateLayerMarkersStyle}
        layerMarkerCount={selectedLayerMarkerCount}
        assetUrls={assetUrls}
      />

      <LayerFontModal
        open={
          layerStyleEditor?.kind === 'font' && Boolean(layerStyleEditorLayer)
        }
        layerName={layerStyleEditorLayer?.name ?? ''}
        featureCount={layerStyleEditorFeatures.length}
        currentFontFamily={layerStyleEditorFont}
        defaultFontFamily={labelDefaults.fontFamily}
        onApplyFont={(fontFamily) => {
          if (layerStyleEditorLayer) {
            void handleUpdateLayerFont(layerStyleEditorLayer.id, fontFamily);
          }
        }}
        onClose={() =>
          setLayerStyleEditor((prev) => (prev?.kind === 'font' ? null : prev))
        }
      />

      <LabelSettingsModal
        open={labelSettingsOpen || Boolean(labelLayerTarget)}
        layerTarget={labelLayerTarget}
        onUpdateLayerLabels={handleUpdateLayerLabels}
        onClose={() => {
          setLabelSettingsOpen(false);
          setLayerStyleEditor((prev) => (prev?.kind === 'labels' ? null : prev));
        }}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
      />

      <PhotoViewerModal
        photo={activePhoto}
        onClose={() => setActivePhoto(null)}
      />

      <UnsavedChangesModal
        open={unsavedPrompt !== null}
        reason={unsavedPrompt ?? 'exit'}
        projectName={
          projects.find((p) => p.id === activeProjectId)?.name ?? 'Projeto atual'
        }
        projectFilePath={projectFilePath}
        busy={unsavedPromptBusy}
        onSave={() => void handleUnsavedSave()}
        onDiscard={handleUnsavedDiscard}
        onCancel={handleUnsavedCancel}
      />

      <RoutePlannerModal
        request={routeRequest}
        cameraCenter={{ lat: telemetry.lat, lon: telemetry.lon }}
        onClose={() => setRouteRequest(null)}
        onRouteCalculated={async (name, coords, summary) => {
          const targetLayer = layers[0];
          if (!targetLayer) return;
          const now = new Date().toISOString();
          const routeFeature: GeoFeature = {
            id: crypto.randomUUID(),
            project_id: activeProjectId,
            layer_id: targetLayer.id,
            name,
            feature_type: 'route',
            coordinates: coords,
            description: `Rota rodoviária calculada (${summary})`,
            style: { color: '#00A3FF', width: 4, fillOpacity: 0.3 },
            metrics: {
              distanceMeters: polylineDistanceMeters(coords),
              pointCount: coords.length,
            },
            created_at: now,
            updated_at: now,
          };
          await sqliteClient.upsertFeature(routeFeature);
          setFeatures((prev) => [routeFeature, ...prev]);
          setUndoFeatureIds((prev) => [routeFeature.id, ...prev.slice(0, 19)]);
          setSelectedFeatureId(routeFeature.id);
          markProjectDirty(activeProjectId);
          globeRef.current?.flyToFeature(routeFeature);
          showToast(
            `${name} (${summary}) traçada no globo.`,
            'success',
            routeFeature.id
          );
        }}
      />
    </div>
  );
}

export default App;
