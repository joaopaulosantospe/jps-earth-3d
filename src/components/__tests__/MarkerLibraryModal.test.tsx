import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MarkerLibraryModal } from '@/components/MarkerLibraryModal';
import { DEFAULT_SETTINGS } from '@/database/sqliteClient';
import type { GeoFeature } from '@/types/geo';

const marker: GeoFeature = {
  id: 'marker-1',
  project_id: 'p1',
  layer_id: 'l1',
  name: 'Marco Selecionado',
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
  created_at: '',
  updated_at: '',
};

afterEach(() => cleanup());

describe('MarkerLibraryModal', () => {
  it('edita o marcador selecionado sem alterar os padrões globais', () => {
    const onUpdateFeature = vi.fn();
    const onUpdateSettings = vi.fn();
    render(
      <MarkerLibraryModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={onUpdateSettings}
        selectedMarker={marker}
        onUpdateFeature={onUpdateFeature}
        initialTarget="selected"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Modelo Estrela' }));
    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(onUpdateFeature).toHaveBeenCalledTimes(1);
    const updated = onUpdateFeature.mock.calls[0][0] as GeoFeature;
    expect(updated.id).toBe('marker-1');
    expect(updated.style.iconId).toBe('star');
    expect(updated.coordinates).toEqual(marker.coordinates);

    fireEvent.change(screen.getByLabelText('Fonte do rótulo do marcador'), {
      target: { value: 'Georgia, serif' },
    });
    const updatedFont = onUpdateFeature.mock.calls[1][0] as GeoFeature;
    expect(updatedFont.style.fontFamily).toBe('Georgia, serif');
    expect(updatedFont.style.iconId).toBe('pin');
  });

  it('edita o padrão para novos marcadores pela aba de padrões', () => {
    const onUpdateFeature = vi.fn();
    const onUpdateSettings = vi.fn();
    render(
      <MarkerLibraryModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={onUpdateSettings}
        selectedMarker={marker}
        onUpdateFeature={onUpdateFeature}
        initialTarget="selected"
      />
    );

    fireEvent.click(screen.getByText('Padrão para novos marcadores'));
    fireEvent.click(screen.getByRole('button', { name: 'Cor Verde' }));
    expect(onUpdateFeature).not.toHaveBeenCalled();
    expect(onUpdateSettings).toHaveBeenCalledWith({ markerColor: '#34A853' });

    fireEvent.change(screen.getByLabelText('Fonte do rótulo do marcador'), {
      target: { value: 'Consolas, monospace' },
    });
    expect(onUpdateSettings).toHaveBeenCalledWith({
      markerLabelFont: 'Consolas, monospace',
    });
  });

  it('aplica o estilo em todos os marcadores da camada pela opção "Toda a camada"', () => {
    const onUpdateFeature = vi.fn();
    const onUpdateSettings = vi.fn();
    const onUpdateFeaturesInLayer = vi.fn();
    render(
      <MarkerLibraryModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={onUpdateSettings}
        selectedMarker={marker}
        onUpdateFeature={onUpdateFeature}
        initialTarget="selected"
        onUpdateFeaturesInLayer={onUpdateFeaturesInLayer}
        layerMarkerCount={3}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Toda a camada/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Cor Verde' }));

    expect(onUpdateFeature).not.toHaveBeenCalled();
    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(onUpdateFeaturesInLayer).toHaveBeenCalledTimes(1);

    const [layerId, patchStyle] = onUpdateFeaturesInLayer.mock.calls[0];
    expect(layerId).toBe('l1');
    expect(patchStyle(marker.style)).toEqual(
      expect.objectContaining({ color: '#34A853' })
    );
  });

  it('não oferece a edição em lote quando a camada tem um único marcador', () => {
    render(
      <MarkerLibraryModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={vi.fn()}
        selectedMarker={marker}
        onUpdateFeature={vi.fn()}
        initialTarget="selected"
        onUpdateFeaturesInLayer={vi.fn()}
        layerMarkerCount={1}
      />
    );

    expect(screen.queryByRole('button', { name: /Toda a camada/ })).toBeNull();
  });
});

describe('MarkerLibraryModal — camada aberta pelo menu de contexto', () => {
  const layerMarker = { ...marker, id: 'marker-layer-1', layer_id: 'layer-9' };

  it('aplica modelo, cor e fonte diretamente aos marcadores da camada', () => {
    const onUpdateFeature = vi.fn();
    const onUpdateSettings = vi.fn();
    const onUpdateFeaturesInLayer = vi.fn();
    render(
      <MarkerLibraryModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={onUpdateSettings}
        selectedMarker={null}
        onUpdateFeature={onUpdateFeature}
        onUpdateFeaturesInLayer={onUpdateFeaturesInLayer}
        initialTarget="layer"
        layerTarget={{
          layerId: 'layer-9',
          layerName: 'KML_FEIRA NOVA',
          markerCount: 2,
          sample: layerMarker,
        }}
      />
    );

    expect(screen.getByText(/Toda a camada “KML_FEIRA NOVA”/)).toBeTruthy();
    expect(screen.getByText(/2 marcadores desta camada/)).toBeTruthy();
    expect(screen.queryByText('Padrão para novos marcadores')).toBeNull();
    expect(screen.queryByRole('button', { name: /Marcador selecionado/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Modelo Estrela' }));
    expect(onUpdateFeature).not.toHaveBeenCalled();
    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(onUpdateFeaturesInLayer).toHaveBeenCalledTimes(1);
    const [layerId, patchStyle] = onUpdateFeaturesInLayer.mock.calls[0];
    expect(layerId).toBe('layer-9');
    expect(patchStyle(layerMarker.style)).toEqual(
      expect.objectContaining({
        iconId: 'star',
        iconUrl: undefined,
        iconRef: undefined,
        color: '#38BDF8',
      })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cor Verde' }));
    expect(onUpdateFeaturesInLayer).toHaveBeenCalledTimes(2);
    const [colorLayerId, colorPatch] = onUpdateFeaturesInLayer.mock.calls[1];
    expect(colorLayerId).toBe('layer-9');
    expect(colorPatch(layerMarker.style).color).toBe('#34A853');

    fireEvent.change(screen.getByLabelText('Fonte do rótulo do marcador'), {
      target: { value: 'Georgia, serif' },
    });
    expect(onUpdateFeaturesInLayer).toHaveBeenCalledTimes(3);
    const [fontLayerId, fontPatch] = onUpdateFeaturesInLayer.mock.calls[2];
    expect(fontLayerId).toBe('layer-9');
    expect(fontPatch(layerMarker.style).fontFamily).toBe('Georgia, serif');
  });

  it('restaura o estilo padrão em toda a camada', () => {
    const onUpdateFeaturesInLayer = vi.fn();
    render(
      <MarkerLibraryModal
        open
        onClose={vi.fn()}
        settings={DEFAULT_SETTINGS}
        onUpdateSettings={vi.fn()}
        selectedMarker={null}
        onUpdateFeature={vi.fn()}
        onUpdateFeaturesInLayer={onUpdateFeaturesInLayer}
        layerTarget={{
          layerId: 'layer-9',
          layerName: 'KML_FEIRA NOVA',
          markerCount: 1,
          sample: layerMarker,
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Usar padrão na camada' }));
    expect(onUpdateFeaturesInLayer).toHaveBeenCalledTimes(1);
    const [layerId, patchStyle] = onUpdateFeaturesInLayer.mock.calls[0];
    expect(layerId).toBe('layer-9');
    expect(patchStyle(layerMarker.style)).toEqual(
      expect.objectContaining({
        iconId: 'pin',
        color: '#38BDF8',
        iconScale: 1.25,
        showLabel: true,
      })
    );
  });
});
