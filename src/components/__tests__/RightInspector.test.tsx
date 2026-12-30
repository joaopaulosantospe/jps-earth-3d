import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { RightInspector } from '@/components/RightInspector';
import { getProviderConfig } from '@/services/imagery/providers';
import type { GeoFeature, ImageryLoadStatus } from '@/types/geo';

const labelFeature: GeoFeature = {
  id: 'label-1',
  project_id: 'p1',
  layer_id: 'l1',
  name: 'Praça Central',
  feature_type: 'label',
  coordinates: [{ lat: -15.78, lon: -47.92 }],
  style: {
    color: '#FDE047',
    width: 1,
    fillOpacity: 0,
    fontFamily: 'Georgia, serif',
    fontSize: 24,
    labelColor: '#FDE047',
    showLabel: true,
  },
  metrics: { pointCount: 1 },
  created_at: '',
  updated_at: '',
};

const imageryStatus: ImageryLoadStatus = {
  providerId: 'esri_world_imagery',
  providerName: 'ESRI Satélite',
  attribution: 'Esri',
  tilesLoading: 0,
  isLoading: false,
  hasError: false,
};

function renderInspector(selectedFeature: GeoFeature | null = labelFeature) {
  const onUpdateFeature = vi.fn();
  render(
    <RightInspector
      collapsed={false}
      onToggleCollapse={vi.fn()}
      width={290}
      onResizeWidth={vi.fn()}
      inspectedPoint={null}
      selectedFeature={selectedFeature}
      onUpdateFeature={onUpdateFeature}
      onDeleteFeature={vi.fn()}
      onFlyToFeature={vi.fn()}
      onLoadElevationProfile={vi.fn()}
      onStartRouteTour={vi.fn()}
      elevationProfile={[]}
      isLoadingProfile={false}
      providerConfig={getProviderConfig('esri_world_imagery')}
      imageryStatus={imageryStatus}
    />
  );
  return { onUpdateFeature };
}

afterEach(() => cleanup());

describe('RightInspector — rótulos independentes', () => {
  it('mostra os controles de texto e tipografia sem métricas de ponto', () => {
    renderInspector();
    expect(screen.getByText('Texto do rótulo')).toBeTruthy();
    expect(screen.getByText('Estilo do rótulo')).toBeTruthy();
    expect(screen.getByDisplayValue('Praça Central')).toBeTruthy();
    expect(screen.getByLabelText('Fonte do texto do rótulo')).toHaveProperty(
      'value',
      'Georgia, serif'
    );
    expect(screen.getByLabelText('Tamanho da fonte do texto do rótulo')).toHaveProperty(
      'value',
      '24'
    );
    expect(screen.queryByText(/Vértices:/)).toBeNull();
  });

  it('atualiza texto, fonte, tamanho e cor do rótulo selecionado', () => {
    const { onUpdateFeature } = renderInspector();

    fireEvent.change(screen.getByDisplayValue('Praça Central'), {
      target: { value: 'Nova Praça' },
    });
    expect(onUpdateFeature).toHaveBeenLastCalledWith(
      expect.objectContaining({ feature_type: 'label', name: 'Nova Praça' })
    );

    fireEvent.change(screen.getByLabelText('Fonte do texto do rótulo'), {
      target: { value: 'Consolas, monospace' },
    });
    expect(onUpdateFeature).toHaveBeenLastCalledWith(
      expect.objectContaining({
        style: expect.objectContaining({ fontFamily: 'Consolas, monospace' }),
      })
    );

    fireEvent.change(screen.getByLabelText('Tamanho da fonte do texto do rótulo'), {
      target: { value: '32' },
    });
    expect(onUpdateFeature).toHaveBeenLastCalledWith(
      expect.objectContaining({
        style: expect.objectContaining({ fontSize: 32 }),
      })
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Cor do texto do rótulo Ciano' })
    );
    expect(onUpdateFeature).toHaveBeenLastCalledWith(
      expect.objectContaining({
        style: expect.objectContaining({
          labelColor: '#67E8F9',
          color: '#67E8F9',
          showLabel: true,
        }),
      })
    );
  });

  it('não mostra o editor de rótulo para outros tipos de feição', () => {
    renderInspector({
      ...labelFeature,
      feature_type: 'route',
      name: 'Rota teste',
    });
    expect(screen.queryByText('Estilo do rótulo')).toBeNull();
    expect(screen.queryByLabelText('Fonte do texto do rótulo')).toBeNull();
  });
});

