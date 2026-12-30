import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UnsavedChangesModal } from '@/components/UnsavedChangesModal';

afterEach(() => cleanup());

function renderModal(
  overrides: Partial<Parameters<typeof UnsavedChangesModal>[0]> = {}
) {
  const handlers = {
    onSave: vi.fn(),
    onDiscard: vi.fn(),
    onCancel: vi.fn(),
  };
  const view = render(
    <UnsavedChangesModal
      open
      projectName="Projeto Amazônia"
      projectFilePath={null}
      reason="exit"
      {...handlers}
      {...overrides}
    />
  );
  return { ...handlers, ...view };
}

describe('UnsavedChangesModal — confirmação personalizada de alterações não salvas', () => {
  it('não renderiza nada quando fechado', () => {
    const { container } = renderModal({ open: false });
    expect(container.firstChild).toBeNull();
  });

  it('pergunta de forma personalizada se deseja salvar antes de finalizar o sistema', () => {
    renderModal({ reason: 'exit' });
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByText('Alterações não salvas')).toBeTruthy();
    expect(
      screen.getByText(
        'O projeto "Projeto Amazônia" possui alterações que ainda não foram salvas. Deseja salvar as alterações antes de finalizar o JPS EARTH 3D?'
      )
    ).toBeTruthy();
    expect(screen.getByText(/ainda não salvo em um arquivo \.jpsproj/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Não salvar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('adapta a mensagem ao abrir outro projeto e exibe o arquivo associado', () => {
    renderModal({
      reason: 'open',
      projectName: 'Mapa Urbano',
      projectFilePath: 'C:\\Projetos\\mapa-urbano.jpsproj',
    });
    expect(
      screen.getByText(
        'O projeto "Mapa Urbano" possui alterações que ainda não foram salvas. Deseja salvar as alterações antes de abrir outro projeto?'
      )
    ).toBeTruthy();
    expect(screen.getByText('C:\\Projetos\\mapa-urbano.jpsproj')).toBeTruthy();
  });

  it('usa nome padrão quando o projeto não tem nome', () => {
    renderModal({ projectName: '   ' });
    expect(screen.getByText(/O projeto "Projeto atual" possui alterações/)).toBeTruthy();
  });

  it('aciona Salvar, Não salvar e Cancelar', () => {
    const handlers = renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Não salvar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(handlers.onSave).toHaveBeenCalledTimes(1);
    expect(handlers.onDiscard).toHaveBeenCalledTimes(1);
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
  });

  it('cancela com Esc, pelo X e clicando fora, mas não ao clicar no painel', () => {
    const handlers = renderModal();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar e voltar ao projeto' }));
    expect(handlers.onCancel).toHaveBeenCalledTimes(2);

    fireEvent.mouseDown(screen.getByRole('dialog'));
    expect(handlers.onCancel).toHaveBeenCalledTimes(2);

    fireEvent.mouseDown(screen.getByRole('dialog').parentElement as HTMLElement);
    expect(handlers.onCancel).toHaveBeenCalledTimes(3);
  });

  it('durante o salvamento desabilita os botões e ignora Esc', () => {
    const handlers = renderModal({ busy: true });
    expect(screen.getByRole('button', { name: 'Salvando...' }).hasAttribute('disabled')).toBe(
      true
    );
    expect(
      screen.getByRole('button', { name: 'Não salvar' }).hasAttribute('disabled')
    ).toBe(true);
    expect(screen.getByRole('button', { name: 'Cancelar' }).hasAttribute('disabled')).toBe(
      true
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handlers.onCancel).not.toHaveBeenCalled();
    expect(handlers.onSave).not.toHaveBeenCalled();
    expect(handlers.onDiscard).not.toHaveBeenCalled();
  });
});
