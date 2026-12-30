import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LabelStyleControls } from '@/components/LabelStyleControls';
import { DEFAULT_LABEL_STYLE } from '@/utils/labelStyle';

afterEach(() => cleanup());

describe('LabelStyleControls', () => {
  it('mostra a pré-visualização e permite alterar fonte, tamanho e cor', () => {
    const onChange = vi.fn();
    render(
      <LabelStyleControls
        value={DEFAULT_LABEL_STYLE}
        onChange={onChange}
        previewText="Praça Central"
      />
    );

    expect(screen.getByText('Praça Central')).toBeTruthy();
    expect(screen.getAllByText('18px').length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText('Fonte do texto do rótulo'), {
      target: { value: 'Georgia, serif' },
    });
    expect(onChange).toHaveBeenCalledWith({ fontFamily: 'Georgia, serif' });

    fireEvent.change(screen.getByLabelText('Tamanho da fonte do texto do rótulo'), {
      target: { value: '32' },
    });
    expect(onChange).toHaveBeenCalledWith({ fontSize: 32 });

    fireEvent.click(
      screen.getByRole('button', { name: 'Cor do texto do rótulo Amarelo' })
    );
    expect(onChange).toHaveBeenCalledWith({ color: '#FDE047' });

    fireEvent.change(
      screen.getByLabelText('Cor personalizada do texto do rótulo no globo'),
      { target: { value: '#123456' } }
    );
    expect(onChange).toHaveBeenCalledWith({ color: '#123456' });
  });
});
