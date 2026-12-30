import 'cesium/Build/Cesium/Widgets/widgets.css';
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import * as Cesium from 'cesium';
import type {
  ActiveTool,
  AppSettings,
  CameraTelemetry,
  CoordPoint,
  GeoFeature,
  GroundOverlayItem,
  ImageryLoadStatus,
  LayerItem,
} from '@/types/geo';
import type { FlightTelemetry } from '@/modules/globe/FlightSimulatorHUD';
import { createImageryAdapter, getProviderConfig } from '@/services/imagery/providers';
import {
  computeScaleBarText,
  formatArea,
  formatDistance,
  polygonAreaSquareMeters,
  polygonPerimeterMeters,
  polylineDistanceMeters,
} from '@/utils/geodesy';
import { buildMarkerIndex, getLineLabelPlacement } from '@/utils/labelPlacement';
import {
  DEFAULT_MARKER_ICON_ID,
  buildMarkerIconDataUrl,
  getMarkerIconHotSpot,
  normalizeMarkerColor,
} from '@/utils/markerIcons';
import {
  DEFAULT_LABEL_STYLE,
  clampLabelFontSize,
  getLabelOutlineColor,
} from '@/utils/labelStyle';
import { computeGlobeFramingAltitude } from '@/utils/globeFraming';

