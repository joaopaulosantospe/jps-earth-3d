import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SettingsModal } from '@/components/SettingsModal';
import { DEFAULT_SETTINGS } from '@/database/sqliteClient';

function renderModal(
  overrides: Partial<React.ComponentProps<typeof SettingsModal>> = {}
) {
  const props = {
    open: true,
    onClose: vi.fn(),
    settings: DEFAULT_SETTINGS,
    onUpdateSettings: vi.fn(),
    onFlyToCoords: vi.fn(),
    ...overrides,
  };
  const view = render(<SettingsModal {...props} />);
  return { ...props, ...view };
}

afterEach(() => cleanup());

describe('SettingsModal — opções movidas da seção Explorar', () => {
  it('não renderiza nada quando está fechado', () => {
    renderModal({ open: false });
    expect(screen.queryByText(/Configurações — JPS EARTH 3D/)).toBeNull();
  });

  it('exibe a lista de provedores de satélite / mapa', () => {
    renderModal();

    expect(screen.getByText('Provedor de Satélite / Mapa')).toBeTruthy();
    expect(screen.getByText('ESRI Satélite')).toBeTruthy();
    expect(screen.getByText('NASA Blue Marble')).toBeTruthy();
    expect(screen.getByText('OpenStreetMap')).toBeTruthy();
  });

  it('troca o provedor de imagens ao clicar em um card', () => {
    const handlers = renderModal();

    fireEvent.click(screen.getByText('NASA Blue Marble'));
    expect(handlers.onUpdateSettings).toHaveBeenCalledWith({
      activeImageryProvider: expect.any(String),
    });
  });

  it('exibe e altera as opções de terreno 3D', () => {
    const handlers = renderModal();

    expect(screen.getByText('Terreno 3D e Relevo')).toBeTruthy();
    const toggle = screen.getByLabelText('Terreno 3D / Elevação');
    fireEvent.click(toggle);
    expect(handlers.onUpdateSettings).toHaveBeenCalledWith({
      terrainEnabled: !DEFAULT_SETTINGS.terrainEnabled,
    });
  });

  it('ativa a imagem histórica ao escolher uma data de satélite', () => {
    const handlers = renderModal();

    expect(screen.getByText('Imagens Históricas & Luz Solar')).toBeTruthy();
    const dateInput = document.querySelector(
      'input[type="date"]'
    ) as HTMLInputElement;
    expect(dateInput).toBeTruthy();
    fireEvent.change(dateInput, { target: { value: '2020-06-01' } });
    expect(handlers.onUpdateSettings).toHaveBeenCalledWith({
      historicalDate: '2020-06-01',
      activeImageryProvider: 'nasa_gibs_historical',
    });
  });

  it('voa até o destino ao clicar na navegação rápida', () => {
    const handlers = renderModal();

    expect(screen.getByText('Navegação Rápida')).toBeTruthy();
    fireEvent.click(screen.getByText('Europa'));
    expect(handlers.onFlyToCoords).toHaveBeenCalledWith(48.8566, 10.5, 4_200_000);
  });
});
