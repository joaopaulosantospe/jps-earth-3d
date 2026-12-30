import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TitleBar } from '@/components/TitleBar';

afterEach(() => cleanup());

describe('TitleBar — barra de título própria (estilo Google Earth)', () => {
  it('exibe a marca em azul com o ícone do globo ao lado', () => {
    render(<TitleBar />);

    const brand = screen.getByText('JPS EARTH 3D');
    expect(brand).toBeTruthy();
    expect(brand.className).toContain('text-jps-electric');

    // O logo (imagem do globo) fica imediatamente ao lado do nome.
    const bar = screen.getByLabelText('Barra de título');
    const logo = bar.querySelector('img');
    expect(logo).toBeTruthy();
    expect(logo?.getAttribute('src')).toContain('icon.png');
    expect(brand.previousElementSibling).not.toBeNull();

    // Sem runtime Tauri (navegador/jsdom) não há botões de janela.
    expect(screen.queryByRole('button', { name: 'Minimizar janela' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Maximizar janela' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Fechar janela' })).toBeNull();
  });

  it('some em tela cheia, como a barra nativa do Windows', () => {
    const { container } = render(<TitleBar isFullscreen />);
    expect(container.firstChild).toBeNull();
  });
});
