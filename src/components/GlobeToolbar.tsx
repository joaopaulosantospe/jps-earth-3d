import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Compass,
  Home,
  Maximize2,
  Minus,
  Minimize2,
  Plus,
  Settings,
  Undo2,
} from 'lucide-react';
import type { AppSettings, SceneViewMode } from '@/types/geo';

interface GlobeToolbarProps {
  canUndo: boolean;
  onUndo: () => void;
  onHome: () => void;
  onResetNorth: () => void;
  /** Cabeçalho atual do globo (graus), usado para rotacionar a bússola. */
  headingDeg: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onTiltUp: () => void;
  onTiltDown: () => void;
  sceneMode: SceneViewMode;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
}

const BUTTON_CLASS =
  'w-9 h-9 flex items-center justify-center text-jps-muted hover:text-jps-text hover:bg-jps-elevated transition-colors disabled:opacity-35 disabled:pointer-events-none';

const CARD_CLASS =
  'flex flex-col items-center bg-jps-panel/95 border border-jps-border rounded-lg shadow-panel overflow-hidden';

/**
 * Barra de navegação flutuante sobre o globo, no estilo do Google Earth:
 * botões brancos arredondados empilhados no canto superior direito do globo
 * (desfazer, início, bússola, zoom, inclinação, projeção, tela cheia e
 * configurações).
 */
export const GlobeToolbar: React.FC<GlobeToolbarProps> = ({
  canUndo,
  onUndo,
  onHome,
  onResetNorth,
  headingDeg,
  onZoomIn,
  onZoomOut,
  onTiltUp,
  onTiltDown,
  sceneMode,
  onUpdateSettings,
  isFullscreen,
  onToggleFullscreen,
  onOpenSettings,
}) => {
  const cycleSceneMode = () => {
    const order: SceneViewMode[] = ['3d', '2d', 'columbus'];
    const next = order[(order.indexOf(sceneMode) + 1) % order.length];
    onUpdateSettings({ sceneMode: next });
  };

  return (
    <div
      aria-label="Barra de navegação do globo"
      className="absolute top-3 right-3 z-20 flex flex-col gap-2 items-end select-none"
    >
      {/* Desfazer */}
      <div className={CARD_CLASS}>
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Desfazer (Ctrl+Z)"
          aria-label="Desfazer"
          className={BUTTON_CLASS}
        >
          <Undo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Início + Norte */}
      <div className={CARD_CLASS}>
        <button
          type="button"
          onClick={onHome}
          title="Posição Inicial (H)"
          aria-label="Posição inicial"
          className={BUTTON_CLASS}
        >
          <Home className="w-4 h-4" />
        </button>
        <div className="w-5 h-px bg-jps-border" />
        <button
          type="button"
          onClick={onResetNorth}
          title={`Norte / Bússola (R) — ${Math.round(headingDeg)}°`}
          aria-label="Alinhar ao norte"
          className={BUTTON_CLASS}
        >
          <Compass
            className="w-4 h-4 text-jps-cyan transition-transform duration-150"
            style={{ transform: `rotate(${-headingDeg}deg)` }}
          />
        </button>
      </div>

      {/* Zoom */}
      <div className={CARD_CLASS}>
        <button
          type="button"
          onClick={onZoomIn}
          title="Aproximar (+)"
          aria-label="Aproximar"
          className={BUTTON_CLASS}
        >
          <Plus className="w-4 h-4" />
        </button>
        <div className="w-5 h-px bg-jps-border" />
        <button
          type="button"
          onClick={onZoomOut}
          title="Afastar (-)"
          aria-label="Afastar"
          className={BUTTON_CLASS}
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Inclinação */}
      <div className={CARD_CLASS}>
        <button
          type="button"
          onClick={onTiltUp}
          title="Inclinar para cima"
          aria-label="Inclinar para cima"
          className={BUTTON_CLASS}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div className="w-5 h-px bg-jps-border" />
        <button
          type="button"
          onClick={onTiltDown}
          title="Inclinar para baixo"
          aria-label="Inclinar para baixo"
          className={BUTTON_CLASS}
        >
          <ArrowDown className="w-4 h-4" />
        </button>
      </div>

      {/* Projeção + janela + configurações */}
      <div className={CARD_CLASS}>
        <button
          type="button"
          onClick={cycleSceneMode}
          title="Alternar Projeção (3D / 2D / 2.5D)"
          aria-label="Alternar projeção"
          className={`${BUTTON_CLASS} text-[10px] font-mono font-semibold`}
        >
          {sceneMode === 'columbus' ? '2.5D' : sceneMode.toUpperCase()}
        </button>
        <div className="w-5 h-px bg-jps-border" />
        <button
          type="button"
          onClick={onToggleFullscreen}
          title="Tela Cheia (F11)"
          aria-label="Alternar tela cheia"
          className={BUTTON_CLASS}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>
        <div className="w-5 h-px bg-jps-border" />
        <button
          type="button"
          onClick={onOpenSettings}
          title="Configurações"
          aria-label="Configurações"
          className={BUTTON_CLASS}
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