export interface GlobeHandle {
  flyTo: (lat: number, lon: number, altitudeMeters?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  resetHome: () => void;
  tiltUp: () => void;
  tiltDown: () => void;
  flyToFeature: (feature: GeoFeature) => void;
  flyToFeatures: (features: GeoFeature[]) => void;
  finishDrawing: () => void;
  undoLastPoint: () => void;
  cancelDrawing: () => void;
  captureSnapshot: () => string | null;
  startTour: (waypoints: CoordPoint[], onEnd?: () => void) => void;
  stopTour: () => void;
  enterStreetLevel: () => void;
}

interface CesiumGlobeProps {
  settings: AppSettings;
  activeTool: ActiveTool;
  features: GeoFeature[];
  layers: LayerItem[];
  assetUrls?: Record<string, string>;
  groundOverlays: GroundOverlayItem[];
  flightMode: boolean;
  onFlightTelemetry: (t: FlightTelemetry) => void;
  selectedFeatureId: string | null;
  onTelemetryChange: (telemetry: CameraTelemetry) => void;
  onImageryStatusChange: (status: ImageryLoadStatus) => void;
  onInspectLocation: (lat: number, lon: number, alt: number | null) => void;
  onDraftPointsChange: (points: CoordPoint[]) => void;
  onCreateFeatureFromTool: (
    tool: ActiveTool,
    points: CoordPoint[]
  ) => void;
  onSelectFeature: (id: string | null) => void;
  /** Botão direito sobre uma feição: abre o menu de contexto (id, x, y). */
  onContextMenuFeature?: (id: string | null, x: number, y: number) => void;
}

const HOME_LON = -47.9292; // Brasília / América do Sul view
const HOME_LAT = -15.7801;

/**
 * Altitude da câmera para o enquadramento inicial/"Início": o globo ocupa ~90%
 * da altura da área visível, adaptando-se ao tamanho e ao aspecto da janela.
 */
function getHomeAltitude(viewer: Cesium.Viewer, container: HTMLElement | null): number {
  const canvas = viewer.scene.canvas;
  let width = canvas.clientWidth || container?.clientWidth || 0;
  let height = canvas.clientHeight || container?.clientHeight || 0;
  if (width <= 0 || height <= 0) {
    width = window.innerWidth;
    height = window.innerHeight;
  }
  return computeGlobeFramingAltitude(width, height);
}

function safeToDegrees(rad: number | undefined | null, fallback = 0): number {
  return typeof rad === 'number' && Number.isFinite(rad)
    ? Cesium.Math.toDegrees(rad)
    : fallback;
}

export const CesiumGlobe = forwardRef<GlobeHandle, CesiumGlobeProps>(
  function CesiumGlobe(
    {
      settings,
      activeTool,
      features,
      layers,
      assetUrls = {},
      groundOverlays,
      flightMode,
      onFlightTelemetry,
      selectedFeatureId: _selectedFeatureId,
      onTelemetryChange,
      onImageryStatusChange,
      onInspectLocation,
      onDraftPointsChange,
      onCreateFeatureFromTool,
      onSelectFeature,
      onContextMenuFeature,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewerRef = useRef<Cesium.Viewer | null>(null);
    const gridLayerRef = useRef<Cesium.ImageryLayer | null>(null);
    const draftPointsRef = useRef<CoordPoint[]>([]);
    const tourActiveRef = useRef(false);
    const activeToolRef = useRef<ActiveTool>(activeTool);
    activeToolRef.current = activeTool;

    const callbacksRef = useRef({
      onTelemetryChange,
      onImageryStatusChange,
      onInspectLocation,
      onDraftPointsChange,
      onCreateFeatureFromTool,
      onSelectFeature,
      onContextMenuFeature,
    });
    callbacksRef.current = {
      onTelemetryChange,
      onImageryStatusChange,
      onInspectLocation,
      onDraftPointsChange,
      onCreateFeatureFromTool,
      onSelectFeature,
      onContextMenuFeature,
    };

    const syncDraftEntities = (viewer: Cesium.Viewer, pts: CoordPoint[]) => {
      const existing = viewer.entities.values.filter((e) =>
        String(e.id).startsWith('__draft_')
      );
      existing.forEach((e) => viewer.entities.remove(e));

      pts.forEach((p, idx) => {
        viewer.entities.add({
          id: `__draft_pt_${idx}`,
          position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat, p.alt ?? 0),
          point: {
            pixelSize: 9,
            color: Cesium.Color.fromCssColorString('#5CE1E6'),
            outlineColor: Cesium.Color.fromCssColorString('#060A12'),
            outlineWidth: 2,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          },
        });
      });

      if (pts.length >= 2) {
        const positions = pts.map((p) => Cesium.Cartesian3.fromDegrees(p.lon, p.lat));
        const tool = activeToolRef.current;
        if (tool === 'polygon' || tool === 'measure_area') {
          if (pts.length >= 3) {
            viewer.entities.add({
              id: '__draft_poly',
              polygon: {
                hierarchy: new Cesium.PolygonHierarchy(positions),
                material: Cesium.Color.fromCssColorString('#00A3FF').withAlpha(0.28),
                outline: true,
                outlineColor: Cesium.Color.fromCssColorString('#5CE1E6'),
              },
            });
          }
          viewer.entities.add({
            id: '__draft_line',
            polyline: {
              positions: [...positions, positions[0]],
              width: 2.5,
              material: Cesium.Color.fromCssColorString('#5CE1E6'),
              clampToGround: true,
            },
          });
        } else {
          viewer.entities.add({
            id: '__draft_line',
            polyline: {
              positions,
              width: 3,
              material: Cesium.Color.fromCssColorString('#00A3FF'),
              clampToGround: true,
            },
          });
        }
      }
    };

    useImperativeHandle(ref, () => ({
      flyTo(lat: number, lon: number, altitudeMeters = 15_000) {
        const viewer = viewerRef.current;
        if (!viewer) return;
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(lon, lat, altitudeMeters),
          orientation: {
            heading: Cesium.Math.toRadians(0),
            pitch: Cesium.Math.toRadians(-55),
            roll: 0,
          },
          duration: 1.6,
        });
      },
      zoomIn() {
        const viewer = viewerRef.current;
        if (!viewer) return;
        const height = viewer.camera.positionCartographic.height;
        viewer.camera.zoomIn(Math.max(50, height * 0.35));
      },
      zoomOut() {
        const viewer = viewerRef.current;
        if (!viewer) return;
        const height = viewer.camera.positionCartographic.height;
        viewer.camera.zoomOut(Math.max(100, height * 0.5));
      },
      resetNorth() {
        const viewer = viewerRef.current;
        if (!viewer) return;
        viewer.camera.setView({
          orientation: {
            heading: 0,
            pitch: viewer.camera.pitch,
            roll: 0,
          },
        });
      },
      resetHome() {
        const viewer = viewerRef.current;
        if (!viewer) return;
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(
            HOME_LON,
            HOME_LAT,
            getHomeAltitude(viewer, containerRef.current)
          ),
          orientation: {
            heading: 0,
            pitch: Cesium.Math.toRadians(-90),
            roll: 0,
          },
          duration: 1.8,
        });
      },
      tiltUp() {
        const viewer = viewerRef.current;
        if (!viewer) return;
        const nextPitch = Math.min(
          Cesium.Math.toRadians(-10),
          viewer.camera.pitch + Cesium.Math.toRadians(10)
        );
        viewer.camera.setView({
          orientation: {
            heading: viewer.camera.heading,
            pitch: nextPitch,
            roll: 0,
          },
        });
      },
      tiltDown() {
        const viewer = viewerRef.current;
        if (!viewer) return;
        const nextPitch = Math.max(
          Cesium.Math.toRadians(-89),
          viewer.camera.pitch - Cesium.Math.toRadians(10)
        );
        viewer.camera.setView({
          orientation: {
            heading: viewer.camera.heading,
            pitch: nextPitch,
            roll: 0,
          },
        });
      },
      flyToFeature(feature: GeoFeature) {
        const viewer = viewerRef.current;
        if (!viewer || feature.coordinates.length === 0) return;
        if (feature.coordinates.length === 1) {
          const c = feature.coordinates[0];
          // Posiciona a câmera ao sul do ponto (heading 0 = norte) para que ele
          // fique exatamente no centro da tela com a inclinação de -50°.
          const altitude = 5_000;
          const pitch = Cesium.Math.toRadians(-50);
          const offsetMeters = altitude / Math.tan(-pitch);
          const offsetLat = offsetMeters / 111_320;
          viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(c.lon, c.lat - offsetLat, altitude),
            orientation: {
              heading: 0,
              pitch,
              roll: 0,
            },
            duration: 1.4,
          });
          return;
        }
        const lons = feature.coordinates.map((c) => c.lon);
        const lats = feature.coordinates.map((c) => c.lat);
        const minLon = Math.min(...lons);
        const maxLon = Math.max(...lons);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const padLon = Math.max(0.005, (maxLon - minLon) * 0.25);
        const padLat = Math.max(0.005, (maxLat - minLat) * 0.25);
        viewer.camera.flyTo({
          destination: Cesium.Rectangle.fromDegrees(
            Math.max(-180, minLon - padLon),
            Math.max(-90, minLat - padLat),
            Math.min(180, maxLon + padLon),
            Math.min(90, maxLat + padLat)
          ),
          duration: 1.4,
        });
      },
      flyToFeatures(features: GeoFeature[]) {
        const viewer = viewerRef.current;
        if (!viewer) return;
        const coords: CoordPoint[] = [];
        for (const f of features) {
          for (const c of f.coordinates) {
            if (Number.isFinite(c.lon) && Number.isFinite(c.lat)) coords.push(c);
          }
        }
        if (coords.length === 0) return;
        const lons = coords.map((c) => c.lon);
        const lats = coords.map((c) => c.lat);
        const minLon = Math.min(...lons);
        const maxLon = Math.max(...lons);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        if (maxLon - minLon < 1e-5 && maxLat - minLat < 1e-5) {
          const c = coords[0];
          const altitude = 5_000;
          const pitch = Cesium.Math.toRadians(-50);
          const offsetLat = altitude / Math.tan(-pitch) / 111_320;
          viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(c.lon, c.lat - offsetLat, altitude),
            orientation: { heading: 0, pitch, roll: 0 },
            duration: 1.4,
          });
          return;
        }
        const padLon = Math.max(0.002, (maxLon - minLon) * 0.12);
        const padLat = Math.max(0.002, (maxLat - minLat) * 0.12);
        viewer.camera.flyTo({
          destination: Cesium.Rectangle.fromDegrees(
            Math.max(-180, minLon - padLon),
            Math.max(-90, minLat - padLat),
            Math.min(180, maxLon + padLon),
            Math.min(90, maxLat + padLat)
          ),
          duration: 1.6,
        });
      },
      finishDrawing() {
        const viewer = viewerRef.current;
        const pts = [...draftPointsRef.current];
        const tool = activeToolRef.current;
        if (pts.length === 0) return;
        if (
          (tool === 'polygon' || tool === 'measure_area') &&
          pts.length < 3
        ) {
          return;
        }
        if (
          (tool === 'line' || tool === 'measure_distance' || tool === 'route') &&
          pts.length < 2
        ) {
          return;
        }
        draftPointsRef.current = [];
        callbacksRef.current.onDraftPointsChange([]);
        if (viewer) syncDraftEntities(viewer, []);
        callbacksRef.current.onCreateFeatureFromTool(tool, pts);
      },
      undoLastPoint() {
        const viewer = viewerRef.current;
        if (draftPointsRef.current.length === 0) return;
        const nextPts = draftPointsRef.current.slice(0, -1);
        draftPointsRef.current = nextPts;
        callbacksRef.current.onDraftPointsChange(nextPts);
        if (viewer) syncDraftEntities(viewer, nextPts);
      },
      cancelDrawing() {
        const viewer = viewerRef.current;
        draftPointsRef.current = [];
        callbacksRef.current.onDraftPointsChange([]);
        if (viewer) syncDraftEntities(viewer, []);
      },
      captureSnapshot() {
        const viewer = viewerRef.current;
        if (!viewer || viewer.isDestroyed()) return null;
        viewer.scene.render();
        return viewer.canvas.toDataURL('image/png');
      },
      startTour(waypoints: CoordPoint[], onEnd?: () => void) {
        const viewer = viewerRef.current;
        if (!viewer || viewer.isDestroyed() || waypoints.length === 0) return;
        tourActiveRef.current = true;
        let idx = 0;
        const flyNext = () => {
          if (!tourActiveRef.current || viewer.isDestroyed() || idx >= waypoints.length) {
            tourActiveRef.current = false;
            onEnd?.();
            return;
          }
          const wp = waypoints[idx++];
          viewer.camera.flyTo({
            destination: Cesium.Cartesian3.fromDegrees(wp.lon, wp.lat, wp.alt ?? 4_500),
            orientation: {
              heading: Cesium.Math.toRadians((idx * 25) % 360),
              pitch: Cesium.Math.toRadians(-35),
              roll: 0,
            },
            duration: 2.8,
            complete: () => {
              if (tourActiveRef.current) {
                setTimeout(flyNext, 600);
              }
            },
          });
        };
        flyNext();
      },
      stopTour() {
        tourActiveRef.current = false;
        const viewer = viewerRef.current;
        if (viewer && !viewer.isDestroyed()) {
          viewer.camera.cancelFlight();
        }
      },
      enterStreetLevel() {
        const viewer = viewerRef.current;
        if (!viewer || viewer.isDestroyed()) return;
        const carto = viewer.camera.positionCartographic;
        const lon = Cesium.Math.toDegrees(carto.longitude);
        const lat = Cesium.Math.toDegrees(carto.latitude);
        const groundH =
          viewer.scene.globe.getHeight(Cesium.Cartographic.fromDegrees(lon, lat)) ?? 0;
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(lon, lat, Math.max(2.5, groundH + 18)),
          orientation: {
            heading: viewer.camera.heading,
            pitch: Cesium.Math.toRadians(-4),
            roll: 0,
          },
          duration: 1.5,
        });
      },
    }));

    // Initialize Cesium Viewer once
    useEffect(() => {
      if (!containerRef.current) return;

      const viewer = new Cesium.Viewer(containerRef.current, {
        animation: false,
        baseLayerPicker: false,
        fullscreenButton: false,
        geocoder: false,
        homeButton: false,
        infoBox: false,
        sceneModePicker: false,
        selectionIndicator: false,
        timeline: false,
        navigationHelpButton: false,
        vrButton: false,
        baseLayer: false,
        terrainProvider: new Cesium.EllipsoidTerrainProvider(),
      });

      viewer.scene.globe.enableLighting = false;
      viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#060A12');
      viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#04070E');
      viewer.scene.screenSpaceCameraController.minimumZoomDistance = 25;
      viewer.camera.setView({
        destination: Cesium.Cartesian3.fromDegrees(
          HOME_LON,
          HOME_LAT,
          getHomeAltitude(viewer, containerRef.current)
        ),
      });

      viewerRef.current = viewer;

      // Telemetry updater (camera + mouse cursor)
      let lastLat = HOME_LAT;
      let lastLon = HOME_LON;

      const emitTelemetry = () => {
        if (viewer.isDestroyed() || viewer.scene.mode === Cesium.SceneMode.MORPHING) {
          return;
        }
        const carto = viewer.camera.positionCartographic;
        if (!carto || !Number.isFinite(carto.height)) return;
        const alt = carto.height;
        const headingDeg = (safeToDegrees(viewer.camera.heading, 0) + 360) % 360;
        const pitchDeg = safeToDegrees(viewer.camera.pitch, -90);
        let globeHeight: number | undefined;
        try {
          if (Number.isFinite(lastLon) && Number.isFinite(lastLat)) {
            globeHeight = viewer.scene.globe.getHeight(
              Cesium.Cartographic.fromDegrees(lastLon, lastLat)
            );
          }
        } catch {
          globeHeight = undefined;
        }
        callbacksRef.current.onTelemetryChange({
          lat: lastLat,
          lon: lastLon,
          cameraAltitudeMeters: alt,
          terrainElevationMeters:
            globeHeight !== undefined && Number.isFinite(globeHeight)
              ? globeHeight
              : null,
          headingDeg,
          pitchDeg,
          scaleText: computeScaleBarText(alt),
        });
      };

      const cameraListener = viewer.camera.changed.addEventListener(emitTelemetry);
      viewer.camera.percentageChanged = 0.02;

      // Tile loading progress listener
      const tileProgressRemove = viewer.scene.globe.tileLoadProgressEvent.addEventListener(
        (queuedTiles: number) => {
          const cfg = getProviderConfig(settings.activeImageryProvider);
          callbacksRef.current.onImageryStatusChange({
            providerId: cfg.id,
            providerName: cfg.shortName,
            attribution: cfg.attribution,
            tilesLoading: queuedTiles,
            isLoading: queuedTiles > 0,
            hasError: false,
          });
        }
      );

      // Mouse & click interactions
      const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

      handler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
        const cartesian = viewer.camera.pickEllipsoid(
          movement.endPosition,
          viewer.scene.globe.ellipsoid
        );
        if (cartesian) {
          const carto = Cesium.Cartographic.fromCartesian(cartesian);
          lastLat = Cesium.Math.toDegrees(carto.latitude);
          lastLon = Cesium.Math.toDegrees(carto.longitude);
          emitTelemetry();
        }
      }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

      handler.setInputAction((click: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        const tool = activeToolRef.current;

        if (tool === 'navigate') {
          const picked = viewer.scene.pick(click.position);
          if (Cesium.defined(picked) && picked.id && typeof picked.id.id === 'string') {
            if (!picked.id.id.startsWith('__draft_')) {
              callbacksRef.current.onSelectFeature(picked.id.id);
              return;
            }
          }
          return;
        }

        const ray = viewer.camera.getPickRay(click.position);
        const cartesian = ray
          ? viewer.scene.globe.pick(ray, viewer.scene) ??
            viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid)
          : viewer.camera.pickEllipsoid(click.position, viewer.scene.globe.ellipsoid);

        if (!cartesian) return;
        const carto = Cesium.Cartographic.fromCartesian(cartesian);
        const lat = Cesium.Math.toDegrees(carto.latitude);
        const lon = Cesium.Math.toDegrees(carto.longitude);
        const alt =
          Number.isFinite(carto.height) && Math.abs(carto.height) < 20_000
            ? carto.height
            : 0;

        if (tool === 'inspect') {
          callbacksRef.current.onInspectLocation(lat, lon, alt);
          return;
        }

        if (tool === 'marker' || tool === 'point' || tool === 'label') {
          callbacksRef.current.onCreateFeatureFromTool(tool, [{ lat, lon, alt }]);
          return;
        }

        if (tool === 'measure_circle' && draftPointsRef.current.length === 1) {
          const center = draftPointsRef.current[0];
          const edge = { lat, lon, alt };
          draftPointsRef.current = [];
          callbacksRef.current.onDraftPointsChange([]);
          syncDraftEntities(viewer, []);
          callbacksRef.current.onCreateFeatureFromTool('measure_circle', [center, edge]);
          return;
        }

        const nextPts = [...draftPointsRef.current, { lat, lon, alt }];
        draftPointsRef.current = nextPts;
        callbacksRef.current.onDraftPointsChange(nextPts);
        syncDraftEntities(viewer, nextPts);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

      handler.setInputAction(() => {
        const tool = activeToolRef.current;
        if (
          tool === 'line' ||
          tool === 'polygon' ||
          tool === 'measure_distance' ||
          tool === 'measure_area' ||
          tool === 'route'
        ) {
          const pts = [...draftPointsRef.current];
          if (
            (tool === 'polygon' || tool === 'measure_area') &&
            pts.length < 3
          ) {
            return;
          }
          if (pts.length < 2) return;
          draftPointsRef.current = [];
          callbacksRef.current.onDraftPointsChange([]);
          syncDraftEntities(viewer, []);
          callbacksRef.current.onCreateFeatureFromTool(tool, pts);
        }
      }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

      // Botão direito: atalho para o menu de contexto da feição
      const globeCanvas = viewer.scene.canvas;
      const blockContextMenu = (event: Event) => event.preventDefault();
      globeCanvas.addEventListener('contextmenu', blockContextMenu);

      handler.setInputAction(
        (click: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
          const onContextMenuFeature = callbacksRef.current.onContextMenuFeature;
          if (!onContextMenuFeature) return;

          let id: string | null = null;
          if (activeToolRef.current === 'navigate') {
            const picked = viewer.scene.pick(click.position);
            if (
              Cesium.defined(picked) &&
              picked.id &&
              typeof picked.id.id === 'string' &&
              !picked.id.id.startsWith('__draft_')
            ) {
              id = picked.id.id;
            }
          }

          const rect = globeCanvas.getBoundingClientRect();
          onContextMenuFeature(
            id,
            rect.left + click.position.x,
            rect.top + click.position.y
          );
        },
        Cesium.ScreenSpaceEventType.RIGHT_CLICK
      );

      emitTelemetry();

      return () => {
        globeCanvas.removeEventListener('contextmenu', blockContextMenu);
        handler.destroy();
        cameraListener();
        tileProgressRemove();
        if (!viewer.isDestroyed()) {
          viewer.destroy();
        }
        viewerRef.current = null;
      };
    }, []);

    // Switch satellite imagery provider via adapter
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;

      let cancelled = false;
      const cfg = getProviderConfig(settings.activeImageryProvider);

      callbacksRef.current.onImageryStatusChange({
        providerId: cfg.id,
        providerName: cfg.shortName,
        attribution: cfg.attribution,
        tilesLoading: 1,
        isLoading: true,
        hasError: false,
      });

      createImageryAdapter(
        settings.activeImageryProvider,
        settings.cesiumIonToken,
        settings.historicalDate
      )
        .then(({ provider, config }) => {
          if (cancelled || viewer.isDestroyed()) return;
          viewer.imageryLayers.removeAll(true);
          const layer = viewer.imageryLayers.addImageryProvider(provider);

          provider.errorEvent.addEventListener((err) => {
            if (cancelled) return;
            callbacksRef.current.onImageryStatusChange({
              providerId: config.id,
              providerName: config.shortName,
              attribution: config.attribution,
              tilesLoading: 0,
              isLoading: false,
              hasError: true,
              lastError: err?.message || 'Falha ao carregar bloco de imagem',
            });
          });

          if (settings.showGrid) {
            gridLayerRef.current = viewer.imageryLayers.addImageryProvider(
              new Cesium.GridImageryProvider({
                color: Cesium.Color.fromCssColorString('#00A3FF').withAlpha(0.35),
                glowColor: Cesium.Color.TRANSPARENT,
                backgroundColor: Cesium.Color.TRANSPARENT,
              })
            );
          }

          layer.brightness = 1.02;
          callbacksRef.current.onImageryStatusChange({
            providerId: config.id,
            providerName: config.shortName,
            attribution: config.attribution,
            tilesLoading: 0,
            isLoading: false,
            hasError: false,
          });
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          const msg = err instanceof Error ? err.message : 'Erro no provedor de satélite';
          callbacksRef.current.onImageryStatusChange({
            providerId: cfg.id,
            providerName: cfg.shortName,
            attribution: cfg.attribution,
            tilesLoading: 0,
            isLoading: false,
            hasError: true,
            lastError: msg,
          });
        });

      return () => {
        cancelled = true;
      };
    }, [
      settings.activeImageryProvider,
      settings.cesiumIonToken,
      settings.historicalDate,
      settings.showGrid,
    ]);

    // Apply solar lighting & time of day
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;
      viewer.scene.globe.enableLighting = settings.sunLightingEnabled;
      if (settings.sunLightingEnabled) {
        const now = new Date();
        now.setUTCHours(Math.floor(settings.sunHourUtc), (settings.sunHourUtc % 1) * 60, 0, 0);
        viewer.clock.currentTime = Cesium.JulianDate.fromDate(now);
      }
    }, [settings.sunLightingEnabled, settings.sunHourUtc]);

    // Apply scene view mode (3D / 2D / Columbus 2.5D)
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;
      viewer.camera.cancelFlight();
      if (settings.sceneMode === '2d' && viewer.scene.mode !== Cesium.SceneMode.SCENE2D) {
        viewer.scene.morphTo2D(0);
      } else if (
        settings.sceneMode === 'columbus' &&
        viewer.scene.mode !== Cesium.SceneMode.COLUMBUS_VIEW
      ) {
        viewer.scene.morphToColumbusView(0);
      } else if (settings.sceneMode === '3d' && viewer.scene.mode !== Cesium.SceneMode.SCENE3D) {
        viewer.scene.morphTo3D(0);
      }
    }, [settings.sceneMode]);

    // Apply quality profile, atmosphere & vertical exaggeration
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;

      if (settings.qualityProfile === 'economic') {
        viewer.resolutionScale = 0.75;
        viewer.scene.globe.maximumScreenSpaceError = 4.0;
        viewer.scene.postProcessStages.fxaa.enabled = false;
        viewer.scene.requestRenderMode = true;
      } else if (settings.qualityProfile === 'balanced') {
        viewer.resolutionScale = 1.0;
        viewer.scene.globe.maximumScreenSpaceError = 2.0;
        viewer.scene.postProcessStages.fxaa.enabled = true;
        viewer.scene.requestRenderMode = false;
      } else {
        viewer.resolutionScale = Math.min(window.devicePixelRatio || 1, 2);
        viewer.scene.globe.maximumScreenSpaceError = 1.25;
        viewer.scene.postProcessStages.fxaa.enabled = true;
        viewer.scene.requestRenderMode = false;
      }

      if (viewer.scene.skyAtmosphere) {
        viewer.scene.skyAtmosphere.show = settings.showAtmosphere;
      }
      viewer.scene.globe.showGroundAtmosphere = settings.showAtmosphere;
      viewer.scene.verticalExaggeration = settings.terrainEnabled
        ? settings.verticalExaggeration
        : 1.0;
    }, [
      settings.qualityProfile,
      settings.showAtmosphere,
      settings.terrainEnabled,
      settings.verticalExaggeration,
    ]);

    // Apply 3D Terrain if Ion token is configured and terrainEnabled is true
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;

      if (!settings.terrainEnabled || !settings.cesiumIonToken.trim()) {
        viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
        return;
      }

      let cancelled = false;
      Cesium.Ion.defaultAccessToken = settings.cesiumIonToken.trim();
      Cesium.createWorldTerrainAsync({
        requestWaterMask: true,
        requestVertexNormals: true,
      })
        .then((terrain) => {
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.terrainProvider = terrain;
          }
        })
        .catch(() => {
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
          }
        });

      return () => {
        cancelled = true;
      };
    }, [settings.terrainEnabled, settings.cesiumIonToken]);

    // Clear draft when switching back to navigate
    useEffect(() => {
      const viewer = viewerRef.current;
      if (activeTool === 'navigate' && viewer && !viewer.isDestroyed()) {
        draftPointsRef.current = [];
        callbacksRef.current.onDraftPointsChange([]);
        syncDraftEntities(viewer, []);
      }
    }, [activeTool]);

    // Sync persisted features with Cesium entities respecting layer visibility
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;

      const toRemove = viewer.entities.values.filter(
        (e) => !String(e.id).startsWith('__draft_')
      );
      toRemove.forEach((e) => viewer.entities.remove(e));

      const layerMap = new Map(layers.map((l) => [l.id, l]));

      const resolveIconUrl = (
        f: GeoFeature,
        allowLegacyDefaultPin: boolean
      ): string | undefined => {
        if (f.style.iconUrl) return f.style.iconUrl;
        if (f.style.iconId) return buildMarkerIconDataUrl(f.style.iconId, f.style.color);
        if (f.style.iconRef) return assetUrls[f.style.iconRef];
        // Marcadores/observações antigos (sem ícone salvo) passam a usar o alfinete padrão.
        if (allowLegacyDefaultPin) {
          return buildMarkerIconDataUrl(DEFAULT_MARKER_ICON_ID, f.style.color);
        }
        return undefined;
      };

      const originalLabel = (f: GeoFeature, opacity: number, pixelOffsetY: number) => {
        const labelCssColor = normalizeMarkerColor(f.style.labelColor, '#F1F3F5');
        return {
          text: f.name,
          font: (() => {
            const size = Math.max(
              9,
              Math.min(28, Math.round(f.style.fontSize ?? 11 * (f.style.labelScale ?? 0.9)))
            );
            const family = f.style.fontFamily || 'Segoe UI, Inter, sans-serif';
            return `600 ${size}px ${family}`;
          })(),
          fillColor:
            (Cesium.Color.fromCssColorString(labelCssColor) ?? Cesium.Color.WHITE).withAlpha(
              opacity
            ),
          outlineColor: Cesium.Color.fromCssColorString(
            getLabelOutlineColor(labelCssColor)
          ).withAlpha(0.85 * opacity),
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cesium.Cartesian2(0, pixelOffsetY),
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 3_000_000),
        };
      };

      // Índice dos marcadores/pontos visíveis: o rótulo de uma linha nunca deve
      // cair sobre um marcador (senão o pino exibe dois textos sobrepostos).
      const markerIndex = buildMarkerIndex(
        features.flatMap((f) => {
          if (f.feature_type !== 'marker' && f.feature_type !== 'point') return [];
          if (f.coordinates.length === 0) return [];
          const layer = layerMap.get(f.layer_id);
          if (layer && !layer.visible) return [];
          return [f.coordinates[0]];
        })
      );

      features.forEach((f) => {
        const layer = layerMap.get(f.layer_id);
        if (layer && !layer.visible) return;
        const opacity = layer ? layer.opacity : 1.0;
        const isSelected = false;
        const imported = !!f.style.imported;
        const showOriginalLabel =
          imported && f.style.showLabel !== false && f.name.trim().length > 0;

        const baseColor = Cesium.Color.fromCssColorString(
          isSelected && !imported ? '#5CE1E6' : f.style.color || '#00A3FF'
        );

        if (f.feature_type === 'label' && f.coordinates.length >= 1) {
          // Rótulos independentes ocultos pelo controle "Exibir rótulos da camada".
          if (f.style.showLabel === false) return;
          const c = f.coordinates[0];
          const useAltitude =
            (f.style.altitudeMode === 'absolute' ||
              f.style.altitudeMode === 'relativeToGround') &&
            c.alt !== undefined;
          const position = Cesium.Cartesian3.fromDegrees(
            c.lon,
            c.lat,
            useAltitude ? c.alt ?? 0 : 0
          );
          const heightReference = useAltitude
            ? Cesium.HeightReference.NONE
            : Cesium.HeightReference.CLAMP_TO_GROUND;
          const fontSize = clampLabelFontSize(
            f.style.fontSize ?? DEFAULT_LABEL_STYLE.fontSize
          );
          const fontFamily = f.style.fontFamily || DEFAULT_LABEL_STYLE.fontFamily;
          const labelCssColor = normalizeMarkerColor(
            f.style.labelColor || f.style.color,
            DEFAULT_LABEL_STYLE.color
          );
          const textColor =
            Cesium.Color.fromCssColorString(labelCssColor) ?? Cesium.Color.WHITE;
          const outlineColor = Cesium.Color.fromCssColorString(
            getLabelOutlineColor(labelCssColor)
          );

          viewer.entities.add({
            id: f.id,
            name: f.name,
            position,
            label: {
              text: f.name.trim().length > 0 ? f.name : 'Rótulo',
              font: `600 ${fontSize}px ${fontFamily}`,
              fillColor: textColor.withAlpha(opacity),
              outlineColor: outlineColor.withAlpha(0.92 * opacity),
              outlineWidth: Math.max(3, Math.min(6, Math.round(fontSize / 5))),
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              heightReference,
              horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
              verticalOrigin: Cesium.VerticalOrigin.CENTER,
              // Perto da câmera o texto fica sempre legível; em visões amplas o
              // depth test oculta rótulos que estão do outro lado do planeta.
              disableDepthTestDistance: 150_000,
            },
          });
          return;
        }

        if (
          (f.feature_type === 'marker' || f.feature_type === 'point') &&
          f.coordinates.length >= 1
        ) {
          const c = f.coordinates[0];
          const legacyDefaultPin =
            !imported && !f.style.iconUrl && !f.style.iconId && !f.style.iconRef;
          const iconUrl = resolveIconUrl(f, !imported);

          const useAltitude =
            (f.style.altitudeMode === 'absolute' ||
              f.style.altitudeMode === 'relativeToGround') &&
            c.alt !== undefined;
          const position = Cesium.Cartesian3.fromDegrees(
            c.lon,
            c.lat,
            useAltitude ? c.alt ?? 0 : 0
          );
          const heightReference = useAltitude
            ? Cesium.HeightReference.NONE
            : Cesium.HeightReference.CLAMP_TO_GROUND;

          if (iconUrl) {
            // Ícone original (KMZ embutido, ícone padrão Google Earth ou URL)
            // ou modelo da biblioteca interna de marcadores (estilo Google Earth).
            const builtInIconId =
              f.style.iconId ??
              (legacyDefaultPin ? DEFAULT_MARKER_ICON_ID : undefined);
            const builtInHotSpot =
              builtInIconId && !f.style.iconUrl
                ? getMarkerIconHotSpot(builtInIconId)
                : null;
            const hsX = f.style.iconHotSpotX ?? builtInHotSpot?.x ?? 0.5;
            const hsY = f.style.iconHotSpotY ?? builtInHotSpot?.y ?? 0.5;
            const xUnits = f.style.iconHotSpotXUnits ?? 'fraction';
            const yUnits = f.style.iconHotSpotYUnits ?? 'fraction';
            const horizontalOrigin =
              xUnits === 'fraction'
                ? hsX <= 0.25
                  ? Cesium.HorizontalOrigin.LEFT
                  : hsX >= 0.75
                  ? Cesium.HorizontalOrigin.RIGHT
                  : Cesium.HorizontalOrigin.CENTER
                : Cesium.HorizontalOrigin.CENTER;
            const verticalOrigin =
              yUnits === 'fraction'
                ? hsY <= 0.25
                  ? Cesium.VerticalOrigin.TOP
                  : hsY >= 0.75
                  ? Cesium.VerticalOrigin.BOTTOM
                  : Cesium.VerticalOrigin.CENTER
                : Cesium.VerticalOrigin.CENTER;
            const iconScale =
              f.style.iconScale && f.style.iconScale > 0 ? f.style.iconScale : 1;
            // Rótulo acima do topo do ícone (considera o anchor vertical e a escala).
            const labelOffsetY =
              -Math.round(32 * iconScale * Math.min(1, Math.max(0, hsY))) - 6;

            viewer.entities.add({
              id: f.id,
              name: f.name,
              position,
              billboard: {
                image: iconUrl,
                scale: iconScale * (isSelected ? 1.12 : 1),
                horizontalOrigin,
                verticalOrigin,
                heightReference,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              },
              label:
                imported && !builtInHotSpot
                  ? showOriginalLabel
                    ? originalLabel(f, opacity, 8)
                    : undefined
                  : f.style.showLabel !== false
                  ? originalLabel(f, opacity, labelOffsetY)
                  : undefined,
            });
            return;
          }

          viewer.entities.add({
            id: f.id,
            name: f.name,
            position: Cesium.Cartesian3.fromDegrees(c.lon, c.lat, c.alt ?? 0),
            point: {
              pixelSize: isSelected ? 14 : f.feature_type === 'marker' ? 11 : 8,
              color: baseColor.withAlpha(opacity),
              outlineColor: Cesium.Color.fromCssColorString('#060A12'),
              outlineWidth: 2,
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            },
            label: imported
              ? showOriginalLabel
                ? {
                    ...originalLabel(f, opacity, 14),
                    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 3_000_000),
                  }
                : undefined
              : f.style.showLabel !== false
              ? {
                  ...originalLabel(f, opacity, -18),
                  distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 2_500_000),
                }
              : undefined,
          });
        } else if (
          (f.feature_type === 'line' || f.feature_type === 'route') &&
          f.coordinates.length >= 2
        ) {
          const dist = polylineDistanceMeters(f.coordinates);
          const hasAltitude = f.coordinates.some((c) => c.alt !== undefined);
          const useAltitude =
            (f.style.altitudeMode === 'absolute' ||
              f.style.altitudeMode === 'relativeToGround') &&
            hasAltitude;
          const positions = f.coordinates.map((c) =>
            Cesium.Cartesian3.fromDegrees(
              c.lon,
              c.lat,
              useAltitude ? c.alt ?? 0 : 0
            )
          );
          const lineAlpha = Math.max(
            0,
            Math.min(1, (f.style.lineOpacity ?? 1) * opacity)
          );
          const baseWidth = f.style.width || 3;
          const hasOutline =
            imported &&
            !!f.style.lineOutlineColor &&
            (f.style.lineOutlineWidth ?? 0) > 0;
          const lineMaterial = hasOutline
            ? new Cesium.PolylineOutlineMaterialProperty({
                color: baseColor.withAlpha(lineAlpha),
                outlineColor: Cesium.Color.fromCssColorString(
                  f.style.lineOutlineColor as string
                ).withAlpha(lineAlpha),
                outlineWidth: Math.max(1, f.style.lineOutlineWidth ?? 1),
              })
            : baseColor.withAlpha(lineAlpha);

          // O rótulo fica no meio real do traçado (não em um vértice, que nas
          // linhas de 2 pontos é a ponta e coincide com o marcador do poste).
          const placement = getLineLabelPlacement(f.coordinates, markerIndex);
          const labelAnchor = placement?.anchor ?? f.coordinates[0];
          const showLineLabel = !!placement && !placement.collidesWithMarker;
          const lineLabelSize = Math.max(
            9,
            Math.min(28, Math.round(f.style.fontSize ?? 11 * (f.style.labelScale ?? 1)))
          );
          const lineLabelCssColor = normalizeMarkerColor(f.style.labelColor, '#7DD3FC');
          const lineLabelFamily = f.style.fontFamily || 'Inter, Segoe UI, sans-serif';
          viewer.entities.add({
            id: f.id,
            name: f.name,
            position: Cesium.Cartesian3.fromDegrees(
              labelAnchor.lon,
              labelAnchor.lat,
              useAltitude ? labelAnchor.alt ?? 0 : 0
            ),
            polyline: {
              positions,
              width: isSelected ? baseWidth + (imported ? 1.5 : 2) : baseWidth,
              material: lineMaterial,
              clampToGround: !useAltitude,
            },
            label: imported
              ? showOriginalLabel && showLineLabel
                ? {
                    ...originalLabel(f, opacity, -12),
                    // Nomes de trechos importados (ex.: "pt2545") só aparecem
                    // bem de perto, quando a linha é longa o bastante na tela
                    // para o rótulo ficar separado dos marcadores das pontas.
                    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(
                      0,
                      Math.max(10, dist * 4)
                    ),
                  }
                : undefined
              : showLineLabel && f.style.showLabel !== false
              ? {
                  text: `${f.name} (${formatDistance(dist)})`,
                  font: `600 ${lineLabelSize}px ${lineLabelFamily}`,
                  fillColor: (
                    Cesium.Color.fromCssColorString(lineLabelCssColor) ?? Cesium.Color.WHITE
                  ).withAlpha(opacity),
                  outlineColor: Cesium.Color.fromCssColorString(
                    getLabelOutlineColor(lineLabelCssColor)
                  ).withAlpha(0.9 * opacity),
                  outlineWidth: 3,
                  style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                  pixelOffset: new Cesium.Cartesian2(0, -12),
                  distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 1_000_000),
                }
              : undefined,
          });
        } else if (f.feature_type === 'polygon' && f.coordinates.length >= 3) {
          const area = polygonAreaSquareMeters(f.coordinates);
          const perim = polygonPerimeterMeters(f.coordinates);
          const positions = f.coordinates.map((c) =>
            Cesium.Cartesian3.fromDegrees(c.lon, c.lat)
          );
          const centerLat =
            f.coordinates.reduce((acc, c) => acc + c.lat, 0) / f.coordinates.length;
          const centerLon =
            f.coordinates.reduce((acc, c) => acc + c.lon, 0) / f.coordinates.length;

          const strokeColor = Cesium.Color.fromCssColorString(
            imported && f.style.polygonOutlineColor
              ? f.style.polygonOutlineColor
              : isSelected && !imported
              ? '#5CE1E6'
              : f.style.color || '#00A3FF'
          );
          const fillColor = Cesium.Color.fromCssColorString(
            imported && f.style.polygonFillColor
              ? f.style.polygonFillColor
              : isSelected && !imported
              ? '#5CE1E6'
              : f.style.color || '#00A3FF'
          );
          const fillAlpha =
            (imported
              ? f.style.polygonFillOpacity ?? f.style.fillOpacity ?? 0.28
              : f.style.fillOpacity || 0.28) * opacity;
          const fillDisabled = imported && f.style.polygonFill === false;
          const outlineWidth = imported
            ? f.style.polygonOutlineWidth ?? 2
            : 2;
          const polygonLabelSize = Math.max(
            9,
            Math.min(28, Math.round(f.style.fontSize ?? 11 * (f.style.labelScale ?? 1)))
          );
          const polygonLabelCssColor = normalizeMarkerColor(f.style.labelColor, '#E6F0FF');
          const polygonLabelFamily = f.style.fontFamily || 'Inter, Segoe UI, sans-serif';

          viewer.entities.add({
            id: f.id,
            name: f.name,
            position: Cesium.Cartesian3.fromDegrees(centerLon, centerLat),
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(positions),
              material: fillDisabled
                ? Cesium.Color.TRANSPARENT
                : fillColor.withAlpha(Math.max(0, Math.min(1, fillAlpha))),
              outline: imported ? outlineWidth > 0 : true,
              outlineColor: strokeColor.withAlpha(opacity),
            },
            polyline:
              outlineWidth > 0
                ? {
                    positions: [...positions, positions[0]],
                    width: isSelected ? outlineWidth + 1.5 : outlineWidth,
                    material: strokeColor.withAlpha(opacity),
                    clampToGround: true,
                  }
                : undefined,
            label: imported
              ? showOriginalLabel
                ? originalLabel(f, opacity, 0)
                : undefined
              : f.style.showLabel !== false
              ? {
                  text: `${f.name}\n${formatArea(area)} | ${formatDistance(perim)}`,
                  font: `600 ${polygonLabelSize}px ${polygonLabelFamily}`,
                  fillColor: (
                    Cesium.Color.fromCssColorString(polygonLabelCssColor) ?? Cesium.Color.WHITE
                  ).withAlpha(opacity),
                  outlineColor: Cesium.Color.fromCssColorString(
                    getLabelOutlineColor(polygonLabelCssColor)
                  ).withAlpha(0.9 * opacity),
                  outlineWidth: 3,
                  style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                  distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 800_000),
                }
              : undefined,
          });
        }
      });
    }, [features, layers, assetUrls]);

    // Sync GroundOverlays
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed()) return;

      const oldOverlays = viewer.entities.values.filter((e) =>
        String(e.id).startsWith('__overlay_')
      );
      oldOverlays.forEach((e) => viewer.entities.remove(e));

      groundOverlays.forEach((ov) => {
        if (!ov.visible) return;
        viewer.entities.add({
          id: `__overlay_${ov.id}`,
          name: ov.name,
          rectangle: {
            coordinates: Cesium.Rectangle.fromDegrees(
              ov.west,
              ov.south,
              ov.east,
              ov.north
            ),
            material: new Cesium.ImageMaterialProperty({
              image: ov.imageDataUrl,
              transparent: true,
              color: Cesium.Color.WHITE.withAlpha(ov.opacity),
            }),
          },
        });
      });
    }, [groundOverlays]);

    // Flight Simulator loop
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed() || !flightMode) return;

      const keys = new Set<string>();
      let throttle = 55;
      let rollDeg = 0;

      const onKeyDown = (e: KeyboardEvent) => {
        keys.add(e.key.toLowerCase());
        if (e.key === 'PageUp' || e.key === 'q' || e.key === 'Q') {
          throttle = Math.min(100, throttle + 8);
        }
        if (e.key === 'PageDown' || e.key === 'e' || e.key === 'E') {
          throttle = Math.max(10, throttle - 8);
        }
      };
      const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      let rafId = 0;
      let lastTime = performance.now();

      const tick = (now: number) => {
        if (viewer.isDestroyed()) return;
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        const pitchRate = 0.7 * dt;
        const yawRate = 0.9 * dt;

        if (keys.has('arrowup') || keys.has('w')) viewer.camera.lookDown(pitchRate);
        if (keys.has('arrowdown') || keys.has('s')) viewer.camera.lookUp(pitchRate);
        if (keys.has('arrowleft') || keys.has('a')) {
          viewer.camera.lookLeft(yawRate);
          rollDeg = Math.max(-35, rollDeg - 60 * dt);
        } else if (keys.has('arrowright') || keys.has('d')) {
          viewer.camera.lookRight(yawRate);
          rollDeg = Math.min(35, rollDeg + 60 * dt);
        } else {
          rollDeg *= 0.92;
        }

        const speedMps = 40 + (throttle / 100) * 650;
        viewer.camera.moveForward(speedMps * dt);

        const carto = viewer.camera.positionCartographic;
        onFlightTelemetry({
          speedKnots: speedMps * 1.94384,
          altitudeMeters: Math.max(0, carto?.height ?? 0),
          headingDeg: (safeToDegrees(viewer.camera.heading, 0) + 360) % 360,
          pitchDeg: safeToDegrees(viewer.camera.pitch, 0),
          rollDeg,
          throttlePct: throttle,
        });

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      };
    }, [flightMode, onFlightTelemetry]);

    // No modo Navegar (inclusive ao passar/clicar em marcadores) o ponteiro
    // fica como seta padrão, sem a "mãozinha" de arrastar. As ferramentas de
    // desenho/medição continuam com a mira (crosshair).
    const cursorClass =
      activeTool === 'navigate' ? 'cursor-default' : 'cursor-crosshair';

    return (
      <div
        ref={containerRef}
        className={`w-full h-full relative ${cursorClass}`}
        aria-label="Globo Terrestre 3D JPS EARTH"
      />
    );
  }
);
