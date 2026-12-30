import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { GlobeToolbar } from '@/components/GlobeToolbar';

function renderToolbar(overrides: Partial<Parameters<typeof GlobeToolbar>[0]> = {}) {
  const handlers = {
    onUndo: vi.fn(),
    onHome: vi.fn(),
    onResetNorth: vi.fn(),
    onZoomIn: vi.fn(),
    onZoomOut: vi.fn(),
    onTiltUp: vi.fn(),
    onTiltDown: vi.fn(),
    onUpdateSettings: vi.fn(),
    onToggleFullscreen: vi.fn(),
    onOpenSettings: vi.fn(),
  };
  const view = render(
    <GlobeToolbar
      canUndo
      headingDeg={42}
      sceneMode="3d"
      isFullscreen={false}
      {...handlers}
      {...overrides}
    />
  );
  return { ...handlers, ...view };
}

afterEach(() => cleanup());

describe('GlobeToolbar — barra flutuante de navegação (estilo Google Earth)', () => {
  it('exibe os botões de navegação agrupados em cards', () => {
    renderToolbar();

    expect(screen.getByLabelText('Barra de navegação do globo')).toBeTruthy();
    expect(screen.getByLabelText('Desfazer')).toBeTruthy();
    expect(screen.getByLabelText('Posição inicial')).toBeTruthy();
    expect(screen.getByLabelText('Alinhar ao norte')).toBeTruthy();
    expect(screen.getByLabelText('Aproximar')).toBeTruthy();
    expect(screen.getByLabelText('Afastar')).toBeTruthy();
    expect(screen.getByLabelText('Alternar projeção')).toBeTruthy();
    expect(screen.getByLabelText('Alternar tela cheia')).toBeTruthy();
    expect(screen.getByLabelText('Configurações')).toBeTruthy();

    // Cabeçalho do globo rotaciona a bússola.
    expect(screen.getByLabelText('Alinhar ao norte').title).toContain('42°');
  });

  it('chama os handlers de navegação', () => {
    const handlers = renderToolbar();

    fireEvent.click(screen.getByLabelText('Posição inicial'));
    expect(handlers.onHome).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Aproximar'));
    expect(handlers.onZoomIn).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Afastar'));
    expect(handlers.onZoomOut).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Inclinar para cima'));
    expect(handlers.onTiltUp).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Alternar tela cheia'));
    expect(handlers.onToggleFullscreen).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByLabelText('Configurações'));
    expect(handlers.onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('desabilita o desfazer quando não há ações e alterna a projeção 3D → 2D', () => {
    renderToolbar({ canUndo: false });
    expect(
      (screen.getByLabelText('Desfazer') as HTMLButtonElement).disabled
    ).toBe(true);
    cleanup();

    const handlers = renderToolbar({ sceneMode: '3d' });
    fireEvent.click(screen.getByLabelText('Alternar projeção'));
    expect(handlers.onUpdateSettings).toHaveBeenCalledWith({ sceneMode: '2d' });
    expect(screen.getByLabelText('Alternar projeção').textContent).toBe('3D');
  });

  it('cicla a projeção até 2.5D (Columbus)', () => {
    const handlers = renderToolbar({ sceneMode: '2d' });
    fireEvent.click(screen.getByLabelText('Alternar projeção'));
    expect(handlers.onUpdateSettings).toHaveBeenCalledWith({
      sceneMode: 'columbus',
    });
    cleanup();

    renderToolbar({ sceneMode: 'columbus' });
    expect(screen.getByLabelText('Alternar projeção').textContent).toBe('2.5D');
  });

  it('mantém o ícone de restaurar quando a janela está em tela cheia', () => {
    renderToolbar({ isFullscreen: true });
    expect(screen.getByLabelText('Alternar tela cheia')).toBeTruthy();
  });
});
