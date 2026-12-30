import React, { useEffect, useState } from 'react';
import { Check, Layers, MapPin, Palette, RotateCcw, Undo2, X } from 'lucide-react';
import type { AppSettings, FeatureStyle, GeoFeature } from '@/types/geo';
import { MarkerStyleControls } from '@/components/MarkerStyleControls';
import {
  DEFAULT_MARKER_STYLE,
  applyCustomMarkerIcon,
  applyDefaultMarkerStyle,
  featureStylePatchFromMarkerStyle,
  hasOriginalMarkerStyle,
  markerStyleFromFeature,
  markerStyleFromSettings,
  restoreOriginalMarkerStyle,
  settingsPatchFromMarkerStyle,
  type MarkerStyleValue,
} from '@/utils/markerStyle';

/** Dados de uma camada quando o modal edita diretamente os marcadores dela. */
export interface MarkerLayerTarget {
  layerId: string;
  layerName: string;
  markerCount: number;
  /** Primeiro marcador da camada, usado para derivar o estilo atual. */
  sample: GeoFeature | null;
  /** Quantidade de marcadores alterados que ainda têm estilo original guardado. */
  originalCount?: number;
}

interface MarkerLibraryModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  selectedMarker: GeoFeature | null;
  onUpdateFeature: (feature: GeoFeature) => void;
  assetUrls?: Record<string, string>;
  initialTarget?: MarkerLibraryTarget;
  /** Altera o estilo de todos os marcadores da camada de uma vez. */
  onUpdateFeaturesInLayer?: (
    layerId: string,
    patchStyle: (style: FeatureStyle) => FeatureStyle
  ) => void;
  /** Quantidade de marcadores na camada do marcador selecionado. */
  layerMarkerCount?: number;
  /** Quantidade de marcadores alterados na camada do marcador selecionado. */
  layerOriginalMarkerCount?: number;
  /** Restaura o estilo original de todos os marcadores alterados de uma camada. */
  onRestoreOriginalMarkersInLayer?: (layerId: string) => void | Promise<number>;
  /**
   * Edição em lote de uma camada específica, aberta pelo menu de contexto da
   * camada. Quando informado, o modal aplica todas as mudanças diretamente
   * aos marcadores dessa camada e o mapa é atualizado na hora.
   */
  layerTarget?: MarkerLayerTarget | null;
}

type MarkerLibraryTarget = 'default' | 'selected' | 'layer';

