import React, { useEffect, useMemo } from 'react';
import {
  Activity,
  Minus,
  Navigation,
  Palette,
  Pencil,
  Play,
  Plus,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import type { GeoFeature } from '@/types/geo';
import { hasOriginalMarkerStyle } from '@/utils/markerStyle';
import {
  featureFontSizeMax,
  featureFontSizeMin,
  getFeatureFontSize,
} from '@/utils/featureFont';

const MENU_WIDTH = 256;
const ROW_HEIGHT = 32;
const SECTION_TITLE_HEIGHT = 18;
const FONT_ROW_HEIGHT = 36;
const SECTION_PADDING = 10;

export interface FeatureContextMenuProps {
  /** Feição sob o cursor do mouse. */
  feature: GeoFeature;
  /** Coordenadas (clientX/clientY) do clique com o botão direito. */
  x: number;
  y: number;
  onClose: () => void;
  /** Abre o Inspetor Geográfico com a feição selecionada. */
  onEditProperties: () => void;
  /** Abre a Biblioteca de Marcadores (modelos, cor, tamanho e fonte do rótulo). */
  onOpenMarkerLibrary?: () => void;
  onFlyTo: () => void;
  onDelete: () => void;
  /** Perfil de elevação (linhas e rotas). */
  onLoadProfile?: () => void;
  /** Sobrevoar a feição (linhas e rotas). */
  onStartTour?: () => void;
  /**
   * Desfazer: restaura o estilo original guardado antes da primeira alteração
   * de marcador, fonte, tamanho ou rótulo. Exibido apenas quando há snapshot.
   */
  onRestoreOriginalStyle?: () => void;
  /**
   * Ajusta o tamanho da fonte do rótulo em pixels (`delta` positivo aumenta,
   * negativo diminui). Exibe a seção "Fonte" com os botões − / +.
   */
  onAdjustFontSize?: (delta: number) => void;
}

interface MenuItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
}

/** Grupo de opções do menu, com cabeçalho opcional para organizar a tela. */
interface MenuSection {
  key: string;
  /** Cabeçalho curto do grupo (ex.: Estilo, Fonte, Navegação). */
  title?: string;
  items: MenuItem[];
  /** Conteúdo próprio da seção (linha de tamanho de fonte). */
  content?: React.ReactNode;
}

/**
 * Menu de contexto exibido ao clicar com o botão direito sobre uma feição
 * no globo. Organizado em seções: Estilo (com desfazer para o estilo
 * original), Fonte (tamanho do texto) e Navegação.
 */
