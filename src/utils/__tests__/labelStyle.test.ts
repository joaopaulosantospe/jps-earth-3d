import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/database/sqliteClient';
import type { AppSettings, GeoFeature } from '@/types/geo';
import {
  DEFAULT_LABEL_STYLE,
  LABEL_FONT_SIZE_DEFAULT,
  LABEL_FONT_SIZE_MAX,
  LABEL_FONT_SIZE_MIN,
  LABEL_TEXT_COLOR_PRESETS,
  applyDefaultLabelStyle,
  buildNewLabelStyle,
  clampLabelFontSize,
  featureStylePatchFromLabelStyle,
  labelStyleFromFeature,
  labelStyleFromSettings,
  getLabelOutlineColor,
  settingsPatchFromLabelStyle,
} from '@/utils/labelStyle';
import {
  hasOriginalMarkerStyle,
  restoreOriginalMarkerStyle,
} from '@/utils/markerStyle';

const labelFeature: GeoFeature = {
  id: 'lbl-1',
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

describe('estilos de rótulos independentes', () => {
  it('inclui padrões de rótulo nas configurações iniciais', () => {
    expect(DEFAULT_SETTINGS.labelFont).toBe(DEFAULT_LABEL_STYLE.fontFamily);
    expect(DEFAULT_SETTINGS.labelFontSize).toBe(DEFAULT_LABEL_STYLE.fontSize);
    expect(DEFAULT_SETTINGS.labelColor).toBe(DEFAULT_LABEL_STYLE.color);
    expect(LABEL_FONT_SIZE_DEFAULT).toBe(18);
  });

  it('converte padrões do usuário e limita tamanho e cor', () => {
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      labelFont: 'Georgia, serif',
      labelFontSize: 99,
      labelColor: 'invalida',
    };
    expect(labelStyleFromSettings(settings)).toEqual({
      fontFamily: 'Georgia, serif',
      fontSize: LABEL_FONT_SIZE_MAX,
      color: DEFAULT_LABEL_STYLE.color,
    });
    expect(clampLabelFontSize(1)).toBe(LABEL_FONT_SIZE_MIN);
    expect(clampLabelFontSize(Number.NaN)).toBe(LABEL_FONT_SIZE_DEFAULT);

    expect(
      settingsPatchFromLabelStyle({
        fontFamily: 'Consolas, monospace',
        fontSize: 2,
        color: '#FDE047',
      })
    ).toEqual({
      labelFont: 'Consolas, monospace',
      labelFontSize: LABEL_FONT_SIZE_MIN,
      labelColor: '#FDE047',
    });
  });

  it('cria o estilo inicial de um novo rótulo com os padrões atuais', () => {
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      labelFont: 'Verdana, sans-serif',
      labelFontSize: 22,
      labelColor: '#67E8F9',
    };
    expect(buildNewLabelStyle(settings)).toEqual({
      color: '#67E8F9',
      width: 1,
      fillOpacity: 0,
      fontFamily: 'Verdana, sans-serif',
      fontSize: 22,
      labelColor: '#67E8F9',
      showLabel: true,
    });
  });

  it('lê e edita o estilo tipográfico de um rótulo existente', () => {
    expect(labelStyleFromFeature(labelFeature)).toEqual({
      fontFamily: 'Georgia, serif',
      fontSize: 24,
      color: '#FDE047',
    });

    const legacy: GeoFeature = {
      ...labelFeature,
      style: { color: '#EA4335', width: 1, fillOpacity: 0, labelScale: 0.8 },
    };
    expect(labelStyleFromFeature(legacy)).toMatchObject({
      fontFamily: DEFAULT_LABEL_STYLE.fontFamily,
      color: '#EA4335',
    });

    const changed = featureStylePatchFromLabelStyle(labelFeature.style, {
      fontFamily: 'Consolas, monospace',
      fontSize: 60,
      color: '#86EFAC',
    });
    expect(changed).toMatchObject({
      fontFamily: 'Consolas, monospace',
      fontSize: LABEL_FONT_SIZE_MAX,
      labelColor: '#86EFAC',
      color: '#86EFAC',
      showLabel: true,
    });

    // A primeira edição guarda o estilo original para o "Voltar ao original".
    expect(changed.originalStyle).toMatchObject({
      fontFamily: 'Georgia, serif',
      fontSize: 24,
      labelColor: '#FDE047',
    });
    expect(hasOriginalMarkerStyle(changed)).toBe(true);
    expect(restoreOriginalMarkerStyle(changed)).toEqual(labelFeature.style);
  });

  it('mantém a cor padrão entre as predefinições e escolhe contorno contrastante', () => {
    expect(
      LABEL_TEXT_COLOR_PRESETS.some(
        (preset) => preset.value.toLowerCase() === DEFAULT_LABEL_STYLE.color.toLowerCase()
      )
    ).toBe(true);
    expect(getLabelOutlineColor('#F1F3F5')).toBe('#000000');
    expect(getLabelOutlineColor('#FDE047')).toBe('#000000');
    expect(getLabelOutlineColor('#111827')).toBe('#FFFFFF');
    expect(getLabelOutlineColor('#000')).toBe('#FFFFFF');
    expect(getLabelOutlineColor('cor-invalida')).toBe('#000000');
  });

  it('aplica o padrão atual ao rótulo sem alterar texto ou posição', () => {
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      labelFont: 'Times New Roman, serif',
      labelFontSize: 30,
      labelColor: '#FDBA74',
    };
    const updated = applyDefaultLabelStyle(
      { ...labelFeature, description: 'Manter descrição' },
      settings
    );
    expect(updated.name).toBe('Praça Central');
    expect(updated.coordinates).toEqual(labelFeature.coordinates);
    expect(updated.description).toBe('Manter descrição');
    expect(updated.style).toMatchObject({
      fontFamily: 'Times New Roman, serif',
      fontSize: 30,
      labelColor: '#FDBA74',
      color: '#FDBA74',
      showLabel: true,
    });
  });
});
