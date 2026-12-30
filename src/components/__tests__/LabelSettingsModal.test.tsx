import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LabelSettingsModal } from '@/components/LabelSettingsModal';
import { DEFAULT_SETTINGS } from '@/database/sqliteClient';
import { DEFAULT_LABEL_STYLE } from '@/utils/labelStyle';

afterEach(() => cleanup());

describe('LabelSettingsModal', () => {
  it('edita os padrões de fonte e restaura o padrão de fábrica', () => {
    const onUpdateSettings = vi.fn();
    const onClose = vi.fn();
    render(
      <LabelSettingsModal
        open
        onClose={onClose}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={onUpdateSettings}
      />
    );

    expect(screen.getByText('Rótulos — Fonte e Cor')).toBeTruthy();
    expect(screen.getByText('Exemplo de rótulo no globo')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Fonte do texto do rótulo'), {
      target: { value: 'Georgia, serif' },
    });
    expect(onUpdateSettings).toHaveBeenCalledWith({ labelFont: 'Georgia, serif' });

    fireEvent.change(screen.getByLabelText('Tamanho da fonte do texto do rótulo'), {
      target: { value: '26' },
    });
    expect(onUpdateSettings).toHaveBeenCalledWith({ labelFontSize: 26 });

    fireEvent.click(
      screen.getByRole('button', { name: 'Cor do texto do rótulo Amarelo' })
    );
    expect(onUpdateSettings).toHaveBeenCalledWith({ labelColor: '#FDE047' });

    onUpdateSettings.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar padrão' }));
    expect(onUpdateSettings).toHaveBeenCalledWith({
      labelFont: DEFAULT_LABEL_STYLE.fontFamily,
      labelFontSize: DEFAULT_LABEL_STYLE.fontSize,
      labelColor: DEFAULT_LABEL_STYLE.color,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('não renderiza quando fechado', () => {
    const { container } = render(
      <LabelSettingsModal
        open={false}
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});

describe('LabelSettingsModal — rótulos de uma camada', () => {
  const labelFeature = {
    id: 'label-1',
    project_id: 'p1',
    layer_id: 'layer-1',
    name: 'Rótulo da camada',
    feature_type: 'label' as const,
    coordinates: [{ lat: -15.78, lon: -47.92 }],
    style: {
      color: '#FDE047',
      width: 1,
      fillOpacity: 0,
      fontFamily: 'Georgia, serif',
      fontSize: 22,
      labelColor: '#FDE047',
      showLabel: true,
    },
    created_at: '',
    updated_at: '',
  };

  it('aplica fonte, tamanho, cor e visibilidade direto na camada', () => {
    const onUpdateLayerLabels = vi.fn();
    const onUpdateSettings = vi.fn();
    render(
      <LabelSettingsModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={onUpdateSettings}
        layerTarget={{
          layerId: 'layer-1',
          layerName: 'KML_FEIRA NOVA',
          featureCount: 12,
          sample: labelFeature,
          labelsVisible: true,
        }}
        onUpdateLayerLabels={onUpdateLayerLabels}
      />
    );

    expect(screen.getByRole('dialog', { name: 'Rótulos da Camada' })).toBeTruthy();
    expect(screen.getByText(/KML_FEIRA NOVA/)).toBeTruthy();
    expect(screen.getByText('Rótulo da camada')).toBeTruthy();

    const fontSelect = screen.getByLabelText(
      'Fonte do texto do rótulo'
    ) as HTMLSelectElement;
    expect(fontSelect.value).toBe('Georgia, serif');
    fireEvent.change(fontSelect, { target: { value: 'Consolas, monospace' } });
    expect(onUpdateLayerLabels).toHaveBeenLastCalledWith('layer-1', {
      fontFamily: 'Consolas, monospace',
    });

    fireEvent.change(screen.getByLabelText('Tamanho da fonte do texto do rótulo'), {
      target: { value: '30' },
    });
    expect(onUpdateLayerLabels).toHaveBeenLastCalledWith('layer-1', { fontSize: 30 });

    fireEvent.click(
      screen.getByRole('button', { name: 'Cor do texto do rótulo Verde' })
    );
    expect(onUpdateLayerLabels).toHaveBeenLastCalledWith('layer-1', {
      color: '#86EFAC',
    });

    const visibility = screen.getByRole('switch', {
      name: 'Exibir rótulos da camada',
    });
    expect(visibility.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(visibility);
    expect(onUpdateLayerLabels).toHaveBeenLastCalledWith('layer-1', {
      showLabel: false,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Usar padrão atual' }));
    expect(onUpdateLayerLabels).toHaveBeenLastCalledWith('layer-1', {
      fontFamily: DEFAULT_LABEL_STYLE.fontFamily,
      fontSize: DEFAULT_LABEL_STYLE.fontSize,
      color: DEFAULT_LABEL_STYLE.color,
      showLabel: true,
    });

    expect(onUpdateSettings).not.toHaveBeenCalled();
  });

  it('mostra o interruptor desligado quando os rótulos estão ocultos', () => {
    const onUpdateLayerLabels = vi.fn();
    render(
      <LabelSettingsModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={vi.fn()}
        layerTarget={{
          layerId: 'layer-1',
          layerName: 'KML_FEIRA NOVA',
          featureCount: 1,
          sample: { ...labelFeature, style: { ...labelFeature.style, showLabel: false } },
          labelsVisible: false,
        }}
        onUpdateLayerLabels={onUpdateLayerLabels}
      />
    );

    const visibility = screen.getByRole('switch', {
      name: 'Exibir rótulos da camada',
    });
    expect(visibility.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(visibility);
    expect(onUpdateLayerLabels).toHaveBeenLastCalledWith('layer-1', {
      showLabel: true,
    });
  });
});