export const FeatureContextMenu: React.FC<FeatureContextMenuProps> = ({
  feature,
  x,
  y,
  onClose,
  onEditProperties,
  onOpenMarkerLibrary,
  onFlyTo,
  onDelete,
  onLoadProfile,
  onStartTour,
  onRestoreOriginalStyle,
  onAdjustFontSize,
}) => {
  const isMarker = feature.feature_type === 'marker' || feature.feature_type === 'point';
  const isLabel = feature.feature_type === 'label';
  const isPath =
    (feature.feature_type === 'line' || feature.feature_type === 'route') &&
    feature.coordinates.length >= 2;

  /** O usuário já alterou marcador/fonte/tamanho/rótulo e pode desfazer. */
  const canRestoreOriginal = hasOriginalMarkerStyle(feature.style);
  const fontSize = getFeatureFontSize(feature);
  const fontSizeMin = featureFontSizeMin(feature);
  const fontSizeMax = featureFontSizeMax(feature);
  const labelHidden = feature.style.showLabel === false;

  const sections = useMemo<MenuSection[]>(() => {
    const styleItems: MenuItem[] = [
      {
        key: 'edit',
        label: isLabel ? 'Editar texto e estilo' : 'Editar propriedades',
        icon: <Pencil className="w-3.5 h-3.5" />,
        onClick: onEditProperties,
      },
    ];

    if (isMarker && onOpenMarkerLibrary) {
      styleItems.push({
        key: 'library',
        label: 'Modelos, cor e fonte',
        icon: <Palette className="w-3.5 h-3.5" />,
        onClick: onOpenMarkerLibrary,
      });
    }

    if (isLabel) {
      styleItems.push({
        key: 'label-style',
        label: 'Fonte e cor do rótulo',
        icon: <Type className="w-3.5 h-3.5" />,
        onClick: onEditProperties,
      });
    }

    if (canRestoreOriginal && onRestoreOriginalStyle) {
      styleItems.push({
        key: 'restore',
        label: 'Voltar ao original',
        icon: <Undo2 className="w-3.5 h-3.5" />,
        onClick: onRestoreOriginalStyle,
      });
    }

    const navItems: MenuItem[] = [
      {
        key: 'fly',
        label: 'Ir até',
        icon: <Navigation className="w-3.5 h-3.5" />,
        onClick: onFlyTo,
      },
    ];

    if (isPath && onLoadProfile) {
      navItems.push({
        key: 'profile',
        label: 'Perfil de relevo',
        icon: <Activity className="w-3.5 h-3.5" />,
        onClick: onLoadProfile,
      });
    }

    if (isPath && onStartTour) {
      navItems.push({
        key: 'tour',
        label: 'Sobrevoar',
        icon: <Play className="w-3.5 h-3.5" />,
        onClick: onStartTour,
      });
    }

    const list: MenuSection[] = [
      { key: 'style', title: 'Estilo', items: styleItems },
    ];

    if (onAdjustFontSize) {
      list.push({
        key: 'font',
        title: 'Fonte',
        items: [],
        content: (
          <div
            role="group"
            aria-label="Tamanho da fonte do rótulo"
            className="flex items-center justify-between gap-2 px-3 py-1.5"
          >
            <span
              className={`flex items-center gap-1.5 text-[10px] ${
                labelHidden ? 'text-jps-muted/60' : 'text-jps-muted'
              }`}
            >
              <Type className="w-3.5 h-3.5 text-jps-cyan" />
              Tamanho da fonte
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Diminuir tamanho da fonte"
                title={`Diminuir (mínimo ${fontSizeMin}px)`}
                disabled={labelHidden || fontSize <= fontSizeMin}
                onClick={() => onAdjustFontSize(-1)}
                className="w-6 h-6 rounded-md border border-jps-border bg-jps-elevated text-jps-text hover:bg-jps-electric/25 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span
                className={`w-11 text-center font-mono text-[10px] ${
                  labelHidden ? 'text-jps-muted/60' : 'text-jps-sky'
                }`}
              >
                {fontSize}px
              </span>
              <button
                type="button"
                aria-label="Aumentar tamanho da fonte"
                title={`Aumentar (máximo ${fontSizeMax}px)`}
                disabled={labelHidden || fontSize >= fontSizeMax}
                onClick={() => onAdjustFontSize(1)}
                className="w-6 h-6 rounded-md border border-jps-border bg-jps-elevated text-jps-text hover:bg-jps-electric/25 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        ),
      });
    }

    list.push({ key: 'nav', title: 'Navegação', items: navItems });
    list.push({
      key: 'actions',
      items: [
        {
          key: 'delete',
          label: 'Excluir',
          icon: <Trash2 className="w-3.5 h-3.5" />,
          onClick: onDelete,
          danger: true,
        },
      ],
    });

    return list;
  }, [
    isMarker,
    isLabel,
    isPath,
    canRestoreOriginal,
    onEditProperties,
    onOpenMarkerLibrary,
    onFlyTo,
    onDelete,
    onLoadProfile,
    onStartTour,
    onRestoreOriginalStyle,
    onAdjustFontSize,
    fontSize,
    fontSizeMin,
    fontSizeMax,
    labelHidden,
  ]);

  // Fecha com Esc.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  /** Altura estimada do menu, para mantê-lo dentro da janela. */
  const menuHeight = useMemo(() => {
    let height = 36; // cabeçalho com o nome da feição
    sections.forEach((section, index) => {
      if (index > 0) height += 1; // divisor entre seções
      height += SECTION_PADDING;
      if (section.title) height += SECTION_TITLE_HEIGHT;
      height += section.items.length * ROW_HEIGHT;
      if (section.content) height += FONT_ROW_HEIGHT;
    });
    return height + 8;
  }, [sections]);

  // Posição preservada dentro da janela.
  const position = useMemo(() => {
    const maxX = Math.max(8, window.innerWidth - MENU_WIDTH - 8);
    const maxY = Math.max(8, window.innerHeight - menuHeight - 8);
    return {
      left: Math.min(Math.max(8, x), maxX),
      top: Math.min(Math.max(8, y), maxY),
    };
  }, [x, y, menuHeight]);

  return (
    <div
      className="fixed inset-0 z-50"
      onMouseDown={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        role="menu"
        aria-label={`Opções de ${feature.name}`}
        style={{ left: position.left, top: position.top, width: MENU_WIDTH }}
        onMouseDown={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute bg-jps-surface border border-jps-border rounded-lg shadow-panel overflow-hidden py-1"
      >
        <div className="px-3 py-1.5 border-b border-jps-border truncate text-[11px] font-semibold text-jps-text">
          {feature.name || 'Sem nome'}
        </div>
        {sections.map((section, index) => (
          <div
            key={section.key}
            className={`py-1 ${index > 0 ? 'border-t border-jps-border/60' : ''}`}
          >
            {section.title && (
              <div className="px-3 pb-1 text-[9px] font-semibold uppercase tracking-wider text-jps-muted">
                {section.title}
              </div>
            )}
            {section.items.map((item) => (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                onClick={() => {
                  item.onClick();
                  onClose();
                }}
                className={`w-full px-3 h-8 flex items-center gap-2 text-left text-[11px] transition-colors ${
                  item.danger
                    ? 'text-jps-danger hover:bg-jps-danger/15'
                    : 'text-jps-text hover:bg-jps-electric/15'
                }`}
              >
                <span
                  className={`shrink-0 ${item.danger ? 'text-jps-danger' : 'text-jps-cyan'}`}
                >
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            ))}
            {section.content}
          </div>
        ))}
      </div>
    </div>
  );
};
