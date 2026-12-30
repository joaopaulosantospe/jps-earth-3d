import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LayerContextMenu } from '@/components/LayerContextMenu';
import { LeftSidebar } from '@/components/LeftSidebar';
import type { GeoFeature, LayerItem } from '@/types/geo';

const visibleLayer: LayerItem = {
  id: 'layer-1',
  project_id: 'project-1',
  name: 'KML_FEIRA NOVA',
  layer_type: 'imported',
  visible: true,
  opacity: 0.8,
  source_format: 'kml',
  created_at: '',
};

const emptyLayer: LayerItem = {
  id: 'layer-2',
  project_id: 'project-1',
  name: 'Camada Vetorial',
  layer_type: 'vector',
  visible: false,
  opacity: 0.5,
  created_at: '',
};

const feature: GeoFeature = {
  id: 'f-1',
  project_id: 'project-1',
  layer_id: 'layer-1',
  name: '3 - S323807 - POSTE COMUM',
  feature_type: 'marker',
  coordinates: [{ lon: -35.35194, lat: -7.958376 }],
  style: { color: '#38BDF8', width: 10, fillOpacity: 0.28 },
  created_at: '',
  updated_at: '',
};

function renderMenu(overrides: {
  layer?: LayerItem;
  featureCount?: number;
  markerCount?: number;
  canDelete?: boolean;
} = {}) {
  const handlers = {
    onClose: vi.fn(),
    onOpenFont: vi.fn(),
    onOpenMarkers: vi.fn(),
    onOpenLabels: vi.fn(),
    onDelete: vi.fn(),
  };
  const view = render(
    <LayerContextMenu
      layer={overrides.layer ?? visibleLayer}
      featureCount={overrides.featureCount ?? 3}
      markerCount={overrides.markerCount ?? 2}
      canDelete={overrides.canDelete ?? true}
      x={120}
      y={160}
      {...handlers}
    />
  );
  return { ...handlers, ...view };
}

function renderSidebar(
  activeTab: 'layers' | 'imports' = 'layers',
  layers: LayerItem[] = [visibleLayer, emptyLayer]
) {
  const handlers = {
    onTabChange: vi.fn(),
    onToggleCollapse: vi.fn(),
    onResizeWidth: vi.fn(),
    onSelectSearchResult: vi.fn(),
    onSaveResultToFavorites: vi.fn(),
    onFlyToFavorite: vi.fn(),
    onDeleteFavorite: vi.fn(),
    onSaveCurrentViewAsFavorite: vi.fn(),
    onFlyToHistory: vi.fn(),
    onClearHistory: vi.fn(),
    onSelectProject: vi.fn(),
    onCreateProject: vi.fn(),
    onDeleteProject: vi.fn(),
    onBackupDb: vi.fn(),
    onRestoreDb: vi.fn(),
    onCreateLayer: vi.fn(),
    onToggleLayer: vi.fn(),
    onDeleteLayer: vi.fn(),
    onSelectFeature: vi.fn(),
    onFlyToFeature: vi.fn(),
    onDeleteFeature: vi.fn(),
    onImportFile: vi.fn(),
    onExportFile: vi.fn(),
    onOpenLayerStyle: vi.fn(),
  };
  const view = render(
    <LeftSidebar
      activeTab={activeTab}
      collapsed={false}
      width={310}
      searchResults={[]}
      searchError={null}
      favorites={[]}
      history={[]}
      projects={[]}
      activeProjectId="project-1"
      layers={layers}
      features={[feature]}
      {...handlers}
    />
  );
  return { ...handlers, ...view };
}

afterEach(() => cleanup());

