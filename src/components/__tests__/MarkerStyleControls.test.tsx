import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MarkerStyleControls } from '@/components/MarkerStyleControls';
import { DEFAULT_MARKER_STYLE } from '@/utils/markerStyle';

afterEach(() => cleanup());

describe('MarkerStyleControls', () => {
  it('permite escolher modelos por categoria e por busca', () => {
    const onChange = vi.fn();
    render(<MarkerStyleControls value={DEFAULT_MARKER_STYLE} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Formas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Modelo Losango' }));
    expect(onChange).toHaveBeenCalledWith({ iconId: 'diamond' });

    onChange.mockClear();
    fireEvent.change(screen.getByLabelText('Buscar modelo de marcador'), {
      target: { value: 'bússola' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Modelo Bússola' }));
    expect(onChange).toHaveBeenCalledWith({ iconId: 'compass' });
  });

  it('expõe fonte, tamanho e cor do rótulo', () => {
    const onChange = vi.fn();
    render(<MarkerStyleControls value={DEFAULT_MARKER_STYLE} onChange={onChange} />);

    fireEvent.change(screen.getByLabelText('Fonte do rótulo do marcador'), {
      target: { value: 'Georgia, serif' },
    });
    expect(onChange).toHaveBeenCalledWith({ fontFamily: 'Georgia, serif' });

    fireEvent.change(screen.getByLabelText('Tamanho da fonte do rótulo'), {
      target: { value: '18' },
    });
    expect(onChange).toHaveBeenCalledWith({ fontSize: 18 });

    fireEvent.click(screen.getByRole('button', { name: 'Cor do texto Amarelo' }));
    expect(onChange).toHaveBeenCalledWith({ labelColor: '#FDE047' });

    fireEvent.change(screen.getByLabelText('Tamanho do ícone do marcador'), {
      target: { value: '1.8' },
    });
    expect(onChange).toHaveBeenCalledWith({ scale: 1.8 });
  });

  it('aceita imagem personalizada por URL e remove a imagem', () => {
    const onCustomIconUrlChange = vi.fn();
    const { rerender } = render(
      <MarkerStyleControls
        value={DEFAULT_MARKER_STYLE}
        onChange={vi.fn()}
        allowCustomIcon
        onCustomIconUrlChange={onCustomIconUrlChange}
      />
    );

    const urlInput = screen.getByLabelText('URL da imagem personalizada do marcador');
    fireEvent.change(urlInput, { target: { value: 'https://exemplo.com/pin.png' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(onCustomIconUrlChange).toHaveBeenCalledWith('https://exemplo.com/pin.png');

    rerender(
      <MarkerStyleControls
        value={{ ...DEFAULT_MARKER_STYLE, iconId: '' }}
        onChange={vi.fn()}
        allowCustomIcon
        customIconUrl="https://exemplo.com/pin.png"
        onCustomIconUrlChange={onCustomIconUrlChange}
      />
    );
    expect(screen.getByText('Imagem personalizada em uso.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(onCustomIconUrlChange).toHaveBeenCalledWith(undefined);
  });
});
