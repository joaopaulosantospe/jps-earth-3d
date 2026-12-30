import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Circle,
  Crosshair,
  Database,
  Download,
  FileUp,
  FolderOpen,
  Footprints,
  Info,
  Keyboard,
  MapPin,
  Maximize2,
  Minimize2,
  MousePointer,
  Palette,
  PencilLine,
  Pentagon,
  Plane,
  Play,
  Power,
  Route,
  Ruler,
  Save,
  SaveAll,
  Search,
  Settings,
  Square,
  SquareDashedMousePointer,
  Star,
  Sun,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { ActiveTool, AppSettings } from '@/types/geo';

interface TopBarProps {
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSubmitSearch: () => void;
  isSearching: boolean;
  activeTool: ActiveTool;
  onSelectTool: (tool: ActiveTool) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onOpenMarkerLibrary: () => void;
  onOpenLabelSettings: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  isTourPlaying: boolean;
  onToggleTour: () => void;
  onCaptureSnapshot: () => void;
  flightMode: boolean;
  onToggleFlightMode: () => void;
  onEnterStreetLevel: () => void;
  canUndo: boolean;
  onUndo: () => void;
  /** Projeto atual possui alterações ainda não gravadas no arquivo `.jpsproj`. */
  isProjectDirty: boolean;
  onSaveProject: () => void;
  onSaveProjectAs: () => void;
  onOpenProject: () => void;
  onExitApp: () => void;
  onImportFile: () => void;
  onExportFile: (format: 'kml' | 'kmz' | 'geojson') => void;
  onBackupDb: () => void;
  onRestoreDb: () => void;
  onOpenTab: (tab: 'projects' | 'favorites' | 'layers' | 'imports') => void;
  onToggleLeftPanel: () => void;
  onToggleRightPanel: () => void;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
}

type MenuId = 'file' | 'edit' | 'view' | 'tools' | 'help' | null;