export const MarkerLibraryModal: React.FC<MarkerLibraryModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  selectedMarker,
  onUpdateFeature,
  assetUrls = {},
  initialTarget = 'default',
  onUpdateFeaturesInLayer,
  layerMarkerCount = 0,
  layerOriginalMarkerCount = 0,
  onRestoreOriginalMarkersInLayer,
  layerTarget = null,
}) => {
  const [target, setTarget] = useState<MarkerLibraryTarget>(initialTarget);
  const selectedMarkerId = selectedMarker?.id ?? null;

  useEffect(() => {
    if (!open) return;
    if (layerTarget) {
      setTarget('layer');
      return;
    }
    setTarget(initialTarget === 'selected' && selectedMarkerId ? 'selected' : 'default');
  }, [open, initialTarget, selectedMarkerId, layerTarget?.layerId]);

  if (!open) return null;

  const layerMode = Boolean(layerTarget && onUpdateFeaturesInLayer);
  const editingLayer =
    layerMode ||
    (target === 'layer' &&
      Boolean(selectedMarker) &&
      Boolean(onUpdateFeaturesInLayer) &&
      layerMarkerCount > 1);
  const editingSelected = !layerMode && target === 'selected' && Boolean(selectedMarker);
  const editingFeature = layerMode
    ? Boolean(layerTarget?.sample)
    : (editingSelected || editingLayer) && Boolean(selectedMarker);
  const editingTargetMarker = layerMode
    ? layerTarget?.sample ?? null
    : editingFeature
    ? selectedMarker
    : null;
  const activeLayerId = layerMode ? layerTarget?.layerId : selectedMarker?.layer_id;

  /** Há opção de editar em lote quando a camada tem outros marcadores. */
  const canEditLayer =
    !layerMode &&
    Boolean(onUpdateFeaturesInLayer && selectedMarker && layerMarkerCount > 1);

  const value =
    editingTargetMarker && (layerMode || editingSelected || editingLayer)
      ? markerStyleFromFeature(editingTargetMarker)
      : markerStyleFromSettings(settings);

  const customIconUrl = editingTargetMarker
    ? editingTargetMarker.style.iconUrl ??
      (editingTargetMarker.style.iconRef
        ? assetUrls[editingTargetMarker.style.iconRef]
        : undefined)
    : undefined;

  const handleChange = (patch: Partial<MarkerStyleValue>) => {
    if (editingLayer && activeLayerId && onUpdateFeaturesInLayer) {
      onUpdateFeaturesInLayer(activeLayerId, (style) =>
        featureStylePatchFromMarkerStyle(style, patch)
      );
      return;
    }
    if (editingSelected && editingTargetMarker) {
      onUpdateFeature({
        ...editingTargetMarker,
        style: featureStylePatchFromMarkerStyle(editingTargetMarker.style, patch),
      });
      return;
    }
    onUpdateSettings(settingsPatchFromMarkerStyle(patch));
  };

  const handleCustomIconChange = (url: string | undefined) => {
    if (!editingFeature || !editingTargetMarker) return;
    if (editingLayer && activeLayerId && onUpdateFeaturesInLayer) {
      onUpdateFeaturesInLayer(activeLayerId, (style) =>
        applyCustomMarkerIcon(style, url)
      );
      return;
    }
    onUpdateFeature({
      ...editingTargetMarker,
      style: applyCustomMarkerIcon(editingTargetMarker.style, url),
    });
  };

  const handleReset = () => {
    if (
      editingLayer &&
      activeLayerId &&
      editingTargetMarker &&
      onUpdateFeaturesInLayer
    ) {
      onUpdateFeaturesInLayer(activeLayerId, (style) =>
        applyDefaultMarkerStyle({ ...editingTargetMarker, style }, settings).style
      );
      return;
    }
    if (editingSelected && editingTargetMarker) {
      onUpdateFeature(applyDefaultMarkerStyle(editingTargetMarker, settings));
      return;
    }
    onUpdateSettings(settingsPatchFromMarkerStyle(DEFAULT_MARKER_STYLE));
  };

  /** Há estilo original guardado para restaurar no marcador/camada em edição? */
  const canRestoreOriginal = editingLayer
    ? layerMode
      ? (layerTarget?.originalCount ?? 0) > 0
      : layerOriginalMarkerCount > 0 ||
        Boolean(editingTargetMarker && hasOriginalMarkerStyle(editingTargetMarker.style))
    : editingSelected && editingTargetMarker
    ? hasOriginalMarkerStyle(editingTargetMarker.style)
    : false;

  const handleRestoreOriginal = () => {
    if (!canRestoreOriginal) return;
    if (editingLayer && activeLayerId) {
      if (onRestoreOriginalMarkersInLayer) {
        void onRestoreOriginalMarkersInLayer(activeLayerId);
        return;
      }
      onUpdateFeaturesInLayer?.(activeLayerId, restoreOriginalMarkerStyle);
      return;
    }
    if (editingSelected && editingTargetMarker) {
      onUpdateFeature({
        ...editingTargetMarker,
        style: restoreOriginalMarkerStyle(editingTargetMarker.style),
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Biblioteca de Marcadores — Modelos e Fonte"
        className="w-full max-w-2xl max-h-[90vh] bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-jps-text flex items-center gap-2">
              <Palette className="w-4 h-4 text-jps-electric" />
              Biblioteca de Marcadores — Modelos e Fonte
            </h2>
            <p className="mt-0.5 text-[11px] text-jps-muted">
              Escolha o modelo, a cor, o tamanho e a fonte do rótulo, como no Google Earth.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar biblioteca de marcadores"
            className="text-jps-muted hover:text-jps-text p-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {layerMode && layerTarget ? (
            <div className="rounded-lg border border-jps-border bg-jps-bg/70 px-3 py-2 text-[11px] text-jps-muted">
              <div className="font-medium text-jps-text flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-jps-cyan" />
                Toda a camada “{layerTarget.layerName}”
              </div>
              <div className="mt-0.5">
                As alterações abaixo são aplicadas imediatamente aos{' '}
                {layerTarget.markerCount}{' '}
                {layerTarget.markerCount === 1 ? 'marcador' : 'marcadores'} desta camada
                e atualizadas no mapa.
              </div>
            </div>
          ) : selectedMarker ? (
            <div className="space-y-1.5">
              <div
                className={`grid grid-cols-1 gap-2 ${
                  canEditLayer ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setTarget('default')}
                  aria-pressed={!editingSelected && !editingLayer}
                  className={`text-left rounded-lg border p-2.5 transition-all ${
                    !editingSelected && !editingLayer
                      ? 'bg-jps-electric/15 border-jps-electric text-jps-text'
                      : 'bg-jps-bg border-jps-border text-jps-muted hover:text-jps-text'
                  }`}
                >
                  <div className="font-medium">Padrão para novos marcadores</div>
                  <div className="mt-0.5 text-[10px] text-jps-muted">
                    Aplicado sempre que você criar um novo marcador.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('selected')}
                  aria-pressed={editingSelected}
                  className={`text-left rounded-lg border p-2.5 transition-all ${
                    editingSelected
                      ? 'bg-jps-electric/15 border-jps-electric text-jps-text'
                      : 'bg-jps-bg border-jps-border text-jps-muted hover:text-jps-text'
                  }`}
                >
                  <div className="font-medium flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-jps-cyan" />
                    Marcador selecionado
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-jps-muted">
                    Aplicar somente em &ldquo;{selectedMarker.name}&rdquo;.
                  </div>
                </button>
                {canEditLayer && (
                  <button
                    type="button"
                    onClick={() => setTarget('layer')}
                    aria-pressed={editingLayer}
                    className={`text-left rounded-lg border p-2.5 transition-all ${
                      editingLayer
                        ? 'bg-jps-electric/15 border-jps-electric text-jps-text'
                        : 'bg-jps-bg border-jps-border text-jps-muted hover:text-jps-text'
                    }`}
                  >
                    <div className="font-medium flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-jps-cyan" />
                      Toda a camada
                    </div>
                    <div className="mt-0.5 text-[10px] text-jps-muted">
                      Estilo nos {layerMarkerCount} marcadores desta camada.
                    </div>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-jps-border bg-jps-bg/70 px-3 py-2 text-[11px] text-jps-muted">
              Defina abaixo o estilo padrão dos próximos marcadores. Para personalizar um marcador
              existente, selecione-o no globo ou na lista de camadas e abra esta biblioteca pelo
              Inspetor Geográfico.
            </div>
          )}

          <MarkerStyleControls
            key={
              layerMode && layerTarget
                ? `layer-target-${layerTarget.layerId}`
                : editingLayer && editingTargetMarker
                ? `layer-${editingTargetMarker.id}`
                : editingSelected && editingTargetMarker
                ? `selected-${editingTargetMarker.id}`
                : 'default'
            }
            value={value}
            onChange={handleChange}
            customIconUrl={customIconUrl}
            onCustomIconUrlChange={editingFeature ? handleCustomIconChange : undefined}
            allowCustomIcon={editingFeature}
            labelPreview={
              editingTargetMarker && (layerMode || editingSelected || editingLayer)
                ? editingTargetMarker.name
                : layerMode && layerTarget
                ? layerTarget.layerName
                : 'Rótulo do marcador'
            }
          />
        </div>

        <div className="px-4 py-3 border-t border-jps-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {editingFeature && (
              <button
                type="button"
                onClick={handleRestoreOriginal}
                disabled={!canRestoreOriginal}
                title={
                  canRestoreOriginal
                    ? 'Restaurar o ícone, a cor e o rótulo originais anteriores às alterações'
                    : 'Nenhum marcador alterado para restaurar'
                }
                className="px-3 py-1.5 rounded-lg bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-muted hover:text-jps-text text-xs flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Voltar ao original</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-lg bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-muted hover:text-jps-text text-xs flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                {editingLayer
                  ? 'Usar padrão na camada'
                  : editingSelected
                  ? 'Usar padrão atual'
                  : 'Restaurar padrão de fábrica'}
              </span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-jps-electric hover:bg-jps-electricHover text-white text-xs font-medium flex items-center gap-1.5 shrink-0"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Concluir</span>
          </button>
        </div>
      </div>
    </div>
  );
};
