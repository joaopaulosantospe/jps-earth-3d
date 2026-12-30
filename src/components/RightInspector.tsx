import React, { useEffect, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Info,
  MapPin,
  Navigation,
  Palette,
  Play,
  Satellite,
  Trash2,
  Type,
} from 'lucide-react';
import type {
  FeatureStyle,
  GeoFeature,
  ImageryLoadStatus,
  SatelliteProviderConfig,
} from '@/types/geo';
import {
  formatArea,
  formatCoordinates,
  formatDistance,
} from '@/utils/geodesy';
import type { ElevationProfilePoint } from '@/services/elevation/elevationService';
import { ElevationProfileChart } from '@/components/ElevationProfileChart';
import { MarkerStyleControls } from '@/components/MarkerStyleControls';
import { LabelStyleControls } from '@/components/LabelStyleControls';
import {
  applyCustomMarkerIcon,
  featureStylePatchFromMarkerStyle,
  markerStyleFromFeature,
  type MarkerStyleValue,
} from '@/utils/markerStyle';
import {
  featureStylePatchFromLabelStyle,
  labelStyleFromFeature,
} from '@/utils/labelStyle';

interface InspectedPoint {
  lat: number;
  lon: number;
  elevationMeters: number | null;
  source: string;
}

interface RightInspectorProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  width: number;
  onResizeWidth: (w: number) => void;
  inspectedPoint: InspectedPoint | null;
  selectedFeature: GeoFeature | null;
  onUpdateFeature: (f: GeoFeature) => void;
  onDeleteFeature: (id: string) => void;
  onFlyToFeature: (f: GeoFeature) => void;
  onLoadElevationProfile: (f: GeoFeature) => void;
  onStartRouteTour: (f: GeoFeature) => void;
  elevationProfile: ElevationProfilePoint[];
  isLoadingProfile: boolean;
  providerConfig: SatelliteProviderConfig;
  imageryStatus: ImageryLoadStatus;
  assetUrls?: Record<string, string>;
  onOpenMarkerLibrary?: () => void;
  /** Nome da camada da feição selecionada (usado no rótulo da edição em lote). */
  layerName?: string;
  /** Quantidade de marcadores na camada da feição selecionada. */
  layerMarkerCount?: number;
  /** Altera o estilo de todos os marcadores de uma camada de uma vez. */
  onUpdateFeaturesInLayer?: (
    layerId: string,
    patchStyle: (style: FeatureStyle) => FeatureStyle
  ) => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  collapsed,
  onToggleCollapse,
  width,
  onResizeWidth,
  inspectedPoint,
  selectedFeature,
  onUpdateFeature,
  onDeleteFeature,
  onFlyToFeature,
  onLoadElevationProfile,
  onStartRouteTour,
  elevationProfile,
  isLoadingProfile,
  providerConfig,
  imageryStatus,
  assetUrls = {},
  onOpenMarkerLibrary,
  layerName,
  layerMarkerCount = 0,
  onUpdateFeaturesInLayer,
}) => {
  const [applyToLayer, setApplyToLayer] = useState(false);

  // Ao selecionar outro elemento, recomeça editando apenas esse marcador.
  useEffect(() => {
    setApplyToLayer(false);
  }, [selectedFeature?.id]);

  const isPlacemark =
    selectedFeature?.feature_type === 'marker' ||
    selectedFeature?.feature_type === 'point';
  const isLabel = selectedFeature?.feature_type === 'label';
  const customIconUrl = selectedFeature
    ? selectedFeature.style.iconUrl ??
      (selectedFeature.style.iconRef ? assetUrls[selectedFeature.style.iconRef] : undefined)
    : undefined;

  /** Marcadores da mesma camada que também podem receber o estilo. */
  const canApplyToLayer = Boolean(
    onUpdateFeaturesInLayer && selectedFeature && layerMarkerCount > 1
  );

  /** Aplica o estilo no marcador selecionado — ou em toda a camada, se marcado. */
  const handleMarkerStylePatch = (patch: Partial<MarkerStyleValue>) => {
    if (!selectedFeature) return;
    if (applyToLayer && onUpdateFeaturesInLayer) {
      onUpdateFeaturesInLayer(selectedFeature.layer_id, (style) =>
        featureStylePatchFromMarkerStyle(style, patch)
      );
      return;
    }
    onUpdateFeature({
      ...selectedFeature,
      style: featureStylePatchFromMarkerStyle(selectedFeature.style, patch),
    });
  };

  /** Mesma lógica acima para a imagem personalizada do marcador. */
  const handleCustomIconPatch = (url: string | undefined) => {
    if (!selectedFeature) return;
    if (applyToLayer && onUpdateFeaturesInLayer) {
      onUpdateFeaturesInLayer(selectedFeature.layer_id, (style) =>
        applyCustomMarkerIcon(style, url)
      );
      return;
    }
    onUpdateFeature({
      ...selectedFeature,
      style: applyCustomMarkerIcon(selectedFeature.style, url),
    });
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(440, Math.max(240, startW - (ev.clientX - startX)));
      onResizeWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        title="Abrir Painel de Propriedades"
        className="absolute right-3 top-3 z-20 w-9 h-9 rounded-lg jps-panel-glass border border-jps-border hover:border-jps-electric flex items-center justify-center text-jps-cyan shadow-panel"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
    );
  }

  return (
    <aside
      style={{ width }}
      className="jps-panel-glass border-l border-jps-border flex flex-col h-full shrink-0 relative z-20"
    >
      <div
        onMouseDown={startResize}
        className="w-1 h-full absolute left-0 top-0 cursor-col-resize hover:bg-jps-electric/60 transition-colors"
      />

      <div className="h-10 px-3 border-b border-jps-border flex items-center justify-between shrink-0">
        <span className="text-xs font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5" />
          Inspetor Geográfico
        </span>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="text-jps-muted hover:text-jps-text p-1"
          title="Recolher painel"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
        {/* Ponto Consultado */}
        <section className="p-2.5 rounded-lg bg-jps-bg/70 border border-jps-border space-y-1.5">
          <h3 className="text-[11px] font-semibold text-jps-muted uppercase tracking-wider flex items-center gap-1.5">
            <Crosshair className="w-3.5 h-3.5 text-jps-electric" />
            Ponto Consultado
          </h3>
          {inspectedPoint ? (
            <div className="space-y-1 font-mono text-[11px]">
              <div className="text-jps-text">
                {formatCoordinates(inspectedPoint.lat, inspectedPoint.lon)}
              </div>
              <div className="text-jps-sky">
                Altitude SRTM:{' '}
                {inspectedPoint.elevationMeters !== null
                  ? `${Math.round(inspectedPoint.elevationMeters)} m`
                  : 'Não disponível'}
              </div>
              <div className="text-[10px] text-jps-muted font-sans">
                Fonte: {inspectedPoint.source}
              </div>
            </div>
          ) : (
            <p className="text-jps-muted">
              Ative a ferramenta &ldquo;Consultar Ponto&rdquo; e clique no globo para
              inspecionar coordenadas e altitude.
            </p>
          )}
        </section>

        {/* Feição Selecionada */}
        <section className="p-2.5 rounded-lg bg-jps-bg/70 border border-jps-border space-y-2.5">
          <h3 className="text-[11px] font-semibold text-jps-muted uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-jps-cyan" />
            Elemento Selecionado
          </h3>

          {selectedFeature ? (
            <div className="space-y-2.5">
              <div>
                <label className="text-[10px] text-jps-muted block mb-1">
                  {isLabel ? 'Texto do rótulo' : 'Nome'}
                </label>
                <input
                  type="text"
                  value={selectedFeature.name}
                  placeholder={isLabel ? 'Digite o texto exibido no globo' : undefined}
                  onChange={(e) =>
                    onUpdateFeature({ ...selectedFeature, name: e.target.value })
                  }
                  className="w-full h-8 px-2 rounded bg-jps-surface border border-jps-border text-xs focus:outline-none focus:border-jps-electric"
                />
              </div>

              <div>
                <label className="text-[10px] text-jps-muted block mb-1">
                  Descrição
                </label>
                <textarea
                  rows={2}
                  value={selectedFeature.description ?? ''}
                  onChange={(e) =>
                    onUpdateFeature({
                      ...selectedFeature,
                      description: e.target.value,
                    })
                  }
                  className="w-full p-2 rounded bg-jps-surface border border-jps-border text-xs focus:outline-none focus:border-jps-electric"
                />
              </div>

              {isPlacemark ? (
                <div className="space-y-2 pt-2 border-t border-jps-border">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5" />
                      Estilo do marcador
                    </span>
                    {onOpenMarkerLibrary && (
                      <button
                        type="button"
                        onClick={onOpenMarkerLibrary}
                        className="text-[10px] text-jps-sky hover:text-jps-text hover:underline"
                      >
                        Abrir biblioteca
                      </button>
                    )}
                  </div>
                  {canApplyToLayer && (
                    <label
                      className="flex items-start gap-2 rounded border border-jps-border bg-jps-surface px-2 py-1.5 cursor-pointer hover:border-jps-electric/60 transition-colors"
                      title="Edita o estilo de todos os marcadores desta camada de uma só vez"
                    >
                      <input
                        type="checkbox"
                        checked={applyToLayer}
                        onChange={(e) => setApplyToLayer(e.target.checked)}
                        className="mt-px w-3.5 h-3.5 accent-jps-electric shrink-0"
                      />
                      <span className="text-[10px] leading-snug text-jps-muted">
                        Aplicar em todos os marcadores da camada
                        {layerName ? ` “${layerName}”` : ''} ({layerMarkerCount})
                      </span>
                    </label>
                  )}
                  <MarkerStyleControls
                    key={selectedFeature.id}
                    compact
                    value={markerStyleFromFeature(selectedFeature)}
                    labelPreview={selectedFeature.name}
                    customIconUrl={customIconUrl}
                    allowCustomIcon
                    onChange={handleMarkerStylePatch}
                    onCustomIconUrlChange={handleCustomIconPatch}
                  />
                </div>
              ) : isLabel ? (
                <div className="space-y-2 pt-2 border-t border-jps-border">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
                      <Type className="w-3.5 h-3.5" />
                      Estilo do rótulo
                    </span>
                  </div>
                  <LabelStyleControls
                    key={`label-${selectedFeature.id}`}
                    compact
                    value={labelStyleFromFeature(selectedFeature)}
                    previewText={selectedFeature.name || 'Rótulo'}
                    onChange={(patch) =>
                      onUpdateFeature({
                        ...selectedFeature,
                        style: featureStylePatchFromLabelStyle(
                          selectedFeature.style,
                          patch
                        ),
                      })
                    }
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-jps-muted">Cor</span>
                  <input
                    type="color"
                    value={selectedFeature.style.color}
                    onChange={(e) =>
                      onUpdateFeature({
                        ...selectedFeature,
                        style: { ...selectedFeature.style, color: e.target.value },
                      })
                    }
                    className="w-8 h-6 bg-transparent border-0 cursor-pointer"
                  />
                </div>
              )}

              {selectedFeature.metrics && !isLabel && (
                <div className="p-2 rounded bg-jps-surface border border-jps-border space-y-1 font-mono text-[11px]">
                  <div>Vértices: {selectedFeature.metrics.pointCount}</div>
                  {selectedFeature.metrics.distanceMeters !== undefined && (
                    <div className="text-jps-cyan">
                      Distância: {formatDistance(selectedFeature.metrics.distanceMeters)}
                    </div>
                  )}
                  {selectedFeature.metrics.perimeterMeters !== undefined && (
                    <div className="text-jps-sky">
                      Perímetro: {formatDistance(selectedFeature.metrics.perimeterMeters)}
                    </div>
                  )}
                  {selectedFeature.metrics.areaSqMeters !== undefined && (
                    <div className="text-jps-electric">
                      Área: {formatArea(selectedFeature.metrics.areaSqMeters)}
                    </div>
                  )}
                  {selectedFeature.metrics.radiusMeters !== undefined && (
                    <div className="text-jps-cyan">
                      Raio: {formatDistance(selectedFeature.metrics.radiusMeters)}
                    </div>
                  )}
                </div>
              )}

              {(selectedFeature.feature_type === 'line' ||
                selectedFeature.feature_type === 'route') &&
                selectedFeature.coordinates.length >= 2 && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={isLoadingProfile}
                        onClick={() => onLoadElevationProfile(selectedFeature)}
                        className="py-1.5 px-2 rounded bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-cyan flex items-center justify-center gap-1 disabled:opacity-50"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        <span>{isLoadingProfile ? 'Carregando...' : 'Perfil Relevo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartRouteTour(selectedFeature)}
                        className="py-1.5 px-2 rounded bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-text flex items-center justify-center gap-1"
                      >
                        <Play className="w-3.5 h-3.5 text-jps-electric" />
                        <span>Sobrevoar</span>
                      </button>
                    </div>
                    {elevationProfile.length >= 2 && (
                      <ElevationProfileChart points={elevationProfile} />
                    )}
                  </div>
                )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onFlyToFeature(selectedFeature)}
                  className="flex-1 py-1.5 rounded bg-jps-electric hover:bg-jps-electricHover text-white flex items-center justify-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Ir até</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFeature(selectedFeature.id)}
                  className="px-2.5 py-1.5 rounded bg-jps-danger/20 hover:bg-jps-danger/40 border border-jps-danger/50 text-jps-danger"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-jps-muted">
              Clique em um marcador, rótulo, linha, rota ou polígono no globo ou na
              aba Camadas para editar suas propriedades.
            </p>
          )}
        </section>

        {/* Fonte de Imagens Ativa */}
        <section className="p-2.5 rounded-lg bg-jps-bg/70 border border-jps-border space-y-1.5">
          <h3 className="text-[11px] font-semibold text-jps-muted uppercase tracking-wider flex items-center gap-1.5">
            <Satellite className="w-3.5 h-3.5 text-jps-electric" />
            Fonte Cartográfica Ativa
          </h3>
          <div className="font-medium text-jps-text">{providerConfig.name}</div>
          <p className="text-[11px] text-jps-muted">{providerConfig.resolutionNote}</p>
          <p className="text-[10px] text-jps-sky">
            Licença: {providerConfig.licenseNote}
          </p>
          <p className="text-[10px] text-jps-muted">
            Atribuição: {imageryStatus.attribution}
          </p>
        </section>
      </div>
    </aside>
  );
};