const TOOL_BUTTONS: Array<{
  id: ActiveTool;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'navigate', label: 'Navegar', icon: MousePointer },
  { id: 'marker', label: 'Marcador', icon: MapPin },
  { id: 'label', label: 'Rótulo', icon: Type },
  { id: 'line', label: 'Linha', icon: PencilLine },
  { id: 'polygon', label: 'Polígono', icon: Pentagon },
  { id: 'measure_distance', label: 'Distância', icon: Ruler },
  { id: 'measure_area', label: 'Área', icon: SquareDashedMousePointer },
  { id: 'measure_circle', label: 'Raio', icon: Circle },
  { id: 'route', label: 'Rota', icon: Route },
  { id: 'inspect', label: 'Altitude', icon: Crosshair },
];

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchQueryChange,
  onSubmitSearch,
  isSearching,
  activeTool,
  onSelectTool,
  isFullscreen,
  onToggleFullscreen,
  onOpenSettings,
  onOpenMarkerLibrary,
  onOpenLabelSettings,
  settings,
  onUpdateSettings,
  isTourPlaying,
  onToggleTour,
  onCaptureSnapshot,
  flightMode,
  onToggleFlightMode,
  onEnterStreetLevel,
  canUndo,
  onUndo,
  isProjectDirty,
  onSaveProject,
  onSaveProjectAs,
  onOpenProject,
  onExitApp,
  onImportFile,
  onExportFile,
  onBackupDb,
  onRestoreDb,
  onOpenTab,
  onToggleLeftPanel,
  onToggleRightPanel,
  leftCollapsed,
  rightCollapsed,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const [helpDialog, setHelpDialog] = useState<'shortcuts' | 'about' | null>(null);
  const menuBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  const runAction = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const renderMenuButton = (id: Exclude<MenuId, null>, label: string) => (
    <button
      type="button"
      onClick={() => setOpenMenu((prev) => (prev === id ? null : id))}
      onMouseEnter={() => {
        if (openMenu !== null) setOpenMenu(id);
      }}
      className={`px-2.5 py-1 rounded text-xs transition-colors ${
        openMenu === id
          ? 'bg-jps-elevated text-jps-text'
          : 'text-jps-muted hover:text-jps-text hover:bg-jps-elevated/60'
      }`}
    >
      {label}
    </button>
  );

  return (
    <header className="shrink-0 bg-jps-surface border-b border-jps-border z-30 select-none">
      {/* Row 1: Native Desktop Menu Bar */}
      <div
        ref={menuBarRef}
        className="h-8 bg-jps-bg border-b border-jps-border/80 px-3 flex items-center justify-between text-xs relative"
      >
        <div className="flex items-center gap-4">
          {/* A marca vive na barra de título própria (TitleBar), sem ícone. */}
          <nav className="flex items-center gap-0.5 relative">
            {/* ARQUIVO */}
            <div className="relative">
              {renderMenuButton('file', 'Arquivo')}
              {openMenu === 'file' && (
                <div className="absolute left-0 top-full mt-1 w-72 bg-jps-panel border border-jps-border rounded-md shadow-panel py-1 z-50">
                  <MenuItem
                    icon={Save}
                    label={isProjectDirty ? 'Salvar (alterações pendentes)' : 'Salvar'}
                    shortcut="Ctrl+S"
                    onClick={() => runAction(onSaveProject)}
                  />
                  <MenuItem
                    icon={SaveAll}
                    label="Salvar como..."
                    shortcut="Ctrl+Shift+S"
                    onClick={() => runAction(onSaveProjectAs)}
                  />
                  <MenuItem
                    icon={FolderOpen}
                    label="Abrir..."
                    shortcut="Ctrl+O"
                    onClick={() => runAction(onOpenProject)}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={FileUp}
                    label="Importar KML / KMZ / GeoJSON / GPX..."
                    onClick={() => runAction(onImportFile)}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Download}
                    label="Exportar como KML"
                    onClick={() => runAction(() => onExportFile('kml'))}
                  />
                  <MenuItem
                    icon={Download}
                    label="Exportar como KMZ"
                    onClick={() => runAction(() => onExportFile('kmz'))}
                  />
                  <MenuItem
                    icon={Download}
                    label="Exportar como GeoJSON"
                    onClick={() => runAction(() => onExportFile('geojson'))}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Camera}
                    label="Salvar Captura de Tela (PNG)"
                    onClick={() => runAction(onCaptureSnapshot)}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Database}
                    label="Backup do Banco Local (SQLite)..."
                    onClick={() => runAction(onBackupDb)}
                  />
                  <MenuItem
                    icon={Upload}
                    label="Restaurar Backup SQLite..."
                    onClick={() => runAction(onRestoreDb)}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Power}
                    danger
                    label="Finalizar Sistema"
                    onClick={() => runAction(onExitApp)}
                  />
                </div>
              )}
            </div>

            {/* EDITAR */}
            <div className="relative">
              {renderMenuButton('edit', 'Editar')}
              {openMenu === 'edit' && (
                <div className="absolute left-0 top-full mt-1 w-60 bg-jps-panel border border-jps-border rounded-md shadow-panel py-1 z-50">
                  <MenuItem
                    icon={Undo2}
                    label="Desfazer última ação"
                    shortcut="Ctrl+Z"
                    disabled={!canUndo}
                    onClick={() => runAction(onUndo)}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Star}
                    label="Gerenciar Favoritos"
                    onClick={() => runAction(() => onOpenTab('favorites'))}
                  />
                  <MenuItem
                    icon={Settings}
                    label="Configurações..."
                    onClick={() => runAction(onOpenSettings)}
                  />
                </div>
              )}
            </div>

            {/* VISUALIZAR */}
            <div className="relative">
              {renderMenuButton('view', 'Visualizar')}
              {openMenu === 'view' && (
                <div className="absolute left-0 top-full mt-1 w-64 bg-jps-panel border border-jps-border rounded-md shadow-panel py-1 z-50">
                  <MenuItem
                    checked={settings.sceneMode === '3d'}
                    label="Globo 3D"
                    onClick={() => runAction(() => onUpdateSettings({ sceneMode: '3d' }))}
                  />
                  <MenuItem
                    checked={settings.sceneMode === '2d'}
                    label="Mapa Plano 2D"
                    onClick={() => runAction(() => onUpdateSettings({ sceneMode: '2d' }))}
                  />
                  <MenuItem
                    checked={settings.sceneMode === 'columbus'}
                    label="Projeção 2.5D (Columbus)"
                    onClick={() =>
                      runAction(() => onUpdateSettings({ sceneMode: 'columbus' }))
                    }
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Sun}
                    checked={settings.sunLightingEnabled}
                    label="Iluminação Solar (Dia / Noite)"
                    onClick={() =>
                      runAction(() =>
                        onUpdateSettings({
                          sunLightingEnabled: !settings.sunLightingEnabled,
                        })
                      )
                    }
                  />
                  <MenuItem
                    checked={settings.showGrid}
                    label="Grade Geográfica (Lat/Lon)"
                    onClick={() =>
                      runAction(() => onUpdateSettings({ showGrid: !settings.showGrid }))
                    }
                  />
                  <MenuItem
                    checked={settings.terrainEnabled}
                    label="Terreno 3D / Relevo"
                    onClick={() =>
                      runAction(() =>
                        onUpdateSettings({ terrainEnabled: !settings.terrainEnabled })
                      )
                    }
                  />
                  <MenuDivider />
                  <MenuItem
                    checked={!leftCollapsed}
                    label="Painel Lateral Esquerdo"
                    onClick={() => runAction(onToggleLeftPanel)}
                  />
                  <MenuItem
                    checked={!rightCollapsed}
                    label="Inspetor Geográfico Direito"
                    onClick={() => runAction(onToggleRightPanel)}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={isFullscreen ? Minimize2 : Maximize2}
                    checked={isFullscreen}
                    label="Tela Cheia"
                    shortcut="F11"
                    onClick={() => runAction(onToggleFullscreen)}
                  />
                </div>
              )}
            </div>

            {/* FERRAMENTAS */}
            <div className="relative">
              {renderMenuButton('tools', 'Ferramentas')}
              {openMenu === 'tools' && (
                <div className="absolute left-0 top-full mt-1 w-64 bg-jps-panel border border-jps-border rounded-md shadow-panel py-1 z-50">
                  <MenuItem
                    icon={MousePointer}
                    checked={activeTool === 'navigate'}
                    label="Modo Navegação"
                    shortcut="Esc"
                    onClick={() => runAction(() => onSelectTool('navigate'))}
                  />
                  <MenuItem
                    icon={MapPin}
                    checked={activeTool === 'marker'}
                    label="Adicionar Marcador"
                    onClick={() => runAction(() => onSelectTool('marker'))}
                  />
                  <MenuItem
                    icon={Type}
                    checked={activeTool === 'label'}
                    label="Adicionar Rótulo"
                    onClick={() => runAction(() => onSelectTool('label'))}
                  />
                  <MenuItem
                    icon={Palette}
                    label="Modelos e Fonte dos Marcadores..."
                    onClick={() => runAction(onOpenMarkerLibrary)}
                  />
                  <MenuItem
                    icon={Type}
                    label="Rótulos: Fonte e Cor..."
                    onClick={() => runAction(onOpenLabelSettings)}
                  />
                  <MenuItem
                    icon={Ruler}
                    checked={activeTool === 'measure_distance'}
                    label="Régua: Medir Distância"
                    onClick={() => runAction(() => onSelectTool('measure_distance'))}
                  />
                  <MenuItem
                    icon={SquareDashedMousePointer}
                    checked={activeTool === 'measure_area'}
                    label="Régua: Medir Área"
                    onClick={() => runAction(() => onSelectTool('measure_area'))}
                  />
                  <MenuItem
                    icon={Circle}
                    checked={activeTool === 'measure_circle'}
                    label="Régua: Medir Raio / Círculo"
                    onClick={() => runAction(() => onSelectTool('measure_circle'))}
                  />
                  <MenuItem
                    icon={Crosshair}
                    checked={activeTool === 'inspect'}
                    label="Consultar Coordenadas e Altitude"
                    onClick={() => runAction(() => onSelectTool('inspect'))}
                  />
                  <MenuDivider />
                  <MenuItem
                    icon={Plane}
                    checked={flightMode}
                    label="Simulador de Voo 3D"
                    onClick={() => runAction(onToggleFlightMode)}
                  />
                  <MenuItem
                    icon={Footprints}
                    label="Visão ao Nível do Solo"
                    onClick={() => runAction(onEnterStreetLevel)}
                  />
                  <MenuItem
                    icon={isTourPlaying ? Square : Play}
                    checked={isTourPlaying}
                    label={isTourPlaying ? 'Parar Tour Guiado' : 'Iniciar Tour Guiado'}
                    onClick={() => runAction(onToggleTour)}
                  />
                </div>
              )}
            </div>

            {/* AJUDA */}
            <div className="relative">
              {renderMenuButton('help', 'Ajuda')}
              {openMenu === 'help' && (
                <div className="absolute left-0 top-full mt-1 w-56 bg-jps-panel border border-jps-border rounded-md shadow-panel py-1 z-50">
                  <MenuItem
                    icon={Keyboard}
                    label="Atalhos de Teclado"
                    onClick={() => runAction(() => setHelpDialog('shortcuts'))}
                  />
                  <MenuItem
                    icon={Info}
                    label="Sobre o JPS EARTH 3D"
                    onClick={() => runAction(() => setHelpDialog('about'))}
                  />
                </div>
              )}
            </div>
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3 text-[11px] text-jps-muted">
          <span>JPSNEXO Digital Solutions</span>
        </div>
      </div>

      {/* Row 2: Clean Organized Toolbar */}
      <div className="h-11 px-3 flex items-center justify-between gap-3">
        {/* Pesquisa em formato de pílula (estilo Google Earth) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitSearch();
          }}
          className="w-80 lg:w-[26rem] flex items-center relative shrink-0"
        >
          <Search className="w-4 h-4 text-jps-muted absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Pesquisar local, CEP, lat/lon ou marcador..."
            className="w-full h-9 pl-10 pr-24 rounded-full bg-jps-panel border border-jps-border shadow-sm text-xs text-jps-text placeholder:text-jps-muted/70 focus:outline-none focus:border-jps-electric focus:ring-2 focus:ring-jps-electric/25 transition-all"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="absolute right-1.5 h-6 px-3 rounded-full bg-jps-electric hover:bg-jps-electricHover text-white text-[11px] font-medium transition-colors disabled:opacity-50"
          >
            {isSearching ? '...' : 'Pesquisar'}
          </button>
        </form>

        {/* Drawing & Measurement Group */}
        <div className="hidden xl:flex items-center gap-0.5 bg-jps-bg border border-jps-border rounded p-0.5">
          {TOOL_BUTTONS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                title={tool.label}
                onClick={() => onSelectTool(tool.id)}
                className={`h-7 px-2 rounded flex items-center gap-1.5 text-xs transition-colors ${
                  active
                    ? 'bg-jps-electric text-white'
                    : 'text-jps-muted hover:text-jps-text hover:bg-jps-elevated'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">{tool.label}</span>
              </button>
            );
          })}
        </div>

      </div>

      {/* Help Modals */}
      {helpDialog && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setHelpDialog(null)}
        >
          <div
            className="w-full max-w-md bg-jps-surface border border-jps-border rounded-lg shadow-panel overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between">
              <h3 className="text-sm font-semibold text-jps-text">
                {helpDialog === 'shortcuts'
                  ? 'Atalhos de Teclado'
                  : 'Sobre o JPS EARTH 3D'}
              </h3>
              <button
                type="button"
                onClick={() => setHelpDialog(null)}
                className="text-jps-muted hover:text-jps-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 text-xs space-y-2.5 text-jps-text">
              {helpDialog === 'shortcuts' ? (
                <div className="space-y-1.5 font-mono">
                  <ShortcutRow keys="H" desc="Retornar à posição inicial" />
                  <ShortcutRow keys="R" desc="Alinhar bússola ao Norte" />
                  <ShortcutRow keys="+ / -" desc="Aproximar / Afastar zoom" />
                  <ShortcutRow keys="Ctrl+Z" desc="Desfazer última rota ou ponto" />
                  <ShortcutRow keys="Ctrl+S" desc="Salvar projeto" />
                  <ShortcutRow keys="Ctrl+Shift+S" desc="Salvar projeto como..." />
                  <ShortcutRow keys="Ctrl+O" desc="Abrir projeto (.jpsproj)" />
                  <ShortcutRow keys="F11" desc="Alternar Tela Cheia" />
                  <ShortcutRow keys="Esc" desc="Cancelar ferramenta ou sair do voo" />
                </div>
              ) : (
                <div className="space-y-2 leading-relaxed">
                  <p className="font-semibold text-sm">JPS EARTH 3D — Versão 1.0.0</p>
                  <p className="text-jps-muted">
                    Plataforma Desktop de Exploração Geográfica e Satélite para Windows 11.
                  </p>
                  <p className="text-jps-muted">
                    Desenvolvido por{' '}
                    <strong className="text-jps-text">JPSNEXO Digital Solutions</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

function MenuDivider() {
  return <div className="my-1 border-t border-jps-border" />;
}

function MenuItem({
  label,
  shortcut,
  icon: Icon,
  checked,
  disabled,
  danger,
  onClick,
}: {
  label: string;
  shortcut?: string;
  icon?: React.ComponentType<{ className?: string }>;
  checked?: boolean;
  disabled?: boolean;
  /** Ação destrutiva/sensível (ex.: Finalizar Sistema). */
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-3 disabled:opacity-40 disabled:pointer-events-none ${
        danger
          ? 'text-jps-danger hover:bg-jps-danger hover:text-white'
          : 'text-jps-text hover:bg-jps-electric hover:text-white'
      }`}
    >
      <span className="flex items-center gap-2 truncate">
        <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
          {checked ? (
            <Check className="w-3.5 h-3.5" />
          ) : Icon ? (
            <Icon className="w-3.5 h-3.5 opacity-80" />
          ) : null}
        </span>
        <span className="truncate">{label}</span>
      </span>
      {shortcut && (
        <span className="text-[10px] font-mono opacity-65 shrink-0">{shortcut}</span>
      )}
    </button>
  );
}

function ShortcutRow({ keys, desc }: { keys: string; desc: string }) {
  return (
    <div className="flex items-center justify-between py-1 border-b border-jps-border/50 last:border-0">
      <span className="font-sans text-jps-muted">{desc}</span>
      <kbd className="px-2 py-0.5 rounded bg-jps-panel border border-jps-border text-jps-cyan text-[11px]">
        {keys}
      </kbd>
    </div>
  );
}
