import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import {
  exportFeaturesToGeoJSON,
  exportFeaturesToKML,
  exportFeaturesToKMZBase64,
  parseGeoJSON,
  parseGPX,
  parseKML,
  parseKMZBase64,
  parseKMZBuffer,
} from '@/utils/geoFormats';

describe('geoFormats import/export', () => {
  it('parses and exports GeoJSON round-trip', () => {
    const sample = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Ponto Teste' },
          geometry: { type: 'Point', coordinates: [-47.9292, -15.7801] },
        },
        {
          type: 'Feature',
          properties: { name: 'Área Teste' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-47.93, -15.78],
                [-47.92, -15.78],
                [-47.92, -15.77],
                [-47.93, -15.77],
              ],
            ],
          },
        },
      ],
    });

    const parsed = parseGeoJSON(sample, 'p1', 'l1');
    expect(parsed).toHaveLength(2);
    expect(parsed[0].feature_type).toBe('marker');
    expect(parsed[1].feature_type).toBe('polygon');
    expect(parsed[1].metrics?.areaSqMeters).toBeGreaterThan(0);

    const exported = exportFeaturesToGeoJSON(parsed);
    const reparsed = parseGeoJSON(exported, 'p1', 'l1');
    expect(reparsed).toHaveLength(2);
  });

  it('parses and exports KML and KMZ round-trip', async () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
    <kml xmlns="http://www.opengis.net/kml/2.2">
      <Document>
        <Placemark>
          <name>Torre</name>
          <Point><coordinates>-46.6333,-23.5505,760</coordinates></Point>
        </Placemark>
        <Placemark>
          <name>Rota</name>
          <LineString><coordinates>-46.63,-23.55 -46.64,-23.56</coordinates></LineString>
        </Placemark>
      </Document>
    </kml>`;

    const parsed = parseKML(kml, 'p1', 'l1');
    expect(parsed).toHaveLength(2);
    expect(parsed[0].name).toBe('Torre');
    expect(parsed[1].metrics?.distanceMeters).toBeGreaterThan(0);

    const exportedKml = exportFeaturesToKML(parsed, 'Teste');
    expect(exportedKml).toContain('<Placemark>');

    const kmzB64 = await exportFeaturesToKMZBase64(parsed, 'Teste');
    const fromKmz = await parseKMZBase64(kmzB64, 'p1', 'l1');
    expect(fromKmz).toHaveLength(2);
  });

  it('mantém rótulos independentes no round-trip GeoJSON e KML', () => {
    const label = {
      id: 'label-1',
      project_id: 'p1',
      layer_id: 'l1',
      name: 'Praça Central',
      feature_type: 'label' as const,
      coordinates: [{ lat: -15.78, lon: -47.92 }],
      description: 'Rótulo de teste',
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

    const geoJson = exportFeaturesToGeoJSON([label]);
    const parsed = parseGeoJSON(geoJson, 'p1', 'l1');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].feature_type).toBe('label');
    expect(parsed[0].name).toBe('Praça Central');
    expect(parsed[0].style).toMatchObject({
      fontFamily: 'Georgia, serif',
      fontSize: 24,
      labelColor: '#FDE047',
      showLabel: true,
    });

    const kml = exportFeaturesToKML([label], 'Teste');
    expect(kml).toContain('<Point>');
    expect(kml).toContain('<name>Praça Central</name>');
  });

  it('parses GPX waypoints and tracks', () => {
    const gpx = `<?xml version="1.0" encoding="UTF-8"?>
    <gpx version="1.1">
      <wpt lat="-15.78" lon="-47.92"><name>Inicio</name><ele>1100</ele></wpt>
      <trk><name>Trilha</name><trkseg>
        <trkpt lat="-15.78" lon="-47.92"></trkpt>
        <trkpt lat="-15.79" lon="-47.93"></trkpt>
      </trkseg></trk>
    </gpx>`;
    const parsed = parseGPX(gpx, 'p1', 'l1');
    expect(parsed).toHaveLength(2);
    expect(parsed[1].feature_type).toBe('route');
  });

  it('parses real-world KML with BOM, unescaped &, MultiGeometry, and gx:Track', () => {
    const kml = `\uFEFF  <?xml version="1.0" encoding="UTF-8"?>
    <kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
      <Document>
        <Placemark>
          <name>Ponte A & B</name>
          <MultiGeometry>
            <Point><coordinates>-47.92,-15.78,1000</coordinates></Point>
            <Point><coordinates>-47.91,-15.77,1005</coordinates></Point>
          </MultiGeometry>
        </Placemark>
        <Placemark>
          <name>Trilha GX</name>
          <gx:Track>
            <gx:coord>-47.92 -15.78 1000</gx:coord>
            <gx:coord>-47.91 -15.77 1010</gx:coord>
          </gx:Track>
        </Placemark>
      </Document>
    </kml>`;

    const parsed = parseKML(kml, 'p1', 'l1');
    expect(parsed).toHaveLength(3);
    expect(parsed[0].name).toBe('Ponte A & B (1)');
    expect(parsed[1].name).toBe('Ponte A & B (2)');
    expect(parsed[2].feature_type).toBe('route');
  });

  it('preserva estilos, cores KML (aabbggrr), rótulos e pastas do original', () => {
    const kml = `<?xml version="1.0" encoding="UTF-8"?>
    <kml xmlns="http://www.opengis.net/kml/2.2">
      <Document>
        <Style id="linhaLaranja"><LineStyle><color>ff3399FF</color><width>7</width><gx:outerColor xmlns:gx="http://www.google.com/kml/ext/2.2">7f3399FF</gx:outerColor><gx:outerWidth xmlns:gx="http://www.google.com/kml/ext/2.2">0.5</gx:outerWidth></LineStyle></Style>
        <Style id="rotulo"><LabelStyle><scale>0.6</scale><color>ff00FF00</color></LabelStyle></Style>
        <StyleMap id="mapaRede">
          <Pair><key>normal</key><styleUrl>#linhaLaranja</styleUrl></Pair>
          <Pair><key>highlight</key><styleUrl>#linhaLaranja</styleUrl></Pair>
        </StyleMap>
        <Folder>
          <name>Chave: G43725</name>
          <Placemark>
            <name>Poste 1</name>
            <styleUrl>#rotulo</styleUrl>
            <Point><coordinates>-35.407366,-7.858346</coordinates></Point>
            <Style><IconStyle><Icon><href>icon_1.png</href></Icon><scale>1.5</scale></IconStyle></Style>
          </Placemark>
          <Placemark>
            <name>Rede</name>
            <styleUrl>#mapaRede</styleUrl>
            <LineString><coordinates>-35.40,-7.85 -35.41,-7.86</coordinates></LineString>
          </Placemark>
        </Folder>
      </Document>
    </kml>`;

    const parsed = parseKML(kml, 'p1', 'l1');
    expect(parsed).toHaveLength(2);

    const point = parsed.find((f) => f.feature_type === 'marker')!;
    expect(point.folder).toBe('Chave: G43725');
    expect(point.style.imported).toBe(true);
    expect(point.style.labelScale).toBe(0.6);
    expect(point.style.labelColor).toBe('#00FF00');
    expect(point.style.showLabel).toBe(true);
    expect(point.style.iconScale).toBe(1.5);
    expect(point.style.iconUrl).toBeUndefined(); // sem recurso KMZ disponível
    expect(point.description).toBeUndefined();

    const line = parsed.find((f) => f.feature_type === 'line')!;
    expect(line.folder).toBe('Chave: G43725');
    expect(line.style.color).toBe('#FF9933'); // KML aabbggrr: ff 33 99 FF -> RGB FF9933
    expect(line.style.width).toBe(7);
    expect(line.style.lineOpacity).toBe(1);
    expect(line.style.lineOutlineColor).toBe('rgba(255, 153, 51, 0.498)');
    expect(line.style.lineOutlineWidth).toBe(0.5);
  });

  it('resolve ícones padrão do Google Earth offline via StyleMap', () => {
    const kml = `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
      <StyleMap id="m_ylw-pushpin">
        <Pair><key>normal</key><styleUrl>#ylw-pushpin</styleUrl></Pair>
        <Pair><key>highlight</key><styleUrl>#ylw-pushpin</styleUrl></Pair>
      </StyleMap>
      <Style id="ylw-pushpin">
        <IconStyle>
          <Icon><href>http://maps.google.com/mapfiles/kml/pushpin/ylw-pushpin.png</href></Icon>
          <hotSpot x="0.5" y="1" xunits="fraction" yunits="fraction"/>
        </IconStyle>
      </Style>
      <Placemark>
        <name>Pin</name>
        <styleUrl>#m_ylw-pushpin</styleUrl>
        <Point><coordinates>-35.4,-7.85</coordinates></Point>
      </Placemark>
    </Document></kml>`;

    const parsed = parseKML(kml, 'p1', 'l1');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].style.iconUrl).toContain('data:image/svg+xml');
    expect(parsed[0].style.iconHotSpotY).toBe(1);
  });

  it('extrai ícones embutidos do KMZ (inclusive em subpasta)', async () => {
    const zip = new JSZip();
    const iconBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
    zip.file('files/icon_2.png', iconBytes);
    zip.file(
      'doc.kml',
      `<?xml version="1.0" encoding="UTF-8"?>
      <kml xmlns="http://www.opengis.net/kml/2.2"><Document>
        <Style id="lampada">
          <IconStyle>
            <Icon><href>files/icon_2.png</href></Icon>
            <scale>1.2</scale>
            <hotSpot x="0.5" y="1" xunits="fraction" yunits="fraction"/>
          </IconStyle>
        </Style>
        <Placemark>
          <name>Lâmpada</name>
          <styleUrl>#lampada</styleUrl>
          <Point><coordinates>-35.4,-7.85</coordinates></Point>
          <description><![CDATA[<b>Potência:</b> 200 W]]></description>
        </Placemark>
      </Document></kml>`
    );
    const buffer = await zip.generateAsync({ type: 'uint8array' });
    const parsed = await parseKMZBuffer(buffer, 'p1', 'l1');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].style.iconUrl).toBe(
      'data:image/png;base64,iVBORw0KGgoBAgME'
    );
    expect(parsed[0].style.iconScale).toBe(1.2);
    expect(parsed[0].style.iconHotSpotY).toBe(1);
    expect(parsed[0].description).toContain('<b>Potência:</b> 200 W');
  });
});
