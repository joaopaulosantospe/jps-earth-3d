import React, { useEffect, useState } from 'react';
import { ALargeSmall, Check, RotateCcw, X } from 'lucide-react';
import { MARKER_FONT_FAMILIES } from '@/utils/markerIcons';
import { getLabelOutlineColor } from '@/utils/labelStyle';

export interface LayerFontModalProps {
  open: boolean;
  layerName: string;
  featureCount: number;
  /** Fonte atual da camada (derivada das feições). */
  currentFontFamily: string;
  /** Fonte padrão do aplicativo para o botão "Usar fonte padrão". */
  defaultFontFamily: string;
  /** Aplica a fonte imediatamente a todos os itens da camada. */
  onApplyFont: (fontFamily: string) => void;
  onClose: () => void;
}

/**
 * Modal de fonte de uma camada, aberto pelo menu de contexto da camada.
 * Cada escolha é aplicada na hora a todos os textos da camada (e o mapa é
 * atualizado imediatamente).
 */
export const LayerFontModal: React.FC<LayerFontModalProps> = ({
  open,
  layerName,
  featureCount,
  currentFontFamily,
  defaultFontFamily,
  onApplyFont,
  onClose,
}) => {
  const [selected, setSelected] = useState(currentFontFamily);

  useEffect(() => {
    if (open) setSelected(currentFontFamily);
  }, [open, currentFontFamily, layerName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const knownFont = MARKER_FONT_FAMILIES.find((font) => font.value === selected);
  const outline = getLabelOutlineColor('#F1F3F5');

  const apply = (fontFamily: string) => {
    setSelected(fontFamily);
    onApplyFont(fontFamily);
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
        aria-label="Fonte da Camada"
        className="w-full max-w-md max-h-[90vh] bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden flex flex-col"
      >
        <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-jps-text flex items-center gap-2">
              <ALargeSmall className="w-4 h-4 text-jps-electric" />
              Fonte da Camada
            </h2>
            <p className="mt-0.5 text-[11px] text-jps-muted truncate">
              Aplicar a fonte a todos os textos de “{layerName}” ({featureCount}{' '}
              {featureCount === 1 ? 'item' : 'itens'}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar fonte da camada"
            className="text-jps-muted hover:text-jps-text p-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto text-xs">
          <div className="relative overflow-hidden rounded-lg border border-jps-border bg-gradient-to-b from-[#0f172a] via-[#111827] to-[#1e293b] flex items-center justify-center h-24 px-4">
            <span
              className="relative z-10 max-w-full truncate text-center font-semibold text-[18px] leading-tight"
              style={{
                fontFamily: selected || defaultFontFamily,
                color: '#F1F3F5',
                textShadow: `0 0 3px ${outline}, 0 1px 2px ${outline}, 0 0 1px ${outline}`,
              }}
            >
              Exemplo de texto no globo
            </span>
            <span className="absolute right-2 top-1.5 z-10 rounded bg-black/35 px-1.5 py-0.5 font-mono text-[9px] text-jps-muted">
              {knownFont?.label ?? selected}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Fontes disponíveis para a camada"
            className="grid grid-cols-2 gap-1.5"
          >
            {MARKER_FONT_FAMILIES.map((font) => {
              const active = selected === font.value;
              return (
                <button
                  key={font.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => apply(font.value)}
                  className={`h-10 px-2.5 rounded-lg border text-left text-[12px] truncate transition-colors ${
                    active
                      ? 'bg-jps-electric/15 border-jps-electric text-jps-text'
                      : 'bg-jps-bg border-jps-border text-jps-muted hover:text-jps-text hover:border-jps-electric/60'
                  }`}
                  style={{ fontFamily: font.value }}
                >
                  {font.label}
                </button>
              );
            })}
          </div>

          <p className="rounded-lg border border-jps-border bg-jps-bg/70 px-3 py-2 text-[11px] leading-relaxed text-jps-muted">
            A fonte é aplicada imediatamente a marcadores, rótulos, linhas e polígonos
            desta camada, sem alterar as demais camadas.
          </p>
        </div>

        <div className="px-4 py-3 border-t border-jps-border flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => apply(defaultFontFamily)}
            className="px-3 py-1.5 rounded-lg bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-muted hover:text-jps-text text-xs flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Usar fonte padrão</span>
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
