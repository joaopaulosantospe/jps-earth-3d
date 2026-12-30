import React, { useEffect, useState } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isTauriRuntime } from '@/database/sqliteClient';

interface TitleBarProps {
  /** Oculta a barra em tela cheia, como faz a barra nativa do Windows. */
  isFullscreen?: boolean;
}

/**
 * Barra de título própria (a nativa do Windows fica desativada com
 * `decorations: false` no tauri.conf.json). Estilo inspirado no Google Earth:
 * sem ícone da janela, apenas a marca "JPS EARTH 3D" em azul, área arrastável
 * (clique duplo maximiza) e botões de minimizar/maximizar/fechar.
 */
export const TitleBar: React.FC<TitleBarProps> = ({ isFullscreen = false }) => {
  const tauriRuntime = isTauriRuntime();
  const [maximized, setMaximized] = useState(false);

  // Acompanha o estado maximizado para alternar o ícone □ / ⇄.
  useEffect(() => {
    if (!tauriRuntime || isFullscreen) return;
    const win = getCurrentWindow();
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void win
      .isMaximized()
      .then((isMax) => {
        if (!disposed) setMaximized(isMax);
      })
      .catch(() => undefined);

    void win
      .onResized(() => {
        void win
          .isMaximized()
          .then((isMax) => {
            if (!disposed) setMaximized(isMax);
          })
          .catch(() => undefined);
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
  }, [tauriRuntime, isFullscreen]);

  if (isFullscreen) return null;

  /**
   * Implementação manual do arrasto (padrão documentado pelo Tauri):
   * clique esquerdo arrasta a janela; clique duplo maximiza/restaura.
   * Os botões de janela ficam fora (marcados com `data-window-control`).
   */
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!tauriRuntime || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-window-control]')) return;
    if (e.buttons !== 1) return;
    const win = getCurrentWindow();
    if (e.detail === 2) {
      void win.toggleMaximize().catch(() => undefined);
    } else {
      void win.startDragging().catch(() => undefined);
    }
  };

  const controlClass =
    'w-12 h-8 flex items-center justify-center text-jps-text transition-colors hover:bg-jps-elevated focus-visible:outline-none focus-visible:bg-jps-elevated';

  return (
    <header
      onMouseDown={handleMouseDown}
      aria-label="Barra de título"
      className="shrink-0 h-8 flex items-center justify-between bg-jps-surface border-b border-jps-border select-none"
    >
      <span className="pl-3 flex items-center gap-2">
        <img
          src="/icon.png"
          alt=""
          aria-hidden="true"
          className="w-5 h-5 rounded shrink-0 object-contain"
          draggable={false}
        />
        <span className="text-xs font-semibold tracking-wide text-jps-electric">
          JPS EARTH 3D
        </span>
      </span>

      {tauriRuntime && (
        <div className="flex items-stretch self-stretch">
          <button
            type="button"
            data-window-control
            title="Minimizar"
            aria-label="Minimizar janela"
            onClick={() => void getCurrentWindow().minimize().catch(() => undefined)}
            className={controlClass}
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-window-control
            title={maximized ? 'Restaurar' : 'Maximizar'}
            aria-label={maximized ? 'Restaurar janela' : 'Maximizar janela'}
            onClick={() => void getCurrentWindow().toggleMaximize().catch(() => undefined)}
            className={controlClass}
          >
            {maximized ? (
              <Copy className="w-3 h-3" />
            ) : (
              <Square className="w-3 h-3" />
            )}
          </button>
          <button
            type="button"
            data-window-control
            title="Fechar"
            aria-label="Fechar janela"
            onClick={() => void getCurrentWindow().close().catch(() => undefined)}
            className="w-12 h-8 flex items-center justify-center text-jps-text transition-colors hover:bg-jps-danger hover:text-white focus-visible:outline-none"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};
