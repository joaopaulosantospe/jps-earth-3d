import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LeftSidebar } from '@/components/LeftSidebar';
import type { FavoriteItem, GeoFeature, LayerItem, LeftTab } from '@/types/geo';

const layer: LayerItem = {
  id: 'layer-1',
  project_id: 'project-1',
  name: 'Camada Teste',
  layer_type: 'vector',
  visible: true,
  opacity: 1,
  created_at: '',
};

const feature: GeoFeature = {
  id: 'f-1',
  project_id: 'project-1',
  layer_id: 'layer-1',
  name: 'Marcador Teste',
  feature_type: 'marker',
  coordinates: [{ lon: -35.0, lat: -8.0 }],
  style: { color: '#2563EB', width: 10, fillOpacity: 0.5 },
  created_at: '',
  updated_at: '',
};

const favorite: FavoriteItem = {
  id: 'fav-1',
  name: 'Local Favorito',
  lat: -8.0,
  lon: -35.0,
  altitude: 0,
  heading: 0,
  pitch: 0,
  created_at: '',
};

function baseProps() {
  return {
    collapsed: false,
    width: 310,
    searchResults: [],
    searchError: null,
    favorites: [] as FavoriteItem[],
    history: [],
    projects: [],
    activeProjectId: 'project-1',
    layers: [layer],
    features: [feature],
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
}

function renderMenu(activeTab: LeftTab = 'favorites', favorites: FavoriteItem[] = []) {
  const props = baseProps();
  const view = render(
    <LeftSidebar {...props} activeTab={activeTab} favorites={favorites} />
  );
  return { ...props, ...view };
}

const MENU_LABELS = [
  'Favoritos',
  'Histórico',
  'Projetos',
  'Camadas',
  'Arquivos',
];

afterEach(() => cleanup());

describe('LeftSidebar — menu lateral', () => {
  it('exibe os cinco itens do menu na ordem correta (sem Pesquisar/Explorar)', () => {
    renderMenu();

    const menu = screen.getByLabelText('Menu do painel');
    const items = Array.from(menu.querySelectorAll('button')).map(
      (btn) => btn.textContent?.replace(/\d+$/, '').trim()
    );
    expect(items).toEqual(MENU_LABELS);
  });

  it('destaca o item ativo com aria-current', () => {
    renderMenu('layers');

    const menu = screen.getByLabelText('Menu do painel');
    const active = menu.querySelector('[aria-current="page"]');
    expect(active?.textContent).toContain('Camadas');
    expect(menu.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it('navega para a seção ao clicar em um item do menu', () => {
    const handlers = renderMenu();

    fireEvent.click(screen.getByRole('button', { name: /Favoritos/ }));
    expect(handlers.onTabChange).toHaveBeenCalledWith('favorites');

    fireEvent.click(screen.getByRole('button', { name: /Camadas/ }));
    expect(handlers.onTabChange).toHaveBeenCalledWith('layers');
  });

  it('exibe apenas o conteúdo da seção ativa', () => {
    renderMenu('layers');
    expect(screen.getByText('Camada Teste')).toBeTruthy();
    expect(screen.queryByText('Nenhum local favorito salvo.')).toBeNull();
    cleanup();

    renderMenu('favorites');
    expect(screen.getByText('Nenhum local favorito salvo.')).toBeTruthy();
    expect(screen.queryByText('Camada Teste')).toBeNull();
  });

  it('mostra contadores (badge) ao lado dos itens com itens', () => {
    renderMenu('history', [favorite]);

    const favoritesItem = screen
      .getByLabelText('Menu do painel')
      .querySelector('[title="Favoritos"]') as HTMLElement;
    expect(favoritesItem.textContent).toContain('1');
  });

  it('recolhe e expande o painel pelos botões do cabeçalho', () => {
    const handlers = renderMenu();

    fireEvent.click(screen.getByLabelText('Recolher painel'));
    expect(handlers.onToggleCollapse).toHaveBeenCalledTimes(1);

    cleanup();
    const props = baseProps();
    render(<LeftSidebar {...props} activeTab="favorites" collapsed />);
    expect(screen.queryByLabelText('Menu do painel')).toBeNull();
    expect(screen.getByLabelText('Expandir painel')).toBeTruthy();
  });

  it('mostra os ícones do menu na faixa recolhida e navega ao clicar', () => {
    const props = baseProps();
    render(<LeftSidebar {...props} activeTab="layers" collapsed />);

    // Os cinco ícones ficam visíveis mesmo com o painel fechado.
    for (const label of MENU_LABELS) {
      expect(screen.getByLabelText(label), `ícone ${label}`).toBeTruthy();
    }

    // O item ativo (Camadas) aparece destacado.
    expect(
      screen.getByLabelText('Camadas').className
    ).toContain('bg-jps-electric');

    // Clicar num ícone expande o painel e abre a seção correspondente.
    fireEvent.click(screen.getByLabelText('Favoritos'));
    expect(props.onToggleCollapse).toHaveBeenCalledTimes(1);
    expect(props.onTabChange).toHaveBeenCalledWith('favorites');
  });
});
