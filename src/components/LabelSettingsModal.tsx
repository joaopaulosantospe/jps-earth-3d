import React from 'react';
import { Check, RotateCcw, Type, X } from 'lucide-react';
import type { AppSettings, GeoFeature } from '@/types/geo';
import { LabelStyleControls } from '@/components/LabelStyleControls';
import {
  DEFAULT_LABEL_STYLE,
  labelStyleFromFeature,
  labelStyleFromSettings,
  settingsPatchFromLabelStyle,
  type LabelStyleValue,
} from '@/utils/labelStyle';
import type { LayerLabelStylePatch } from '@/utils/layerStyle';

/** Dados de uma camada quando o modal edita os rótulos dela em vez dos padrões globais. */
export interface LabelLayerTarget {
  layerId: string;
  layerName: string;
  featureCount: number;
  /** Feição representativa para derivar a fonte/tamanho/cor atuais. */
  sample: GeoFeature | null;
  /** True quando todos os itens da camada exibem rótulo. */
  labelsVisible: boolean;
}

interface LabelSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  /** Edita os rótulos de uma camada específica (aberto pelo menu da camada). */
  layerTarget?: LabelLayerTarget | null;
  onUpdateLayerLabels?: (
    layerId: string,
    patch: LayerLabelStylePatch
  ) => void | Promise<number>;
}

export const LabelSettingsModal: React.FC<LabelSettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  layerTarget = null,
  onUpdateLayerLabels,
}) => {
  if (!open) return null;

  const editingLayer = Boolean(layerTarget && onUpdateLayerLabels);
  const value: LabelStyleValue =
    editingLayer && layerTarget
      ? layerTarget.sample
        ? labelStyleFromFeature(layerTarget.sample)
        : labelStyleFromSettings(settings)
      : labelStyleFromSettings(settings);

  const emit = (patch: LayerLabelStylePatch) => {
    if (editingLayer && layerTarget && onUpdateLayerLabels) {
      onUpdateLayerLabels(layerTarget.layerId, patch);
      return;
    }
    onUpdateSettings(settingsPatchFromLabelStyle(patch));
  };

  const handleReset = () => {
    if (editingLayer && layerTarget && onUpdateLayerLabels) {
      const defaults = labelStyleFromSettings(settings);
      onUpdateLayerLabels(layerTarget.layerId, { ...defaults, showLabel: true });
      return;
    }
    onUpdateSettings(settingsPatchFromLabelStyle(DEFAULT_LABEL_STYLE));
  };

  const previewText = editingLayer
    ? layerTarget?.sample?.name || layerTarget?.layerName || 'Exemplo de rótulo no globo'
    : 'Exemplo de rótulo no globo';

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
        aria-label={editingLayer ? 'Rótulos da Camada' : 'Rótulos — Fonte e Cor'}
        className="w-full max-w-lg max-h-[90vh] bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-jps-text flex items-center gap-2">
              <Type className="w-4 h-4 text-jps-electric" />
              {editingLayer ? 'Rótulos da Camada' : 'Rótulos — Fonte e Cor'}
            </h2>
            <p className="mt-0.5 text-[11px] text-jps-muted truncate">
              {editingLayer && layerTarget
                ? `Fonte, tamanho e cor dos rótulos de “${layerTarget.layerName}” (${layerTarget.featureCount} ${
                    layerTarget.featureCount === 1 ? 'item' : 'itens'
                  }).`
                : 'Defina a fonte, o tamanho e a cor padrão dos rótulos inseridos no globo.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações de rótulos"
            className="text-jps-muted hover:text-jps-text p-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          {editingLayer && layerTarget && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-jps-border bg-jps-bg/70 px-3 py-2">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-jps-text">
                  Exibir rótulos da camada
                </div>
                <div className="text-[10px] text-jps-muted">
                  Mostrar ou ocultar os rótulos de todos os itens desta camada no mapa.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={layerTarget.labelsVisible}
                aria-label="Exibir rótulos da camada"
                onClick={() =>
                  onUpdateLayerLabels?.(layerTarget.layerId, {
                    showLabel: !layerTarget.labelsVisible,
                  })
                }
                className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${
                  layerTarget.labelsVisible
                    ? 'bg-jps-electric border-jps-electric'
                    : 'bg-jps-elevated border-jps-border'
                }`}
              >
                {/*
                  Posição explícita: sem `left`, a bolinha herda a posição do
                  fluxo de texto (centralizada no <button>) e escapava para
                  fora da trilha. `left-0.5` + translate-x-4 mantém 3 px de
                  margem nas duas extremidades e centraliza na vertical.
                */}
                <span
                  className={`absolute left-0.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow transition-transform ${
                    layerTarget.labelsVisible ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          )}

          <LabelStyleControls
            value={value}
            onChange={emit}
            previewText={previewText}
          />

          <p className="rounded-lg border border-jps-border bg-jps-bg/70 px-3 py-2 text-[11px] leading-relaxed text-jps-muted">
            {editingLayer
              ? 'As alterações são aplicadas imediatamente a todos os itens desta camada e atualizadas no mapa, sem alterar as demais camadas.'
              : 'Dica: com a ferramenta Rótulo ativa, clique no globo para inserir. Depois edite o texto, a fonte, o tamanho e a cor no Inspetor Geográfico.'}
          </p>
        </div>

        <div className="px-4 py-3 border-t border-jps-border flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-lg bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-muted hover:text-jps-text text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{editingLayer ? 'Usar padrão atual' : 'Restaurar padrão'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-jps-electric hover:bg-jps-electricHover text-white text-xs font-medium flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Concluir</span>
          </button>
        </div>
      </div>
    </div>
  );
};
