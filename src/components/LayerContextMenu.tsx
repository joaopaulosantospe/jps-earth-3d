import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ALargeSmall, Palette, Tags, Trash2 } from 'lucide-react';
import type { LayerItem } from '@/types/geo';

const MENU_WIDTH = 272;
const MENU_GUTTER = 8;

interface LayerContextMenuProps {
  /** Camada em que o usuário clicou com o botão direito. */
  layer: LayerItem;
  /** Quantidade total de feições da camada. */
  featureCount: number;
  /** Quantidade de marcadores/pontos da camada. */
  markerCount: number;
  /** Coordenadas (clientX/clientY) do clique com o botão direito. */
  x: number;
  y: number;
  onClose: () => void;
  /** Abre o seletor de fonte que atua em toda a camada. */
  onOpenFont: () => void;
  /** Abre a biblioteca de marcadores atuando em toda a camada. */
  onOpenMarkers: () => void;
  /** Abre os controles de rótulos atuando em toda a camada. */
  onOpenLabels: () => void;
  /** Exclui a camada e todos os itens dela. */
  onDelete: () => void;
  /** Indica se a camada pode ser excluída (ex.: manter ao menos uma camada). */
  canDelete?: boolean;
}

const ActionItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  description?: string;
  badge?: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  disabledTitle?: string;
}> = ({
  icon,
  label,
  description,
  badge,
  onClick,
  disabled,
  danger = false,
  disabledTitle = 'Nenhum item compatível nesta camada',
}) => (
  <button
    type="button"
    role="menuitem"
    disabled={disabled}
    title={disabled ? disabledTitle : undefined}
    onClick={onClick}
    className={`w-full px-3 py-2 flex items-center gap-2.5 text-left transition-colors disabled:opacity-40 disabled:pointer-events-none ${
      danger
        ? 'text-jps-danger hover:bg-jps-danger/15'
        : 'text-jps-text hover:bg-jps-electric/15'
    }`}
  >
    <span
      className={`w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${
        danger
          ? 'bg-jps-danger/15 border-jps-danger/30 text-jps-danger'
          : 'bg-jps-electric/15 border-jps-electric/30 text-jps-cyan'
      }`}
    >
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[11px] font-medium">{label}</span>
      {description && (
        <span className="block truncate text-[10px] text-jps-muted">{description}</span>
      )}
    </span>
    {badge && (
      <span className="shrink-0 rounded bg-jps-elevated px-1.5 py-0.5 font-mono text-[10px] text-jps-muted">
        {badge}
      </span>
    )}
  </button>
);

/**
 * Menu exibido ao clicar com o botão direito sobre uma camada nas abas
 * Camadas e Arquivos. Contém as ações de estilo da camada (alterar fonte,
 * marcadores e rótulos) e a opção de excluir a camada.
 */
export const LayerContextMenu: React.FC<LayerContextMenuProps> = ({
  layer,
  featureCount,
  markerCount,
  x,
  y,
  onClose,
  onOpenFont,
  onOpenMarkers,
  onOpenLabels,
  onDelete,
  canDelete = true,
}) => {
  const [position, setPosition] = useState(() => ({
    left: Math.max(MENU_GUTTER, x),
    top: Math.max(MENU_GUTTER, y),
  }));
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Fecha com Esc.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Mantém o menu dentro da janela, medindo a altura real depois de renderizar.
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = rect.width || MENU_WIDTH;
    const height = rect.height || 240;
    const maxLeft = Math.max(MENU_GUTTER, window.innerWidth - width - MENU_GUTTER);
    const maxTop = Math.max(MENU_GUTTER, window.innerHeight - height - MENU_GUTTER);
    const next = {
      left: Math.min(Math.max(MENU_GUTTER, x), maxLeft),
      top: Math.min(Math.max(MENU_GUTTER, y), maxTop),
    };
    setPosition((prev) =>
      prev.left === next.left && prev.top === next.top ? prev : next
    );
  }, [x, y, layer.id]);

  const runAndClose = (fn: () => void) => {
    fn();
    onClose();
  };

  const formatLabel = layer.source_format ? layer.source_format.toUpperCase() : 'VETOR';
  const hasFeatures = featureCount > 0;

  return createPortal(
    <div
      className="fixed inset-0 z-50"
      data-testid="layer-context-menu-overlay"
      onMouseDown={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={menuRef}
        role="menu"
        aria-label={`Opções da camada ${layer.name}`}
        style={{
          left: position.left,
          top: position.top,
          width: MENU_WIDTH,
          maxHeight: 'calc(100vh - 16px)',
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute bg-jps-surface border border-jps-border rounded-lg shadow-panel overflow-y-auto py-1"
      >
        {/* Cabeçalho da camada */}
        <div className="px-3 pt-1 pb-2 border-b border-jps-border">
          <div
            className="text-[11px] font-semibold text-jps-text truncate"
            title={layer.name}
          >
            {layer.name}
          </div>
          <div className="text-[10px] text-jps-muted flex items-center gap-1.5">
            <span className="px-1 py-0.5 rounded bg-jps-elevated text-jps-sky font-mono">
              {formatLabel} · {featureCount}
            </span>
            <span className="truncate">Estilo da camada</span>
          </div>
        </div>

        <div className="py-1">
          <ActionItem
            icon={<ALargeSmall className="w-4 h-4" />}
            label="Alterar fonte da camada..."
            description="Fonte dos textos de marcadores, rótulos e linhas"
            disabled={!hasFeatures}
            onClick={() => runAndClose(onOpenFont)}
          />
          <ActionItem
            icon={<Palette className="w-4 h-4" />}
            label="Alterar marcadores da camada..."
            description="Modelo, cor, tamanho e rótulo dos marcadores"
            badge={String(markerCount)}
            disabled={markerCount === 0}
            onClick={() => runAndClose(onOpenMarkers)}
          />
          <ActionItem
            icon={<Tags className="w-4 h-4" />}
            label="Alterar rótulos da camada..."
            description="Fonte, tamanho, cor e visibilidade dos rótulos"
            badge={String(featureCount)}
            disabled={!hasFeatures}
            onClick={() => runAndClose(onOpenLabels)}
          />
        </div>

        <div className="py-1 border-t border-jps-border">
          <ActionItem
            icon={<Trash2 className="w-4 h-4" />}
            label="Excluir camada"
            description="Remove a camada e todos os itens dela"
            danger
            disabled={!canDelete}
            disabledTitle="Mantenha ao menos uma camada no projeto"
            onClick={() => runAndClose(onDelete)}
          />
        </div>

        <div className="mx-3 pt-1.5 pb-1 border-t border-jps-border text-[10px] leading-snug text-jps-muted">
          As alterações são aplicadas a todos os itens da camada e aparecem no mapa
          imediatamente.
        </div>
      </div>
    </div>,
    document.body
  );
};
