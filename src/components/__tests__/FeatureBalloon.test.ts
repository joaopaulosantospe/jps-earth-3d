import { describe, expect, it } from 'vitest';
import { sanitizeBalloonHtml } from '@/components/FeatureBalloon';
import type { GeoFeature } from '@/types/geo';

const feature: GeoFeature = {
  id: 'f1',
  project_id: 'p1',
  layer_id: 'l1',
  name: '35 - S321050 - POSTE COMUM',
  feature_type: 'marker',
  coordinates: [{ lat: -7.949475, lon: -35.388084 }],
  description: '',
  style: { color: '#38BDF8', width: 10, fillOpacity: 0.28 },
  created_at: '',
  updated_at: '',
};

describe('sanitizeBalloonHtml', () => {
  it('remove scripts/handlers, preserva o HTML original e adiciona rodapé de rotas', () => {
    const raw = `<html><head><style type="text/css">.tbl td { border: 1px solid black; }</style></head>
      <body><script>alert('x')</script>
      <div class="wrapper" style="width: 400px;">
        <div><b>Código:</b></div>789212245<hr>
        <table class="tbl"><tr class="header"><th>Item</th><th>Qtd.</th></tr>
        <tr class="pr"><td onclick="evil()">LAMPADA LED 69W</td><td>1.00</td></tr></table>
        <a href="http://cenegedne.gpm.srv.br/includes/get_foto.php?f=791120092.jpg">Foto 791120092</a>
      </div></body></html>`;

    const html = sanitizeBalloonHtml(raw, feature);
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/onclick/i);
    expect(html).not.toMatch(/alert\(/i);
    expect(html).toContain('class="tbl"');
    expect(html).toContain('LAMPADA LED 69W');
    expect(html).toContain('Foto 791120092');
    expect(html).toContain('<base target="_blank">');
    expect(html).toContain('jps-balloon-footer');
    expect(html).toContain('destination=-7.949475,-35.388084');
    expect(html).toContain('origin=-7.949475,-35.388084');
  });

  it('remove URLs javascript: e não adiciona rodapé sem coordenadas', () => {
    const raw = `<b>Obs:</b> <a href="javascript:alert(1)">link</a>`;
    const html = sanitizeBalloonHtml(raw, { ...feature, coordinates: [] });
    expect(html).not.toMatch(/javascript:/i);
    expect(html).not.toContain('class="jps-balloon-footer"');
    expect(html).not.toContain('Rotas:');
  });
});
