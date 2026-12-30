import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

// O globo Cesium depende de WebGL e é substituído por um stub nesta suíte.
vi.mock('@/modules/globe/CesiumGlobe', async () => {
  const React = await import('react');
  const CesiumGlobe = React.forwardRef((_props: unknown, ref: React.Ref<unknown>) => {
    React.useImperativeHandle(ref, () => ({}));
    return React.createElement('div', { 'data-testid': 'globe-mock' });
  });
  return { CesiumGlobe };
});

import App from '@/App';

/**
 * Nesta versão do Node/jsdom o `localStorage` nativo não fica disponível sem
 * flags; instalamos um Storage em memória para exercitar o fallback web do app.
 */
function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

beforeEach(() => {
  const storage = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(window, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Aguarda o projeto padrão carregar e alterna a visibilidade da camada (torna o projeto "sujo"). */
async function makeProjectDirty() {
  fireEvent.click(screen.getByTitle('Camadas'));
  const layerButton = await screen.findByTitle('Ver opacidade e itens');
  expect(layerButton.textContent).toContain('Anotações e Medições');
  fireEvent.click(screen.getByTitle('Ocultar camada'));
  await waitFor(() => expect(screen.getByTitle('Mostrar camada')).toBeTruthy());
}

function openFileMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Arquivo' }));
}

describe('App — Salvar / Finalizar Sistema com alterações não salvas', () => {
  it('fecha direto pelo menu Finalizar Sistema quando o projeto não foi alterado', async () => {
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    render(<App />);
    await screen.findByTitle('Camadas');

    openFileMenu();
    fireEvent.click(screen.getByRole('button', { name: /Finalizar Sistema/ }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(closeSpy).toHaveBeenCalledTimes(1);
  });

  it('exibe o diálogo personalizado ao finalizar com alterações e cancela sem fechar', async () => {
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    render(<App />);
    await makeProjectDirty();

    openFileMenu();
    // O menu sinaliza que há alterações pendentes.
    expect(
      screen.getByRole('button', { name: /Salvar \(alterações pendentes\)/ })
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Finalizar Sistema/ }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toContain('Alterações não salvas');
    expect(dialog.textContent).toContain(
      'O projeto "Projeto Principal" possui alterações que ainda não foram salvas. Deseja salvar as alterações antes de finalizar o JPS EARTH 3D?'
    );
    expect(dialog.textContent).toContain('ainda não salvo em um arquivo .jpsproj');
    expect(closeSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(closeSpy).not.toHaveBeenCalled();
  });

  it('"Não salvar" fecha o sistema sem gravar o arquivo do projeto', async () => {
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue('nao-usado');
    render(<App />);
    await makeProjectDirty();

    openFileMenu();
    fireEvent.click(screen.getByRole('button', { name: /Finalizar Sistema/ }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: 'Não salvar' }));
    await waitFor(() => expect(closeSpy).toHaveBeenCalledTimes(1));
    expect(promptSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('"Salvar" grava o arquivo .jpsproj e só então finaliza o sistema', async () => {
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    const promptSpy = vi.spyOn(window, 'prompt').mockReturnValue('meu-projeto');
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();

    render(<App />);
    await makeProjectDirty();

    openFileMenu();
    fireEvent.click(screen.getByRole('button', { name: /Finalizar Sistema/ }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(closeSpy).toHaveBeenCalledTimes(1));
    expect(promptSpy).toHaveBeenCalledWith(
      'Nome do arquivo do projeto:',
      'Projeto Principal.jpsproj'
    );
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const anchor = clickSpy.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.download).toBe('meu-projeto.jpsproj');
    expect(anchor.href).toBe('blob:mock');
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('mantém o diálogo aberto se o salvamento for cancelado', async () => {
    const closeSpy = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    vi.spyOn(window, 'prompt').mockReturnValue(null);
    URL.createObjectURL = vi.fn(() => 'blob:mock');
    URL.revokeObjectURL = vi.fn();

    render(<App />);
    await makeProjectDirty();

    openFileMenu();
    fireEvent.click(screen.getByRole('button', { name: /Finalizar Sistema/ }));
    await screen.findByRole('dialog');

    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Salvar' }) as HTMLButtonElement).disabled
      ).toBe(false)
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(closeSpy).not.toHaveBeenCalled();
  });
});
