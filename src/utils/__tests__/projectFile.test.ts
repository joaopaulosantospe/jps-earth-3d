import { describe, expect, it } from 'vitest';
import {
  buildProjectFile,
  collectReferencedAssets,
  ensureProjectFileExtension,
  parseProjectFile,
  PROJECT_FILE_FORMAT,
  PROJECT_FILE_VERSION,
  serializeProjectFile,
  suggestProjectFileName,
} from '@/utils/projectFile';
import type { GeoFeature, LayerItem } from '@/types/geo';

const layer: LayerItem = {
  id: 'layer-1',
  project_id: 'proj-1',
  name: 'Anotações e Medições',
  layer_type: 'vector',
  visible: true,
  opacity: 1,
  source_format: null,
  created_at: '2026-12-30T10:00:00.000Z',
};

const feature: GeoFeature = {
  id: 'feat-1',
  project_id: 'proj-1',
  layer_id: 'layer-1',
  name: 'Marcador #1',
  feature_type: 'marker',
  coordinates: [{ lat: -15.78, lon: -47.93, alt: 1200 }],
  style: {
    color: '#2563EB',
    width: 2,
    fillOpacity: 0.4,
    iconRef: 'asset-1',
  },
  metrics: { pointCount: 1 },
  description: 'Ponto de interesse',
  created_at: '2026-12-30T10:01:00.000Z',
  updated_at: '2026-12-30T10:02:00.000Z',
};

describe('projectFile — arquivo de projeto .jpsproj', () => {
  it('serializa e lê de volta um projeto (round-trip)', () => {
    const text = serializeProjectFile({
      project: { name: 'Projeto Amazônia', description: 'Estudo de campo' },
      layers: [layer],
      features: [feature],
      assetUrls: {
        'asset-1': 'data:image/png;base64,AAA',
        'asset-unused': 'data:image/png;base64,BBB',
      },
      savedAt: '2026-12-30T12:00:00.000Z',
    });

    const parsed = parseProjectFile(text);
    expect(parsed.format).toBe(PROJECT_FILE_FORMAT);
    expect(parsed.version).toBe(PROJECT_FILE_VERSION);
    expect(parsed.savedAt).toBe('2026-12-30T12:00:00.000Z');
    expect(parsed.project).toEqual({
      name: 'Projeto Amazônia',
      description: 'Estudo de campo',
    });
    expect(parsed.layers).toEqual([layer]);
    expect(parsed.features).toEqual([feature]);
    // Apenas o asset referenciado por iconRef é embutido no arquivo.
    expect(parsed.assets).toEqual({ 'asset-1': 'data:image/png;base64,AAA' });
  });

  it('usa nome padrão e descrição nula quando ausentes', () => {
    const file = buildProjectFile({
      project: { name: '   ' },
      layers: [],
      features: [],
      savedAt: '2026-12-30T12:00:00.000Z',
    });
    expect(file.project.name).toBe('Projeto sem título');
    expect(file.project.description).toBeNull();
    expect(file.assets).toEqual({});
  });

  it('embute somente os assets realmente referenciados pelas feições', () => {
    const assets = collectReferencedAssets(
      [
        feature,
        { ...feature, id: 'feat-2', style: { ...feature.style, iconRef: 'asset-2' } },
        { ...feature, id: 'feat-3', style: { color: '#000', width: 1, fillOpacity: 1 } },
      ],
      {
        'asset-1': 'data:image/png;base64,AAA',
        'asset-2': 'data:image/png;base64,BBB',
        'asset-3': 'data:image/png;base64,CCC',
      }
    );
    expect(assets).toEqual({
      'asset-1': 'data:image/png;base64,AAA',
      'asset-2': 'data:image/png;base64,BBB',
    });
  });

  it('rejeita conteúdo que não é JSON ou não é um projeto JPS EARTH 3D', () => {
    expect(() => parseProjectFile('não é json')).toThrow(/JSON válido/);
    expect(() => parseProjectFile('[]')).toThrow(/estrutura inesperada/);
    expect(() =>
      parseProjectFile(JSON.stringify({ format: 'outro-formato', version: 1 }))
    ).toThrow(/não é um projeto do JPS EARTH 3D/);
  });

  it('rejeita arquivo de versão mais nova com mensagem orientando a atualizar', () => {
    const newer = JSON.stringify({
      format: PROJECT_FILE_FORMAT,
      version: PROJECT_FILE_VERSION + 1,
      project: { name: 'Futuro' },
      layers: [],
      features: [],
    });
    expect(() => parseProjectFile(newer)).toThrow(/versão mais recente/);
  });

  it('valida campos obrigatórios e coordenadas', () => {
    const base = {
      format: PROJECT_FILE_FORMAT,
      version: 1,
      project: { name: 'Projeto' },
      layers: [],
      features: [],
    };
    expect(() =>
      parseProjectFile(JSON.stringify({ ...base, project: { name: '  ' } }))
    ).toThrow(/nome do projeto ausente/);
    expect(() => parseProjectFile(JSON.stringify({ ...base, layers: 'x' }))).toThrow(
      /lista de camadas ausente/
    );
    expect(() =>
      parseProjectFile(
        JSON.stringify({
          ...base,
          features: [
            {
              id: 'f1',
              name: 'Ponto',
              feature_type: 'marker',
              coordinates: [{ lat: 'x', lon: 1 }],
              style: {},
            },
          ],
        })
      )
    ).toThrow(/coordenada #1 do elemento #1 é inválida/);
    expect(() =>
      parseProjectFile(
        JSON.stringify({
          ...base,
          features: [
            {
              id: 'f1',
              name: 'Ponto',
              feature_type: 'desconhecido',
              coordinates: [],
              style: {},
            },
          ],
        })
      )
    ).toThrow(/tipo desconhecido/);
  });

  it('normaliza camadas e estilos com valores padrão seguros', () => {
    const parsed = parseProjectFile(
      JSON.stringify({
        format: PROJECT_FILE_FORMAT,
        version: 1,
        project: { name: 'Projeto' },
        layers: [
          { id: 'l1', name: 'Camada', opacity: 4, visible: false },
          { id: 'l2', name: 'Outra', opacity: -1 },
        ],
        features: [
          {
            id: 'f1',
            name: 'Linha',
            feature_type: 'line',
            layer_id: 'l1',
            coordinates: [
              { lat: 0, lon: 0 },
              { lat: 1, lon: 1 },
            ],
          },
        ],
      })
    );
    expect(parsed.layers[0]).toMatchObject({
      id: 'l1',
      layer_type: 'vector',
      visible: false,
      opacity: 1,
      source_format: null,
    });
    expect(parsed.layers[1]).toMatchObject({ visible: true, opacity: 0 });
    expect(parsed.features[0].style).toEqual({
      color: '#38BDF8',
      width: 3,
      fillOpacity: 0.28,
    });
  });

  it('sugere nomes de arquivo válidos e garante a extensão .jpsproj', () => {
    expect(suggestProjectFileName('Projeto: Amazônia / 2026?')).toBe(
      'Projeto Amazônia 2026.jpsproj'
    );
    expect(suggestProjectFileName('Meu Projeto.JPSPROJ')).toBe('Meu Projeto.JPSPROJ');
    expect(suggestProjectFileName('   ')).toBe('jps-earth-3d-projeto.jpsproj');
    expect(ensureProjectFileExtension('C:\\dados\\projeto')).toBe(
      'C:\\dados\\projeto.jpsproj'
    );
    expect(ensureProjectFileExtension('')).toBe('projeto.jpsproj');
  });
});