describe('LayerContextMenu', () => {
  it('exibe as ações de fonte, marcadores, rótulos e exclusão da camada', () => {
    renderMenu();

    const menu = screen.getByRole('menu', {
      name: 'Opções da camada KML_FEIRA NOVA',
    });
    expect(menu).toBeTruthy();
    expect(screen.getByText('KML · 3')).toBeTruthy();
    expect(screen.getByText('Estilo da camada')).toBeTruthy();

    const items = screen.getAllByRole('menuitem').map((el) => el.textContent);
    expect(items).toHaveLength(4);
    expect(items[0]).toContain('Alterar fonte da camada...');
    expect(items[1]).toContain('Alterar marcadores da camada...');
    expect(items[2]).toContain('Alterar rótulos da camada...');
    expect(items[3]).toContain('Excluir camada');

    // Opções antigas (visibilidade, exportação, ferramentas etc.) não aparecem mais.
    expect(screen.queryByRole('menuitem', { name: /Ocultar camada/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Exportar/ })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Importar/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Adicionar marcador' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Projeção/ })).toBeNull();
  });

  it('chama cada ação e fecha o menu em seguida', () => {
    const handlers = renderMenu();

    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar fonte da camada/ })
    );
    expect(handlers.onOpenFont).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar marcadores da camada/ })
    );
    expect(handlers.onOpenMarkers).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar rótulos da camada/ })
    );
    expect(handlers.onOpenLabels).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(3);

    fireEvent.click(screen.getByRole('menuitem', { name: /Excluir camada/ }));
    expect(handlers.onDelete).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(4);

    expect(handlers.onOpenFont).toHaveBeenCalledWith();
    expect(handlers.onOpenMarkers).toHaveBeenCalledWith();
    expect(handlers.onOpenLabels).toHaveBeenCalledWith();
  });

  it('desabilita ações sem itens compatíveis na camada', () => {
    renderMenu({ featureCount: 3, markerCount: 0 });

    expect(
      (screen.getByRole('menuitem', { name: /Alterar fonte da camada/ }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(
      (
        screen.getByRole('menuitem', {
          name: /Alterar marcadores da camada/,
        }) as HTMLButtonElement
      ).disabled
    ).toBe(true);
    expect(
      (screen.getByRole('menuitem', { name: /Alterar rótulos da camada/ }) as HTMLButtonElement)
        .disabled
    ).toBe(false);
    expect(
      (screen.getByRole('menuitem', { name: /Excluir camada/ }) as HTMLButtonElement).disabled
    ).toBe(false);
    cleanup();

    renderMenu({ featureCount: 0, markerCount: 0 });
    // Sem itens, as ações de estilo ficam desabilitadas, mas excluir continua possível.
    for (const item of screen.getAllByRole('menuitem')) {
      const button = item as HTMLButtonElement;
      if (button.textContent?.includes('Excluir camada')) {
        expect(button.disabled).toBe(false);
      } else {
        expect(button.disabled).toBe(true);
      }
    }
    cleanup();

    renderMenu({ canDelete: false });
    expect(
      (screen.getByRole('menuitem', { name: /Excluir camada/ }) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('fecha com Esc, clique fora e botão direito fora; não fecha ao clicar dentro', () => {
    const handlers = renderMenu();
    const menu = screen.getByRole('menu');
    fireEvent.mouseDown(menu);
    expect(handlers.onClose).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByTestId('layer-context-menu-overlay'));
    expect(handlers.onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(handlers.onClose).toHaveBeenCalledTimes(2);

    fireEvent.contextMenu(screen.getByTestId('layer-context-menu-overlay'));
    expect(handlers.onClose).toHaveBeenCalledTimes(3);
  });

  it('mantém o menu dentro da janela quando aberto perto das bordas', () => {
    render(
      <LayerContextMenu
        layer={visibleLayer}
        featureCount={1}
        markerCount={1}
        x={1000}
        y={700}
        onClose={vi.fn()}
        onOpenFont={vi.fn()}
        onOpenMarkers={vi.fn()}
        onOpenLabels={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    const menu = screen.getByRole('menu');
    // jsdom: janela 1024x768 e altura padrão de 240px para o menu.
    expect(parseInt(menu.style.left, 10)).toBeLessThanOrEqual(
      window.innerWidth - 272 - 8
    );
    expect(parseInt(menu.style.top, 10)).toBeLessThanOrEqual(
      window.innerHeight - 240 - 8
    );
  });
});

describe('LeftSidebar — menu de estilo com botão direito na camada', () => {
  it('não exibe o menu antes do clique direito e abre as ações ao clicar com o botão direito', () => {
    const handlers = renderSidebar();

    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'));
    expect(
      screen.getByRole('menu', { name: 'Opções da camada KML_FEIRA NOVA' })
    ).toBeTruthy();
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);

    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar fonte da camada/ })
    );
    expect(handlers.onOpenLayerStyle).toHaveBeenLastCalledWith('layer-1', 'font');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'));
    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar marcadores da camada/ })
    );
    expect(handlers.onOpenLayerStyle).toHaveBeenLastCalledWith('layer-1', 'markers');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'));
    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar rótulos da camada/ })
    );
    expect(handlers.onOpenLayerStyle).toHaveBeenLastCalledWith('layer-1', 'labels');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'));
    fireEvent.click(screen.getByRole('menuitem', { name: /Excluir camada/ }));
    expect(handlers.onDeleteLayer).toHaveBeenLastCalledWith('layer-1');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('abre o menu com os dados da camada clicada e desabilita ações sem itens', () => {
    renderSidebar();

    fireEvent.contextMenu(screen.getByText('Camada Vetorial'), {
      clientX: 150,
      clientY: 240,
    });
    expect(
      screen.getByRole('menu', { name: 'Opções da camada Camada Vetorial' })
    ).toBeTruthy();
    expect(screen.getByText(/VETOR · 0 elementos/)).toBeTruthy();
    for (const item of screen.getAllByRole('menuitem')) {
      const button = item as HTMLButtonElement;
      // Excluir continua habilitado mesmo sem itens (há outra camada no projeto).
      expect(button.disabled).toBe(!button.textContent?.includes('Excluir camada'));
    }

    fireEvent.mouseDown(screen.getByTestId('layer-context-menu-overlay'));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('desabilita Excluir camada quando é a única camada não importada do projeto', () => {
    renderSidebar('layers', [emptyLayer]);

    fireEvent.contextMenu(screen.getByText('Camada Vetorial'));
    expect(
      (screen.getByRole('menuitem', { name: /Excluir camada/ }) as HTMLButtonElement).disabled
    ).toBe(true);
  });

  it('substitui o menu nativo pelo menu da camada ao clicar com o botão direito em Arquivos', () => {
    const handlers = renderSidebar('imports');

    const notCanceled = fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'), {
      clientX: 150,
      clientY: 240,
    });
    // O evento precisa ser cancelado para o WebView não abrir o menu nativo
    // (Voltar, Atualizar, Salvar como, Imprimir, Inspecionar...).
    expect(notCanceled).toBe(false);
    expect(
      screen.getByRole('menu', { name: 'Opções da camada KML_FEIRA NOVA' })
    ).toBeTruthy();
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);

    fireEvent.click(
      screen.getByRole('menuitem', { name: /Alterar fonte da camada/ })
    );
    expect(handlers.onOpenLayerStyle).toHaveBeenLastCalledWith('layer-1', 'font');
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'));
    fireEvent.click(screen.getByRole('menuitem', { name: /Excluir camada/ }));
    expect(handlers.onDeleteLayer).toHaveBeenLastCalledWith('layer-1');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('exibe a camada no mesmo formato compacto da aba Arquivos (título, formato · itens, olho e lixeira)', () => {
    renderSidebar('layers', [visibleLayer]);

    // Sem expandir: só o cartão compacto, igual ao da aba Arquivos.
    expect(screen.getByText(/KML · 1 elemento/)).toBeTruthy();
    expect(screen.queryByText('Opacidade')).toBeNull();

    // Clicar no nome expande para mostrar opacidade e itens da camada.
    fireEvent.click(screen.getByRole('button', { name: /KML_FEIRA NOVA/ }));
    expect(screen.getByText('Opacidade')).toBeTruthy();
    expect(screen.getByText('3 - S323807 - POSTE COMUM')).toBeTruthy();
  });

  it('exibe a lixeira na camada importada mesmo quando é a única camada do projeto', () => {
    const handlers = renderSidebar('layers', [visibleLayer]);

    fireEvent.click(screen.getByTitle('Excluir camada'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(handlers.onDeleteLayer).toHaveBeenLastCalledWith('layer-1');
  });

  it('permite excluir a única camada importada do projeto pela aba Arquivos', () => {
    const handlers = renderSidebar('imports', [visibleLayer]);

    fireEvent.contextMenu(screen.getByText('KML_FEIRA NOVA'));
    const deleteItem = screen.getByRole('menuitem', {
      name: /Excluir camada/,
    }) as HTMLButtonElement;
    expect(deleteItem.disabled).toBe(false);

    fireEvent.click(deleteItem);
    expect(handlers.onDeleteLayer).toHaveBeenLastCalledWith('layer-1');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
