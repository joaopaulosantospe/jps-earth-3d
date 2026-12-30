import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MARKER_ICON_ID,
  MARKER_ICON_CATEGORIES,
  MARKER_ICONS,
  buildMarkerIconDataUrl,
  findMarkerIconDef,
  getMarkerIconHotSpot,
  normalizeMarkerColor,
} from '@/utils/markerIcons';
import {
  DEFAULT_MARKER_STYLE,
  applyCustomMarkerIcon,
  applyDefaultMarkerStyle,
  buildNewMarkerStyle,
  featureStylePatchFromMarkerStyle,
  markerStyleFromFeature,
  markerStyleFromSettings,
  settingsPatchFromMarkerStyle,
} from '@/utils/markerStyle';
import { DEFAULT_SETTINGS } from '@/database/sqliteClient';
import type { AppSettings, GeoFeature } from '@/types/geo';

const feature: GeoFeature = {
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

describe('biblioteca de modelos de marcadores', () => {
  it('possui vários modelos únicos, distribuídos em categorias', () => {
    expect(MARKER_ICONS.length).toBeGreaterThanOrEqual(40);
    const ids = MARKER_ICONS.map((icon) => icon.id);
    expect(new Set(ids).size).toBe(ids.length);
    MARKER_ICON_CATEGORIES.forEach((category) => {
      expect(MARKER_ICONS.some((icon) => icon.category === category.id)).toBe(true);
    });
    MARKER_ICONS.forEach((icon) => {
      expect(icon.label.length).toBeGreaterThan(0);
      expect(icon.svgBody.length).toBeGreaterThan(0);
      expect(icon.svgBody).not.toMatch(/<script|onload=|javascript:/i);
    });
    expect(findMarkerIconDef(DEFAULT_MARKER_ICON_ID)?.label).toBe('Alfinete');
    expect(findMarkerIconDef('modelo-inexistente')).toBeUndefined();
  });

  it('gera data URL SVG com a cor escolhida e fallback seguro', () => {
    const url = buildMarkerIconDataUrl('pin', '#EA4335');
    expect(url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    const svg = decodeURIComponent(url.split(',')[1]);
    expect(svg).toContain('fill="#EA4335"');
    expect(svg).toContain('viewBox="0 0 32 32"');

    const fallback = decodeURIComponent(
      buildMarkerIconDataUrl('desconhecido', 'javascript:alert(1)').split(',')[1]
    );
    expect(fallback).toContain('fill="#2563EB"');
    expect(fallback).not.toContain('javascript');
    expect(normalizeMarkerColor('#abc')).toBe('#abc');
    expect(normalizeMarkerColor('red', '#000000')).toBe('#000000');
  });

  it('define âncoras específicas (alfinete na base, formas no centro)', () => {
    expect(getMarkerIconHotSpot('pin')).toEqual({ x: 0.5, y: 0.95 });
    expect(getMarkerIconHotSpot('dot')).toEqual({ x: 0.5, y: 0.5 });
    expect(getMarkerIconHotSpot('inexistente')).toEqual({ x: 0.5, y: 0.95 });
  });
});

describe('estilos padrão e por marcador', () => {
  it('inclui os padrões de marcador nas configurações iniciais', () => {
    expect(DEFAULT_SETTINGS.markerIconId).toBe(DEFAULT_MARKER_STYLE.iconId);
    expect(DEFAULT_SETTINGS.markerColor).toBe(DEFAULT_MARKER_STYLE.color);
    expect(DEFAULT_SETTINGS.markerIconScale).toBe(DEFAULT_MARKER_STYLE.scale);
    expect(DEFAULT_SETTINGS.markerLabelFont).toBe(DEFAULT_MARKER_STYLE.fontFamily);
    expect(DEFAULT_SETTINGS.markerShowLabel).toBe(true);
  });

  it('converte padrões do usuário para o estilo de um novo marcador', () => {
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      markerIconId: 'star',
      markerColor: '#34A853',
      markerIconScale: 1.8,
      markerShowLabel: false,
      markerLabelFont: 'Georgia, serif',
      markerLabelSize: 16,
      markerLabelColor: '#FDE047',
    };
    const style = buildNewMarkerStyle(settings);
    expect(style).toMatchObject({
      iconId: 'star',
      color: '#34A853',
      iconScale: 1.8,
      showLabel: false,
      fontFamily: 'Georgia, serif',
      fontSize: 16,
      labelColor: '#FDE047',
    });
    expect(markerStyleFromSettings(settings)).toEqual({
      iconId: 'star',
      color: '#34A853',
      scale: 1.8,
      showLabel: false,
      fontFamily: 'Georgia, serif',
      fontSize: 16,
      labelColor: '#FDE047',
    });
    expect(
      settingsPatchFromMarkerStyle({ iconId: 'hotel', color: '#A855F7', scale: 9 })
    ).toEqual({
      markerIconId: 'hotel',
      markerColor: '#A855F7',
      markerIconScale: 2.5,
    });
  });

  it('edita o marcador selecionado e limpa imagem personalizada ao trocar por modelo interno', () => {
    expect(markerStyleFromFeature(feature)).toMatchObject({
      iconId: 'pin',
      color: '#EA4335',
      scale: 1,
      showLabel: true,
      fontSize: 10,
    });
    const withCustom = applyCustomMarkerIcon(
      { ...feature.style, iconId: 'pin' },
      'https://exemplo.com/icone.png'
    );
    expect(withCustom.iconUrl).toBe('https://exemplo.com/icone.png');
    expect(withCustom.iconId).toBeUndefined();
    expect(markerStyleFromFeature({ ...feature, style: withCustom }).iconId).toBe('');

    const changed = featureStylePatchFromMarkerStyle(withCustom, {
      iconId: 'camera',
      scale: 0.5,
      showLabel: false,
      fontFamily: 'Consolas, monospace',
      fontSize: 99,
      labelColor: '#FDE047',
    });
    expect(changed.iconId).toBe('camera');
    expect(changed.iconUrl).toBeUndefined();
    expect(changed.iconRef).toBeUndefined();
    expect(changed.iconScale).toBe(0.6);
    expect(changed.showLabel).toBe(false);
    expect(changed.fontFamily).toBe('Consolas, monospace');
    expect(changed.fontSize).toBe(28);
    expect(changed.labelColor).toBe('#FDE047');

    const restored = applyCustomMarkerIcon(changed, undefined);
    expect(restored.iconUrl).toBeUndefined();
    expect(restored.iconRef).toBeUndefined();
    expect(restored.iconId).toBe('camera');
  });

  it('aplica o padrão atual a um marcador existente sem alterar sua geometria', () => {
    const settings: AppSettings = {
      ...DEFAULT_SETTINGS,
      markerIconId: 'flag',
      markerColor: '#EC4899',
      markerIconScale: 1.5,
      markerLabelFont: 'Verdana, sans-serif',
      markerLabelSize: 14,
      markerLabelColor: '#67E8F9',
      markerShowLabel: false,
    };
    const updated = applyDefaultMarkerStyle(
      {
        ...feature,
        description: 'Manter',
        style: { ...feature.style, iconUrl: 'https://exemplo.com/antigo.png', imported: true },
      },
      settings
    );
    expect(updated.coordinates).toEqual(feature.coordinates);
    expect(updated.description).toBe('Manter');
    expect(updated.style.iconUrl).toBeUndefined();
    expect(updated.style).toMatchObject({
      iconId: 'flag',
      color: '#EC4899',
      iconScale: 1.5,
      fontFamily: 'Verdana, sans-serif',
      fontSize: 14,
      labelColor: '#67E8F9',
      showLabel: false,
    });
  });
});
