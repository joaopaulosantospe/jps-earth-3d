import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface PhotoViewerModalProps {
  photo: { url: string; title: string } | null;
  onClose: () => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.25;

export const PhotoViewerModal: React.FC<PhotoViewerModalProps> = ({
  photo,
  onClose,
}) => {
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null
  );

  useEffect(() => {
    setFailed(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [photo?.url]);

  const zoomIn = () =>
    setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));

  const zoomOut = () =>
    setZoom((z) => {
      const next = Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (!photo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === '+' || e.key === '=') zoomIn();
      else if (e.key === '-') zoomOut();
      else if (e.key === '0') resetZoom();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photo, onClose]);

  useEffect(() => {
    if (!isDragging) return;
    const onMouseMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
    };
    const onMouseUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="max-w-4xl w-full max-h-[90vh] bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-2.5 border-b border-jps-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-jps-text truncate">
            <ImageIcon className="w-4 h-4 text-jps-electric shrink-0" />
            <span className="truncate">{photo.title}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!failed && (
              <div className="flex items-center bg-jps-bg border border-jps-border rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={zoomOut}
                  disabled={zoom <= MIN_ZOOM}
                  title="Diminuir zoom (-)"
                  className="w-7 h-7 flex items-center justify-center text-jps-muted hover:text-jps-text hover:bg-jps-elevated disabled:opacity-40"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11px] font-mono text-jps-cyan min-w-[46px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={zoomIn}
                  disabled={zoom >= MAX_ZOOM}
                  title="Aumentar zoom (+)"
                  className="w-7 h-7 flex items-center justify-center text-jps-muted hover:text-jps-text hover:bg-jps-elevated border-l border-jps-border disabled:opacity-40"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={resetZoom}
                  title="Tamanho original (0)"
                  className="w-7 h-7 flex items-center justify-center text-jps-muted hover:text-jps-text hover:bg-jps-elevated border-l border-jps-border"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1 text-jps-muted hover:text-jps-text"
              title="Fechar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className={`flex-1 bg-black/70 flex items-center justify-center p-4 overflow-hidden min-h-[300px] ${
            zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
          onMouseDown={(e) => {
            if (failed || zoom <= 1 || e.button !== 0) return;
            e.preventDefault();
            dragStartRef.current = {
              x: e.clientX,
              y: e.clientY,
              panX: pan.x,
              panY: pan.y,
            };
            setIsDragging(true);
          }}
          onDoubleClick={() => {
            if (failed) return;
            if (zoom > 1) resetZoom();
            else setZoom(2);
          }}
          onWheel={(e) => {
            if (failed) return;
            e.preventDefault();
            if (e.deltaY < 0) zoomIn();
            else zoomOut();
          }}
        >
          {!failed ? (
            <img
              src={photo.url}
              alt={photo.title}
              draggable={false}
              onError={() => setFailed(true)}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className={`max-w-full max-h-[74vh] object-contain rounded shadow-lg select-none ${
                isDragging ? '' : 'transition-transform duration-150'
              }`}
            />
          ) : (
            <div className="text-center space-y-3 text-xs text-jps-muted max-w-md">
              <p>
                Não foi possível exibir esta mídia diretamente como imagem. O link
                pode apontar para uma página externa ou exigir autenticação.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
