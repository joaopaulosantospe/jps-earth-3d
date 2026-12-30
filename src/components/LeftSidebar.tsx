import React, { useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Download,
  Eye,
  EyeOff,
  FileUp,
  FolderKanban,
  Layers,
  MapPin,
  Plus,
  Star,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  FavoriteItem,
  GeoFeature,
  GeocodingResult,
  LayerItem,
  LeftTab,
  ProjectItem,
  SearchHistoryItem,
} from '@/types/geo';
import { formatArea, formatDistance } from '@/utils/geodesy';
import { buildMarkerIconDataUrl } from '@/utils/markerIcons';
import { labelStyleFromFeature } from '@/utils/labelStyle';
import { isMarkerFeature } from '@/utils/layerStyle';
import { LayerContextMenu } from '@/components/LayerContextMenu';

interface LeftSidebarProps {
  activeTab: LeftTab;
  onTabChange: (tab: LeftTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  width: number;
  onResizeWidth: (w: number) => void;
  searchResults: GeocodingResult[];
  searchError: string | null;
  onSelectSearchResult: (res: GeocodingResult) => void;
  onSaveResultToFavorites: (res: GeocodingResult) => void;
  favorites: FavoriteItem[];
  onFlyToFavorite: (fav: FavoriteItem) => void;
  onDeleteFavorite: (id: string) => void;
  onSaveCurrentViewAsFavorite: (name: string) => void;
  history: SearchHistoryItem[];
  onFlyToHistory: (item: SearchHistoryItem) => void;
  onClearHistory: () => void;
  projects: ProjectItem[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string, desc?: string) => void;
  onDeleteProject: (id: string) => void;
  onBackupDb: () => void;
  onRestoreDb: () => void;
  layers: LayerItem[];
  features: GeoFeature[];
  onCreateLayer: (name: string) => void;
  onToggleLayer: (id: string, visible: boolean, opacity: number) => void;
  onDeleteLayer: (id: string) => void;
  onSelectFeature: (id: string) => void;
  onFlyToFeature: (f: GeoFeature) => void;
  onDeleteFeature: (id: string) => void;
  onImportFile: () => void;
  onExportFile: (format: 'kml' | 'kmz' | 'geojson') => void;
  /** Abre o editor de estilo (fonte, marcadores ou rótulos) de uma camada. */
  onOpenLayerStyle: (layerId: string, kind: 'font' | 'markers' | 'labels') => void;
}

const TABS: Array<{
  id: LeftTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'favorites', label: 'Favoritos', icon: Star },
  { id: 'history', label: 'Histórico', icon: Clock },
  { id: 'projects', label: 'Projetos', icon: FolderKanban },
  { id: 'layers', label: 'Camadas', icon: Layers },
  { id: 'imports', label: 'Arquivos', icon: FileUp },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeTab,
  onTabChange,
  collapsed,
  onToggleCollapse,
  width,
  onResizeWidth,
  searchResults,
  searchError,
  onSelectSearchResult,
  onSaveResultToFavorites,
  favorites,
  onFlyToFavorite,
  onDeleteFavorite,
  onSaveCurrentViewAsFavorite,
  history,
  onFlyToHistory,
  onClearHistory,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onBackupDb,
  onRestoreDb,
  layers,
  features,
  onCreateLayer,
  onToggleLayer,
  onDeleteLayer,
  onSelectFeature,
  onFlyToFeature,
  onDeleteFeature,
  onImportFile,
  onExportFile,
  onOpenLayerStyle,
}) => {
  const [newFavName, setNewFavName] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newLayerName, setNewLayerName] = useState('');
  const [expandedLayers, setExpandedLayers] = useState<Record<string, boolean>>({});
  const [confirmDeleteLayerId, setConfirmDeleteLayerId] = useState<string | null>(null);
  const [layerMenu, setLayerMenu] = useState<{
    layerId: string;
    x: number;
    y: number;
  } | null>(null);

  const toggleLayerExpanded = (layerId: string) => {
    setExpandedLayers((prev) => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  /**
   * Abre o menu de estilo da camada no ponto do clique e impede o menu de
   * contexto nativo do WebView (Voltar, Atualizar, Imprimir, Inspecionar...).
   */
  const openLayerMenu = (e: React.MouseEvent, layerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setConfirmDeleteLayerId(null);
    setLayerMenu({
      layerId,
      x: e.clientX,
      y: e.clientY,
    });
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(480, Math.max(250, startW + (ev.clientX - startX)));
      onResizeWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  return (
    <aside className="relative flex h-full shrink-0 z-20">
      {/* Painel recolhido: faixa estreita com os ícones do menu */}
      {collapsed ? (
        <nav
          aria-label="Menu do painel (recolhido)"
          className="w-9 bg-jps-surface border-r border-jps-border flex flex-col items-center py-2 gap-1 shrink-0"
        >
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Expandir painel"
            aria-label="Expandir painel"
            className="w-7 h-8 rounded-md text-jps-muted hover:text-jps-text hover:bg-jps-elevated flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <div className="w-5 h-px bg-jps-border my-1" />

          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onToggleCollapse();
                  onTabChange(tab.id);
                }}
                title={tab.label}
                aria-label={tab.label}
                className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-jps-electric text-white shadow-glow'
                    : 'text-jps-muted hover:text-jps-text hover:bg-jps-elevated'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </nav>
      ) : (
        <div
          style={{ width }}
          className="jps-panel-glass border-r border-jps-border flex flex-col h-full overflow-hidden relative"
        >
          <div className="h-10 px-3 border-b border-jps-border flex items-center justify-between shrink-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-jps-cyan">
              Painel
            </span>
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Recolher painel"
              aria-label="Recolher painel"
              className="w-7 h-7 rounded-md text-jps-muted hover:text-jps-text hover:bg-jps-elevated flex items-center justify-center"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          {/* Menu lateral: lista simples de itens com ícone e item ativo */}
          <nav
            aria-label="Menu do painel"
            className="px-2 pt-2 pb-1.5 space-y-0.5 border-b border-jps-border shrink-0"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badge =
                tab.id === 'favorites'
                  ? favorites.length
                  : tab.id === 'history'
                  ? history.length
                  : tab.id === 'projects'
                  ? projects.length
                  : tab.id === 'layers'
                  ? layers.length
                  : 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  title={tab.label}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                    active
                      ? 'bg-jps-electric/10 text-jps-electric font-semibold'
                      : 'text-jps-text hover:bg-jps-elevated'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-jps-electric' : 'text-jps-muted'
                    }`}
                  />
                  <span className="flex-1 text-left truncate">{tab.label}</span>
                  {badge > 0 && (
                    <span
                      className={`text-[10px] leading-none px-1.5 py-0.5 rounded-full ${
                        active
                          ? 'bg-jps-electric/20 text-jps-electric'
                          : 'bg-jps-elevated text-jps-muted'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* mr-1: afasta a barra de rolagem da alavanca de redimensionamento
              (w-1 à direita), que caso contrário cobriria a barra e impediria
              arrastar o cursor. */}
          <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs mr-1">
            {/* PESQUISAR */}
            {activeTab === 'search' && (
              <div className="space-y-2">
                {searchError && (
                  <div className="p-2.5 rounded-lg bg-jps-danger/15 border border-jps-danger/40 text-jps-text text-xs">
                    {searchError}
                  </div>
                )}
                {searchResults.length === 0 && !searchError && (
                  <p className="text-jps-muted leading-relaxed">
                    Use a barra superior para pesquisar países, estados, municípios,
                    bairros, ruas, CEPs (ex: 01310-100) ou coordenadas (ex: -23.5505,
                    -46.6333).
                  </p>
                )}
                {searchResults.map((res) => (
                  <div
                    key={res.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectSearchResult(res)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSearchResult(res);
                      }
                    }}
                    className="p-2.5 rounded-lg bg-jps-bg/70 border border-jps-border hover:border-jps-electric hover:bg-jps-elevated/60 space-y-1.5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-left font-medium text-jps-text">
                        {res.shortName}
                      </span>
                      <button
                        type="button"
                        title="Salvar nos favoritos"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSaveResultToFavorites(res);
                        }}
                        className="text-jps-muted hover:text-jps-warning shrink-0 p-0.5"
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-jps-muted line-clamp-2">
                      {res.displayName}
                    </p>
                    <div className="flex items-center justify-between text-[10px] font-mono text-jps-sky">
                      <span>
                        {res.lat.toFixed(5)}, {res.lon.toFixed(5)}
                      </span>
                      <span className="uppercase px-1.5 py-0.5 rounded bg-jps-elevated">
                        {res.source}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* FAVORITOS */}
            {activeTab === 'favorites' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newFavName.trim()) return;
                    onSaveCurrentViewAsFavorite(newFavName.trim());
                    setNewFavName('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={newFavName}
                    onChange={(e) => setNewFavName(e.target.value)}
                    placeholder="Nome da vista atual..."
                    className="flex-1 h-8 px-2.5 rounded-md bg-jps-bg border border-jps-border text-xs focus:outline-none focus:border-jps-electric"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-md bg-jps-electric hover:bg-jps-electricHover text-white flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Salvar</span>
                  </button>
                </form>

                {favorites.length === 0 ? (
                  <p className="text-jps-muted">Nenhum local favorito salvo.</p>
                ) : (
                  <div className="space-y-1.5">
                    {favorites.map((fav) => (
                      <div
                        key={fav.id}
                        className="p-2 rounded-lg bg-jps-bg/70 border border-jps-border flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => onFlyToFavorite(fav)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="font-medium text-jps-text truncate hover:text-jps-electric">
                            {fav.name}
                          </div>
                          <div className="text-[10px] font-mono text-jps-muted">
                            {fav.lat.toFixed(4)}, {fav.lon.toFixed(4)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFavorite(fav.id)}
                          title="Excluir favorito"
                          className="text-jps-muted hover:text-jps-danger p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* HISTÓRICO */}
            {activeTab === 'history' && (
              <div className="space-y-2">
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="w-full py-1.5 rounded-md border border-jps-border hover:border-jps-danger text-jps-muted hover:text-jps-danger text-[11px] transition-colors"
                  >
                    Limpar histórico
                  </button>
                )}
                {history.length === 0 ? (
                  <p className="text-jps-muted">Nenhuma pesquisa registrada.</p>
                ) : (
                  history.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => onFlyToHistory(h)}
                      className="w-full text-left p-2 rounded-lg bg-jps-bg/70 border border-jps-border hover:border-jps-electric/60 transition-colors"
                    >
                      <div className="font-medium text-jps-text truncate">{h.query}</div>
                      <div className="text-[10px] text-jps-muted truncate">
                        {h.display_name}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* PROJETOS */}
            {activeTab === 'projects' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newProjName.trim()) return;
                    onCreateProject(newProjName.trim());
                    setNewProjName('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    placeholder="Novo projeto..."
                    className="flex-1 h-8 px-2.5 rounded-md bg-jps-bg border border-jps-border text-xs focus:outline-none focus:border-jps-electric"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-md bg-jps-electric text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>

                <div className="space-y-1.5">
                  {projects.map((p) => {
                    const active = p.id === activeProjectId;
                    return (
                      <div
                        key={p.id}
                        className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${
                          active
                            ? 'bg-jps-electric/15 border-jps-electric'
                            : 'bg-jps-bg/70 border-jps-border'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectProject(p.id)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="font-medium text-jps-text truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-jps-muted truncate">
                            {p.description || 'Projeto SQLite local'}
                          </div>
                        </button>
                        {projects.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteProject(p.id)}
                            className="text-jps-muted hover:text-jps-danger p-1"
                            title="Excluir projeto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-jps-border space-y-2">
                  <h4 className="text-[11px] font-semibold text-jps-muted uppercase tracking-wider flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-jps-cyan" />
                    Backup & Recuperação SQLite
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onBackupDb}
                      className="py-1.5 px-2 rounded-md bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-text flex items-center justify-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Backup</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRestoreDb}
                      className="py-1.5 px-2 rounded-md bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-text flex items-center justify-center gap-1"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* CAMADAS */}
            {activeTab === 'layers' && (
              <div className="space-y-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newLayerName.trim()) return;
                    onCreateLayer(newLayerName.trim());
                    setNewLayerName('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={newLayerName}
                    onChange={(e) => setNewLayerName(e.target.value)}
                    placeholder="Nova camada..."
                    className="flex-1 h-8 px-2.5 rounded-md bg-jps-bg border border-jps-border text-xs focus:outline-none focus:border-jps-electric"
                  />
                  <button
                    type="submit"
                    className="h-8 px-2.5 rounded-md bg-jps-electric text-white"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>

                <div className="space-y-2">
                  {layers.filter((l) => l.layer_type === 'imported').length > 1 && (
                    <div className="flex items-center justify-between px-1 text-[11px]">
                      <span className="text-jps-muted">
                        {layers.filter((l) => l.layer_type === 'imported').length} camadas importadas
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          layers
                            .filter((l) => l.layer_type === 'imported')
                            .forEach((l) => onDeleteLayer(l.id));
                        }}
                        className="text-jps-danger hover:underline flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Excluir importadas</span>
                      </button>
                    </div>
                  )}

                  {layers.map((layer) => {
                    const layerFeatures = features.filter(
                      (f) => f.layer_id === layer.id
                    );
                    // Recolhida por padrão para manter o cartão no mesmo formato
                    // compacto da aba Arquivos; clique no nome para expandir.
                    const isExpanded = expandedLayers[layer.id] ?? false;
                    const isConfirming = confirmDeleteLayerId === layer.id;
                    // Camadas importadas podem ser excluídas mesmo sendo a única
                    // do projeto (mesma regra do menu de contexto e da aba Arquivos).
                    const canDeleteLayer =
                      layer.layer_type === 'imported' || layers.length > 1;
                    const count = layerFeatures.length;
                    const formatLabel = layer.source_format
                      ? layer.source_format.toUpperCase()
                      : layer.layer_type === 'imported'
                      ? 'GEO'
                      : 'VETOR';
                    return (
                      <div
                        key={layer.id}
                        onContextMenu={(e) => openLayerMenu(e, layer.id)}
                        className="rounded-lg bg-jps-bg/70 border border-jps-border overflow-hidden"
                      >
                        {/* Cartão no mesmo formato da aba Arquivos */}
                        <div className="p-2 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleLayerExpanded(layer.id)}
                            title={isExpanded ? 'Recolher itens' : 'Ver opacidade e itens'}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div
                              className="font-medium text-jps-text truncate"
                              title={layer.name}
                            >
                              {layer.name}
                            </div>
                            <div className="text-[10px] uppercase text-jps-cyan font-mono">
                              {formatLabel} · {count}{' '}
                              {count === 1 ? 'elemento' : 'elementos'}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onToggleLayer(layer.id, !layer.visible, layer.opacity)
                              }
                              title={layer.visible ? 'Ocultar camada' : 'Mostrar camada'}
                              className="p-1 text-jps-electric hover:bg-jps-elevated rounded"
                            >
                              {layer.visible ? (
                                <Eye className="w-4 h-4" />
                              ) : (
                                <EyeOff className="w-4 h-4 text-jps-muted" />
                              )}
                            </button>
                            {canDeleteLayer &&
                              (isConfirming ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteLayer(layer.id);
                                      setConfirmDeleteLayerId(null);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-jps-danger text-white text-[10px] font-medium"
                                  >
                                    Excluir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteLayerId(null)}
                                    className="px-1.5 py-0.5 rounded bg-jps-elevated text-jps-muted text-[10px]"
                                  >
                                    Não
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteLayerId(layer.id)}
                                  title="Excluir camada"
                                  className="p-1 text-jps-muted hover:text-jps-danger hover:bg-jps-elevated rounded"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ))}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="px-2 pb-2 space-y-2">
                            <div className="flex items-center gap-2 text-[10px] text-jps-muted border-t border-jps-border pt-2">
                              <span>Opacidade</span>
                              <input
                                type="range"
                                min="0.1"
                                max="1"
                                step="0.1"
                                value={layer.opacity}
                                onChange={(e) =>
                                  onToggleLayer(
                                    layer.id,
                                    layer.visible,
                                    Number(e.target.value)
                                  )
                                }
                                className="flex-1 accent-jps-electric"
                              />
                            </div>

                            {layerFeatures.length > 0 && (() => {
                          // Agrupa feições pela pasta original do KML (Folder)
                          const groups = new Map<string, GeoFeature[]>();
                          for (const f of layerFeatures) {
                            const key = f.folder?.trim() || '';
                            const list = groups.get(key);
                            if (list) list.push(f);
                            else groups.set(key, [f]);
                          }
                          return (
                            <div className="pl-2 border-l border-jps-border space-y-1">
                              {Array.from(groups.entries()).map(([folderName, items]) => (
                                <div key={folderName || '__root'} className="space-y-1">
                                  {folderName && (
                                    <div
                                      className="text-[10px] font-semibold uppercase tracking-wider text-jps-cyan/90 pt-1 pb-0.5 truncate"
                                      title={folderName}
                                    >
                                      {folderName}{' '}
                                      <span className="text-jps-muted font-normal">
                                        ({items.length})
                                      </span>
                                    </div>
                                  )}
                                  {items.map((f) => (
                                    <div
                                      key={f.id}
                                      className="flex items-center justify-between gap-1 py-0.5"
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onSelectFeature(f.id);
                                          onFlyToFeature(f);
                                        }}
                                        className="flex items-center gap-1.5 text-left truncate flex-1 text-[11px] hover:text-jps-electric"
                                      >
                                        {f.feature_type === 'label' ? (
                                          <Type
                                            className="w-3 h-3 shrink-0"
                                            style={{
                                              color: labelStyleFromFeature(f).color,
                                            }}
                                          />
                                        ) : (f.feature_type === 'marker' ||
                                            f.feature_type === 'point') &&
                                          f.style.iconId &&
                                          !f.style.iconUrl ? (
                                          <img
                                            src={buildMarkerIconDataUrl(
                                              f.style.iconId,
                                              f.style.color
                                            )}
                                            alt=""
                                            className="w-3.5 h-3.5 object-contain shrink-0"
                                            draggable={false}
                                          />
                                        ) : f.style.iconUrl || f.style.iconRef ? (
                                          <span
                                            className="w-2.5 h-2.5 rounded-full border border-jps-cyan/70 shrink-0"
                                            style={{ backgroundColor: f.style.color }}
                                          />
                                        ) : (
                                          <MapPin className="w-3 h-3 text-jps-cyan shrink-0" />
                                        )}
                                        <span className="truncate">{f.name}</span>
                                      </button>
                                      <span className="text-[10px] font-mono text-jps-muted shrink-0">
                                        {f.metrics?.areaSqMeters
                                          ? formatArea(f.metrics.areaSqMeters)
                                          : f.metrics?.distanceMeters
                                          ? formatDistance(f.metrics.distanceMeters)
                                          : f.feature_type === 'label'
                                          ? 'Rótulo'
                                          : f.feature_type}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => onDeleteFeature(f.id)}
                                        className="text-jps-muted hover:text-jps-danger p-0.5"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              ))}
                            </div>
                          );
                            })()}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

              </div>
            )}

            {/* ARQUIVOS IMPORTADOS */}
            {activeTab === 'imports' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={onImportFile}
                  className="w-full py-2.5 px-3 rounded-lg bg-jps-electric hover:bg-jps-electricHover text-white font-medium flex items-center justify-center gap-2 shadow-glow transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  <span>Importar KML / KMZ / GeoJSON / GPX</span>
                </button>

                <div className="pt-2 border-t border-jps-border space-y-2">
                  <h4 className="text-[11px] font-semibold text-jps-muted uppercase tracking-wider">
                    Exportar Projeto Atual
                  </h4>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['kml', 'kmz', 'geojson'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onExportFile(fmt)}
                        className="py-1.5 rounded-md bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-text uppercase font-mono text-[11px]"
                      >
                        .{fmt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-jps-border space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[11px] font-semibold text-jps-muted uppercase tracking-wider">
                      Camadas Importadas
                    </h4>
                    {layers.filter((l) => l.layer_type === 'imported').length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          layers
                            .filter((l) => l.layer_type === 'imported')
                            .forEach((l) => onDeleteLayer(l.id));
                        }}
                        className="text-[11px] text-jps-danger hover:underline flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Limpar todas</span>
                      </button>
                    )}
                  </div>
                  {layers.filter((l) => l.layer_type === 'imported').length === 0 ? (
                    <p className="text-jps-muted">
                      Nenhum arquivo geográfico importado neste projeto.
                    </p>
                  ) : (
                    layers
                      .filter((l) => l.layer_type === 'imported')
                      .map((l) => {
                        const count = features.filter((f) => f.layer_id === l.id).length;
                        return (
                          <div
                            key={l.id}
                            onContextMenu={(e) => openLayerMenu(e, l.id)}
                            className="p-2 rounded-lg bg-jps-bg/70 border border-jps-border flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-jps-text truncate" title={l.name}>
                                {l.name}
                              </div>
                              <div className="text-[10px] uppercase text-jps-cyan font-mono">
                                {l.source_format || 'GEO'} · {count} {count === 1 ? 'elemento' : 'elementos'}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleLayer(l.id, !l.visible, l.opacity)
                                }
                                title={l.visible ? 'Ocultar camada' : 'Mostrar camada'}
                                className="p-1 text-jps-electric hover:bg-jps-elevated rounded"
                              >
                                {l.visible ? (
                                  <Eye className="w-4 h-4" />
                                ) : (
                                  <EyeOff className="w-4 h-4 text-jps-muted" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteLayer(l.id)}
                                title="Excluir camada"
                                className="p-1 text-jps-muted hover:text-jps-danger hover:bg-jps-elevated rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Menu de contexto das camadas (abas Camadas e Arquivos) */}
          {layerMenu &&
            (() => {
              const menuLayer = layers.find((l) => l.id === layerMenu.layerId);
              if (!menuLayer) return null;
              return (
                <LayerContextMenu
                  layer={menuLayer}
                  featureCount={
                    features.filter((f) => f.layer_id === menuLayer.id).length
                  }
                  markerCount={
                    features.filter(
                      (f) => f.layer_id === menuLayer.id && isMarkerFeature(f)
                    ).length
                  }
                  x={layerMenu.x}
                  y={layerMenu.y}
                  onClose={() => setLayerMenu(null)}
                  onOpenFont={() => onOpenLayerStyle(menuLayer.id, 'font')}
                  onOpenMarkers={() => onOpenLayerStyle(menuLayer.id, 'markers')}
                  onOpenLabels={() => onOpenLayerStyle(menuLayer.id, 'labels')}
                  onDelete={() => onDeleteLayer(menuLayer.id)}
                  canDelete={
                    menuLayer.layer_type === 'imported' || layers.length > 1
                  }
                />
              );
            })()}

          {/* Resize Handle */}
          <div
            onMouseDown={startResize}
            className="w-1 h-full absolute right-0 top-0 cursor-col-resize hover:bg-jps-electric/60 transition-colors"
          />
        </div>
      )}
    </aside>
  );
};
