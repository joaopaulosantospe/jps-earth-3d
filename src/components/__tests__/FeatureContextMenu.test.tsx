import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FeatureContextMenu, type FeatureContextMenuProps } from '@/components/FeatureContextMenu';
import type { GeoFeature } from '@/types/geo';

const baseFeature: GeoFeature = {
  id: 'f1',
  project_id: 'p1',
  layer_id: 'l1',
  name: 'Subestação',
  feature_type: 'marker',
  coordinates: [{ lat: -15.78, lon: -47.92 }],
  style: { color: '#38BDF8', width: 10, fillOpacity: 0.28 },
  created_at: '',
  updated_at: '',
};

function renderMenu(feature: GeoFeature, extra: Partial<FeatureContextMenuProps> = {}) {
  const handlers = {
    onClose: vi.fn(),
    onEditProperties: vi.fn(),
    onOpenMarkerLibrary: vi.fn(),
    onFlyTo: vi.fn(),
    onDelete: vi.fn(),
    onLoadProfile: vi.fn(),
    onStartTour: vi.fn(),
    onRestoreOriginalStyle: vi.fn(),
    onAdjustFontSize: vi.fn(),
  };
  render(
    <FeatureContextMenu
      feature={feature}
      x={120}
      y={80}
      onClose={handlers.onClose}
      onEditProperties={handlers.onEditProperties}
      onOpenMarkerLibrary={handlers.onOpenMarkerLibrary}
      onFlyTo={handlers.onFlyTo}
      onDelete={handlers.onDelete}
      onLoadProfile={handlers.onLoadProfile}
      onStartTour={handlers.onStartTour}
      onRestoreOriginalStyle={handlers.onRestoreOriginalStyle}
      onAdjustFontSize={handlers.onAdjustFontSize}
      {...extra}
    />
  );
  return handlers;
}

afterEach(() => cleanup());

describe('FeatureContextMenu — atalho do botão direito', () => {
  it('oferece as opções de um marcador (estilo, fonte, ir até, excluir)', () => {
    renderMenu(baseFeature);

    expect(screen.getByText('Subestação')).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Editar propriedades/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Modelos, cor e fonte/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Ir até/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Excluir/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Perfil de relevo/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Sobrevoar/ })).toBeNull();
  });

  it('oferece edição de texto/estilo quando a feição é um rótulo', () => {
    renderMenu({ ...baseFeature, feature_type: 'label', name: 'Nome da linha' });

    expect(screen.getByRole('menuitem', { name: /Editar texto e estilo/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Fonte e cor do rótulo/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Modelos, cor e fonte/ })).toBeNull();
  });

  it('inclui perfil de relevo e sobrevoar para rotas com geometria', () => {
    renderMenu({
      ...baseFeature,
      feature_type: 'route',
      coordinates: [
        { lat: -15.78, lon: -47.92 },
        { lat: -16.1, lon: -47.5 },
      ],
    });

    expect(screen.getByRole('menuitem', { name: /Perfil de relevo/ })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: /Sobrevoar/ })).toBeTruthy();
  });

  it('executa a ação escolhida e fecha o menu', () => {
    const handlers = renderMenu(baseFeature);

    fireEvent.click(screen.getByRole('menuitem', { name: /Modelos, cor e fonte/ }));

    expect(handlers.onOpenMarkerLibrary).toHaveBeenCalledTimes(1);
    expect(handlers.onEditProperties).not.toHaveBeenCalled();
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('fecha ao pressionar Esc', () => {
    const handlers = renderMenu(baseFeature);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('fecha ao clicar fora do menu', () => {
    const handlers = renderMenu(baseFeature);

    fireEvent.mouseDown(document.querySelector('[class*="fixed inset-0"]')!);
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  it('não fecha ao clicar dentro do menu', () => {
    const handlers = renderMenu(baseFeature);

    fireEvent.mouseDown(screen.getByRole('menu'));
    expect(handlers.onClose).not.toHaveBeenCalled();
  });
});

describe('FeatureContextMenu — seções organizadas', () => {
  it('organiza as opções nas seções Estilo, Fonte e Navegação', () => {
    renderMenu(baseFeature);

    expect(screen.getByText('Estilo')).toBeTruthy();
    expect(screen.getByText('Fonte')).toBeTruthy();
    expect(screen.getByText('Navegação')).toBeTruthy();
  });

  it('ajusta o tamanho da fonte com os botões − / + sem fechar o menu', () => {
    const handlers = renderMenu(baseFeature);

    // Marcador sem fontSize explícito: 11 × 0,9 = 10 px.
    expect(screen.getByText('10px')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Aumentar tamanho da fonte' }));
    expect(handlers.onAdjustFontSize).toHaveBeenLastCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'Diminuir tamanho da fonte' }));
    expect(handlers.onAdjustFontSize).toHaveBeenLastCalledWith(-1);

    expect(handlers.onAdjustFontSize).toHaveBeenCalledTimes(2);
    expect(handlers.onClose).not.toHaveBeenCalled();
  });

  it('oculta a seção Fonte quando não há ajuste disponível', () => {
    renderMenu(baseFeature, { onAdjustFontSize: undefined });

    expect(screen.queryByText('Fonte')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Aumentar tamanho da fonte' })).toBeNull();
  });

  it('desativa os botões de fonte no limite e com rótulo oculto', () => {
    renderMenu({
      ...baseFeature,
      style: { ...baseFeature.style, fontSize: 9, showLabel: false },
    });

    const minus = screen.getByRole('button', { name: 'Diminuir tamanho da fonte' });
    const plus = screen.getByRole('button', { name: 'Aumentar tamanho da fonte' });
    expect((minus as HTMLButtonElement).disabled).toBe(true);
    expect((plus as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('FeatureContextMenu — desfazer para o estilo original', () => {
  const changedFeature: GeoFeature = {
    ...baseFeature,
    style: {
      ...baseFeature.style,
      iconId: 'camera',
      iconScale: 2,
      fontSize: 20,
      originalStyle: { color: '#38BDF8', width: 10, fillOpacity: 0.28 },
    },
  };

  it('não oferece "Voltar ao original" quando nunca houve alteração', () => {
    renderMenu(baseFeature);

    expect(screen.queryByRole('menuitem', { name: /Voltar ao original/ })).toBeNull();
  });

  it('oferece "Voltar ao original" após alterar marcador, fonte ou rótulo', () => {
    const handlers = renderMenu(changedFeature);

    const restore = screen.getByRole('menuitem', { name: /Voltar ao original/ });
    fireEvent.click(restore);

    expect(handlers.onRestoreOriginalStyle).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });
});
