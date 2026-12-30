import { describe, expect, it } from 'vitest';
import type { GeoFeature } from '@/types/geo';
import {
  adjustFeatureFontSize,
  featureFontSizeMax,
  featureFontSizeMin,
  getFeatureFontSize,
} from '@/utils/featureFont';
import {
  hasOriginalMarkerStyle,
  restoreOriginalMarkerStyle,
} from '@/utils/markerStyle';
import { LABEL_FONT_SIZE_MAX, LABEL_FONT_SIZE_MIN } from '@/utils/labelStyle';

const marker: GeoFeature = {
  id: 'm1',
  project_id: 'p1',
  layer_id: 'l1',
  name: 'Marco',
  feature_type: 'marker',
  coordinates: [{ lat: -15.78, lon: -47.92 }],
  style: { color: '#EA4335', width: 10, fillOpacity: 0.28 },
  created_at: '',
  updated_at: '',
};

const label: GeoFeature = {
  ...marker,
  id: 'lbl-1',
  feature_type: 'label',
  style: { color: '#FDE047', width: 1, fillOpacity: 0, fontSize: 40 },
};

describe('ajuste do tamanho da fonte pelo menu de contexto', () => {
  it('lê o tamanho atual como o globo renderiza', () => {
    // Marcador sem fontSize explícito: 11 × 0,9 = 9,9 → 10 px.
    expect(getFeatureFontSize(marker)).toBe(10);
    expect(getFeatureFontSize(label)).toBe(40);
    expect(featureFontSizeMin(marker)).toBe(9);
    expect(featureFontSizeMax(marker)).toBe(28);
    expect(featureFontSizeMin(label)).toBe(LABEL_FONT_SIZE_MIN);
    expect(featureFontSizeMax(label)).toBe(LABEL_FONT_SIZE_MAX);
  });

  it('aumenta e diminui o tamanho em pixels', () => {
    const bigger = adjustFeatureFontSize(marker, 3);
    expect(bigger.style.fontSize).toBe(13);
    expect(getFeatureFontSize(bigger)).toBe(13);

    const smaller = adjustFeatureFontSize(bigger, -3);
    expect(smaller.style.fontSize).toBe(10);
    expect(getFeatureFontSize(smaller)).toBe(10);
  });

  it('guarda o estilo original na primeira alteração (permite desfazer)', () => {
    const changed = adjustFeatureFontSize(marker, 4);

    expect(hasOriginalMarkerStyle(changed.style)).toBe(true);
    expect(changed.style.originalStyle?.fontSize).toBeUndefined();
    expect(restoreOriginalMarkerStyle(changed.style).fontSize).toBeUndefined();

    // Alterações seguintes mantêm o snapshot original capturado.
    const changedAgain = adjustFeatureFontSize(changed, -2);
    expect(changedAgain.style.originalStyle?.fontSize).toBeUndefined();
    expect(changedAgain.style.fontSize).toBe(12);
  });

  it('respeita os limites mínimo e máximo da faixa', () => {
    const minMarker = adjustFeatureFontSize(marker, -999);
    expect(minMarker.style.fontSize).toBe(9);
    // No limite, devolve a mesma feição sem novas alterações.
    expect(adjustFeatureFontSize(minMarker, -1)).toBe(minMarker);

    const maxLabel = adjustFeatureFontSize(label, 999);
    expect(maxLabel.style.fontSize).toBe(LABEL_FONT_SIZE_MAX);
    expect(adjustFeatureFontSize(maxLabel, 1)).toBe(maxLabel);
  });

  it('ignora deltas inválidos ou nulos', () => {
    expect(adjustFeatureFontSize(marker, 0)).toBe(marker);
    expect(adjustFeatureFontSize(marker, Number.NaN)).toBe(marker);
  });
});
