import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LayerFontModal } from '@/components/LayerFontModal';

afterEach(() => cleanup());

describe('LayerFontModal', () => {
  it('aplica a fonte escolhida imediatamente à camada', () => {
    const onApplyFont = vi.fn();
    const onClose = vi.fn();
    render(
      <LayerFontModal
        open
        layerName="KML_FEIRA NOVA_2026.kmz"
        featureCount={42}
        currentFontFamily="Segoe UI, sans-serif"
        defaultFontFamily="Segoe UI, sans-serif"
        onApplyFont={onApplyFont}
        onClose={onClose}
      />
    );

    expect(screen.getByText('Fonte da Camada')).toBeTruthy();
    expect(screen.getByText(/KML_FEIRA NOVA_2026.kmz/)).toBeTruthy();
    expect(screen.getByText(/42 itens/)).toBeTruthy();
    expect(screen.getByText('Exemplo de texto no globo')).toBeTruthy();

    const segoe = screen.getByRole('radio', { name: 'Segoe UI (Padrão)' });
    expect(segoe.getAttribute('aria-checked')).toBe('true');

    const georgia = screen.getByRole('radio', { name: 'Georgia (Serifada)' });
    fireEvent.click(georgia);
    expect(onApplyFont).toHaveBeenCalledTimes(1);
    expect(onApplyFont).toHaveBeenCalledWith('Georgia, serif');
    expect(georgia.getAttribute('aria-checked')).toBe('true');
    expect(segoe.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: 'Usar fonte padrão' }));
    expect(onApplyFont).toHaveBeenLastCalledWith('Segoe UI, sans-serif');

    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('reflete a fonte atual da camada e fecha com Esc', () => {
    const onClose = vi.fn();
    render(
      <LayerFontModal
        open
        layerName="Camada Vetorial"
        featureCount={1}
        currentFontFamily="Consolas, monospace"
        defaultFontFamily="Segoe UI, sans-serif"
        onApplyFont={vi.fn()}
        onClose={onClose}
      />
    );

    expect(
      screen.getByRole('radio', { name: 'Consolas (Monoespaçada)' }).getAttribute(
        'aria-checked'
      )
    ).toBe('true');
    expect(screen.getByText(/1 item/)).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('não renderiza quando fechado', () => {
    const { container } = render(
      <LayerFontModal
        open={false}
        layerName="Camada"
        featureCount={0}
        currentFontFamily="Segoe UI, sans-serif"
        defaultFontFamily="Segoe UI, sans-serif"
        onApplyFont={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