const markerFeature: GeoFeature = {
  id: 'marker-1',
  project_id: 'p1',
  layer_id: 'layer-1',
  name: 'Subestação G43725',
  feature_type: 'marker',
  coordinates: [{ lat: -15.78, lon: -47.92 }],
  style: {
    color: '#38BDF8',
    width: 10,
    fillOpacity: 0.28,
    iconId: 'pin',
    iconScale: 1.25,
    showLabel: true,
    fontFamily: 'Segoe UI, sans-serif',
    fontSize: 12,
    labelColor: '#F1F3F5',
  },
  metrics: { pointCount: 1 },
  created_at: '',
  updated_at: '',
};

function renderMarkerInspector(options?: {
  layerMarkerCount?: number;
  onUpdateFeaturesInLayer?: Mock;
}) {
  const onUpdateFeature = vi.fn();
  const onUpdateFeaturesInLayer =
    options?.onUpdateFeaturesInLayer ?? vi.fn();
  render(
    <RightInspector
      collapsed={false}
      onToggleCollapse={vi.fn()}
      width={290}
      onResizeWidth={vi.fn()}
      inspectedPoint={null}
      selectedFeature={markerFeature}
      onUpdateFeature={onUpdateFeature}
      onDeleteFeature={vi.fn()}
      onFlyToFeature={vi.fn()}
      onLoadElevationProfile={vi.fn()}
      onStartRouteTour={vi.fn()}
      elevationProfile={[]}
      isLoadingProfile={false}
      providerConfig={getProviderConfig('esri_world_imagery')}
      imageryStatus={imageryStatus}
      layerName="Chave G43725"
      layerMarkerCount={options?.layerMarkerCount ?? 4}
      onUpdateFeaturesInLayer={onUpdateFeaturesInLayer}
    />
  );
  return { onUpdateFeature, onUpdateFeaturesInLayer };
}

describe('RightInspector — alterar todos os marcadores da camada', () => {
  it('mostra a opção de aplicar o estilo na camada inteira', () => {
    renderMarkerInspector();
    expect(
      screen.getByText(/Aplicar em todos os marcadores da camada/)
    ).toBeTruthy();
    expect(screen.getByText(/\(4\)/)).toBeTruthy();
    expect(screen.getByLabelText(/Aplicar em todos os marcadores da camada/)).toHaveProperty(
      'checked',
      false
    );
  });

  it('oculta a opção quando a camada tem apenas um marcador', () => {
    renderMarkerInspector({ layerMarkerCount: 1 });
    expect(screen.queryByLabelText(/Aplicar em todos os marcadores da camada/)).toBeNull();
  });

  it('edita somente o marcador selecionado enquanto a opção está desmarcada', () => {
    const { onUpdateFeature, onUpdateFeaturesInLayer } = renderMarkerInspector();

    fireEvent.click(screen.getByRole('button', { name: 'Cor Verde' }));

    expect(onUpdateFeaturesInLayer).not.toHaveBeenCalled();
    expect(onUpdateFeature).toHaveBeenLastCalledWith(
      expect.objectContaining({
        id: 'marker-1',
        style: expect.objectContaining({ color: '#34A853' }),
      })
    );
  });

  it('aplica o estilo em todos os marcadores da camada quando a opção está marcada', () => {
    const { onUpdateFeature, onUpdateFeaturesInLayer } = renderMarkerInspector();

    fireEvent.click(screen.getByLabelText(/Aplicar em todos os marcadores da camada/));
    fireEvent.click(screen.getByRole('button', { name: 'Cor Verde' }));

    expect(onUpdateFeature).not.toHaveBeenCalled();
    expect(onUpdateFeaturesInLayer).toHaveBeenCalledTimes(1);

    const [layerId, patchStyle] = onUpdateFeaturesInLayer.mock.calls[0];
    expect(layerId).toBe('layer-1');
    expect(patchStyle({ color: '#38BDF8', width: 10, fillOpacity: 0.28 })).toEqual(
      expect.objectContaining({ color: '#34A853' })
    );
  });

  it('volta a editar apenas o marcador ao desmarcar a opção', () => {
    const { onUpdateFeature, onUpdateFeaturesInLayer } = renderMarkerInspector();

    const checkbox = screen.getByLabelText(/Aplicar em todos os marcadores da camada/);
    fireEvent.click(checkbox);
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: 'Cor Verde' }));

    expect(onUpdateFeaturesInLayer).not.toHaveBeenCalled();
    expect(onUpdateFeature).toHaveBeenCalledTimes(1);
  });
});
