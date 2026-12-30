import React, { useEffect } from 'react';
import { Save, TriangleAlert, X } from 'lucide-react';

export type UnsavedChangesReason = 'exit' | 'open';

export interface UnsavedChangesModalProps {
  open: boolean;
  /** Nome do projeto atual, usado na mensagem personalizada. */
  projectName: string;
  /** Caminho do arquivo `.jpsproj` já associado ao projeto (se houver). */
  projectFilePath: string | null;
  /** 'exit' = fechando o sistema; 'open' = abrindo outro projeto. */
  reason: UnsavedChangesReason;
  /** Desabilita os botões enquanto o salvamento está em andamento. */
  busy?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

/**
 * Diálogo próprio do JPS EARTH 3D (substitui o `confirm` nativo) exibido
 * quando o projeto atual tem alterações não salvas e o usuário tenta fechar o
 * sistema ou abrir outro projeto.
 */
export const UnsavedChangesModal: React.FC<UnsavedChangesModalProps> = ({
  open,
  projectName,
  projectFilePath,
  reason,
  busy = false,
  onSave,
  onDiscard,
  onCancel,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, busy, onCancel]);

  if (!open) return null;

  const name = projectName.trim() || 'Projeto atual';
  const message =
    reason === 'exit'
      ? `O projeto "${name}" possui alterações que ainda não foram salvas. Deseja salvar as alterações antes de finalizar o JPS EARTH 3D?`
      : `O projeto "${name}" possui alterações que ainda não foram salvas. Deseja salvar as alterações antes de abrir outro projeto?`;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        aria-describedby="unsaved-changes-message"
        className="w-full max-w-lg bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between gap-3">
          <h2
            id="unsaved-changes-title"
            className="text-sm font-semibold text-jps-text flex items-center gap-2"
          >
            <TriangleAlert className="w-4 h-4 text-jps-warning shrink-0" />
            Alterações não salvas
          </h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancelar e voltar ao projeto"
            className="text-jps-muted hover:text-jps-text p-1 shrink-0 disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <p id="unsaved-changes-message" className="text-jps-text leading-relaxed text-[13px]">
            {message}
          </p>

          <div className="rounded-lg border border-jps-border bg-jps-bg/70 px-3 py-2 space-y-1">
            <div className="text-[11px] text-jps-muted flex items-start gap-2">
              <img
                src="/jpsproj-file.png"
                alt=""
                aria-hidden="true"
                className="w-4 h-4 shrink-0 mt-px"
              />
              <span className="min-w-0">
                <span className="font-semibold text-jps-text">Arquivo do projeto: </span>
                {projectFilePath ? (
                  <span className="font-mono break-all">{projectFilePath}</span>
                ) : (
                  <span>ainda não salvo em um arquivo .jpsproj</span>
                )}
              </span>
            </div>
            <p className="text-[11px] text-jps-muted leading-relaxed">
              Ao escolher <strong className="text-jps-text">Não salvar</strong>, as alterações
              feitas desde o último salvamento não serão gravadas no arquivo do projeto.
            </p>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-jps-border flex items-center justify-end gap-2 flex-wrap">
          <button
            type="button"
            onClick={onSave}
            disabled={busy}
            autoFocus
            className="px-3.5 py-1.5 rounded-lg bg-jps-electric hover:bg-jps-electricHover text-white text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{busy ? 'Salvando...' : 'Salvar'}</span>
          </button>
          <button
            type="button"
            onClick={onDiscard}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-lg bg-jps-danger/10 hover:bg-jps-danger text-jps-danger hover:text-white border border-jps-danger/60 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <X className="w-3.5 h-3.5" />
            <span>Não salvar</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="px-3.5 py-1.5 rounded-lg bg-jps-elevated hover:bg-jps-border border border-jps-border text-jps-text text-xs font-medium transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};
