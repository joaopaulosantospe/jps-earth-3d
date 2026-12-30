import { describe, expect, it } from 'vitest';
import type { FeatureStyle, GeoFeature } from '@/types/geo';
import {
  applyFontToLayer,
  applyLabelStyleToLayer,
  applyStyleToLayerMarkers,
  isMarkerFeature,
  markersInLayer,
} from '@/utils/layerStyle';

function buildFeature(
  id: string,
  layerId: string,
  overrides: Partial<GeoFeature> = {}
): GeoFeature {
  return {
    id,
    project_id: 'p1',
    layer_id: layerId,
    name: `Elemento ${id}`,
    feature_type: 'marker',
    coordinates: [{ lat: -15.78, lon: -47.92 }],
    style: { color: '#38BDF8', width: 10, fillOpacity: 0.28 },
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const features: GeoFeature[] = [
  buildFeature('m1', 'layer-a'),
  buildFeature('m2', 'layer-a'),
  buildFeature('point-a', 'layer-a', { feature_type: 'point' }),
  buildFeature('m3', 'layer-b'),
  buildFeature('label-a', 'layer-a', { feature_type: 'label' }),
  buildFeature('line-a', 'layer-a', {
    feature_type: 'line',
    coordinates: [
      { lat: -15, lon: -47 },
      { lat: -16, lon: -46 },
    ],
  }),
];

describe('layerStyle — marcadores de uma camada', () => {
  it('reconhece apenas marker e point como marcadores', () => {
    expect(isMarkerFeature(features[0])).toBe(true);
    expect(isMarkerFeature(features[3])).toBe(true);
    expect(isMarkerFeature(features[4])).toBe(false);
    expect(isMarkerFeature(features[5])).toBe(false);
  });

  it('lista somente os marcadores da camada informada', () => {
    const inA = markersInLayer(features, 'layer-a');
    expect(inA.map((f) => f.id)).toEqual(['m1', 'm2', 'point-a']);

    expect(markersInLayer(features, 'layer-b').map((f) => f.id)).toEqual(['m3']);
    expect(markersInLayer(features, 'inexistente')).toEqual([]);
  });

  it('aplica o patch de estilo em todos os marcadores da camada', () => {
    const updatedAt = '2026-12-29T12:00:00.000Z';
    const patch = (style: FeatureStyle): FeatureStyle => ({
      ...style,
      color: '#34A853',
      iconScale: 2,
    });

    const updated = applyStyleToLayerMarkers(features, 'layer-a', patch, updatedAt);

    expect(updated.map((f) => f.id)).toEqual(['m1', 'm2', 'point-a']);
    for (const feature of updated) {
      expect(feature.style.color).toBe('#34A853');
      expect(feature.style.iconScale).toBe(2);
      expect(feature.updated_at).toBe(updatedAt);
      // geometria e metadados preservados
      expect(feature.coordinates).toEqual(
        features.find((f) => f.id === feature.id)?.coordinates
      );
      expect(feature.name).toBe(features.find((f) => f.id === feature.id)?.name);
      expect(feature.layer_id).toBe('layer-a');
    }
  });

  it('não altera marcadores de outras camadas nem feições que não são marcadores', () => {
    const before = JSON.stringify(features);
    applyStyleToLayerMarkers(features, 'layer-a', (style) => ({
      ...style,
      color: '#EA4335',
    }));

    expect(JSON.stringify(features)).toBe(before);
    const untouched = features.filter((f) => f.id === 'm3' || f.id === 'label-a' || f.id === 'line-a');
    for (const feature of untouched) {
      expect(feature.style.color).toBe('#38BDF8');
      expect(feature.updated_at).toBe('2026-01-01T00:00:00.000Z');
    }
  });

  it('retorna lista vazia quando a camada não tem marcadores', () => {
    expect(
      applyStyleToLayerMarkers(features, 'camada-vazia', (style) => style)
    ).toEqual([]);
  });
});

describe('layerStyle — fonte e rótulos de uma camada', () => {
  it('aplica a fonte a todos os itens da camada sem tocar nas outras camadas', () => {
    const updatedAt = '2026-12-29T15:00:00.000Z';
    const updated = applyFontToLayer(features, 'layer-a', 'Georgia, serif', updatedAt);

    expect(updated.map((f) => f.id)).toEqual([
      'm1',
      'm2',
      'point-a',
      'label-a',
      'line-a',
    ]);
    for (const feature of updated) {
      expect(feature.style.fontFamily).toBe('Georgia, serif');
      expect(feature.updated_at).toBe(updatedAt);
    }
    const untouched = updated.find((f) => f.id === 'm3');
    expect(untouched).toBeUndefined();
    const line = updated.find((f) => f.id === 'line-a')!;
    expect(line.coordinates).toEqual(
      features.find((f) => f.id === 'line-a')!.coordinates
    );
  });

  it('aplica fonte, tamanho, cor e visibilidade dos rótulos sem recolorir marcadores', () => {
    const updatedAt = '2026-12-29T15:05:00.000Z';
    const updated = applyLabelStyleToLayer(
      features,
      'layer-a',
      {
        fontFamily: 'Consolas, monospace',
        fontSize: 26,
        color: '#FDE047',
        showLabel: true,
      },
      updatedAt
    );

    expect(updated).toHaveLength(5);
    for (const feature of updated) {
      expect(feature.style.fontFamily).toBe('Consolas, monospace');
      expect(feature.style.fontSize).toBe(26);
      expect(feature.style.labelScale).toBeCloseTo(26 / 16);
      expect(feature.style.labelColor).toBe('#FDE047');
      expect(feature.style.showLabel).toBe(true);
      expect(feature.updated_at).toBe(updatedAt);
    }

    // Marcador mantém a cor do ícone; apenas o rótulo muda.
    const marker = updated.find((f) => f.id === 'm1')!;
    expect(marker.style.color).toBe('#38BDF8');

    // Rótulo independente usa `color` como cor do texto.
    const label = updated.find((f) => f.id === 'label-a')!;
    expect(label.style.color).toBe('#FDE047');

    // Demais camadas permanecem intactas.
    const other = features.find((f) => f.id === 'm3')!;
    expect(other.style.labelColor).toBeUndefined();
    expect(other.updated_at).toBe('2026-01-01T00:00:00.000Z');
  });

  it('oculta rótulos de todos os itens da camada e limita o tamanho da fonte', () => {
    const updated = applyLabelStyleToLayer(features, 'layer-a', {
      showLabel: false,
      fontSize: 999,
    });
    for (const feature of updated) {
      expect(feature.style.showLabel).toBe(false);
      expect(feature.style.fontSize).toBe(48);
    }
  });

  it('não altera nada quando a fonte é vazia ou a camada não existe', () => {
    expect(applyFontToLayer(features, 'layer-a', '   ')).toEqual([]);
    expect(applyFontToLayer(features, 'camada-vazia', 'Georgia, serif')).toEqual([]);
    expect(applyLabelStyleToLayer(features, 'camada-vazia', { color: '#FDE047' })).toEqual([]);
  });
});
