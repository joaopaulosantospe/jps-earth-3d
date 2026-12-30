import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TopBar } from '@/components/TopBar';
import { DEFAULT_SETTINGS } from '@/database/sqliteClient';

afterEach(() => cleanup());

function renderTopBar(overrides: Partial<Parameters<typeof TopBar>[0]> = {}) {
  const handlers = {
    onSearchQueryChange: vi.fn(),
    onSubmitSearch: vi.fn(),
    onSelectTool: vi.fn(),
    onToggleFullscreen: vi.fn(),
    onOpenSettings: vi.fn(),
    onOpenMarkerLibrary: vi.fn(),
    onOpenLabelSettings: vi.fn(),
    onUpdateSettings: vi.fn(),
    onToggleTour: vi.fn(),
    onCaptureSnapshot: vi.fn(),
    onToggleFlightMode: vi.fn(),
    onEnterStreetLevel: vi.fn(),
    onUndo: vi.fn(),
    onSaveProject: vi.fn(),
    onSaveProjectAs: vi.fn(),
    onOpenProject: vi.fn(),
    onExitApp: vi.fn(),
    onImportFile: vi.fn(),
    onExportFile: vi.fn(),
    onBackupDb: vi.fn(),
    onRestoreDb: vi.fn(),
    onOpenTab: vi.fn(),
    onToggleLeftPanel: vi.fn(),
    onToggleRightPanel: vi.fn(),
  };
  const view = render(
    <TopBar
      searchQuery=""
      isSearching={false}
      activeTool="navigate"
      isFullscreen={false}
      isTourPlaying={false}
      flightMode={false}
      canUndo={false}
      isProjectDirty={false}
      settings={DEFAULT_SETTINGS}
      leftCollapsed={false}
      rightCollapsed
      {...handlers}
      {...overrides}
    />
  );
  return { ...handlers, ...view };
}

describe('TopBar — menu Arquivo (Salvar / Salvar como / Abrir / Finalizar Sistema)', () => {
  it('exibe as opções de projeto no menu Arquivo e aciona cada handler', () => {
    const handlers = renderTopBar();
    fireEvent.click(screen.getByRole('button', { name: 'Arquivo' }));

    const save = screen.getByRole('button', { name: /^Salvar Ctrl\+S$/ });
    const saveAs = screen.getByRole('button', { name: /Salvar como\.\.\./ });
    const open = screen.getByRole('button', { name: /Abrir\.\.\./ });

    expect(screen.getByRole('button', { name: /Finalizar Sistema/ })).toBeTruthy();
    expect(save.textContent).toContain('Ctrl+S');
    expect(saveAs.textContent).toContain('Ctrl+Shift+S');
    expect(open.textContent).toContain('Ctrl+O');

    fireEvent.click(save);
    expect(handlers.onSaveProject).toHaveBeenCalledTimes(1);

    // O menu fecha após a ação; reabre para cada item.
    fireEvent.click(screen.getByRole('button', { name: 'Arquivo' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar como\.\.\./ }));
    expect(handlers.onSaveProjectAs).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Arquivo' }));
    fireEvent.click(screen.getByRole('button', { name: /Abrir\.\.\./ }));
    expect(handlers.onOpenProject).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Arquivo' }));
    fireEvent.click(screen.getByRole('button', { name: /Finalizar Sistema/ }));
    expect(handlers.onExitApp).toHaveBeenCalledTimes(1);
  });

  it('destaca a ação Finalizar Sistema e sinaliza alterações pendentes em Salvar', () => {
    renderTopBar({ isProjectDirty: true });
    fireEvent.click(screen.getByRole('button', { name: 'Arquivo' }));

    const save = screen.getByRole('button', { name: /Salvar \(alterações pendentes\)/ });
    expect(save).toBeTruthy();

    const exit = screen.getByRole('button', { name: /Finalizar Sistema/ });
    expect(exit.className).toContain('text-jps-danger');
  });

  it('lista os atalhos de salvar e abrir em Ajuda > Atalhos de Teclado', () => {
    renderTopBar();
    fireEvent.click(screen.getByRole('button', { name: 'Ajuda' }));
    fireEvent.click(screen.getByRole('button', { name: 'Atalhos de Teclado' }));

    expect(screen.getByText('Salvar projeto')).toBeTruthy();
    expect(screen.getByText('Salvar projeto como...')).toBeTruthy();
    expect(screen.getByText('Abrir projeto (.jpsproj)')).toBeTruthy();
    expect(screen.getByText('Ctrl+Shift+S')).toBeTruthy();
    expect(screen.getByText('Ctrl+O')).toBeTruthy();
  });
});
