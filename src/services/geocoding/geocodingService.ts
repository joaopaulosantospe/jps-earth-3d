import type { GeocodingResult } from '@/types/geo';
import { parseCoordinatesInput } from '@/utils/geodesy';

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
  boundingbox?: [string, string, string, string];
}

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
}

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';

export async function searchGeographic(
  rawQuery: string,
  signal?: AbortSignal
): Promise<GeocodingResult[]> {
  const query = rawQuery.trim();
  if (!query) return [];

  // 1. Direct coordinate parsing (decimal or DMS)
  const parsedCoords = parseCoordinatesInput(query);
  if (parsedCoords) {
    return [
      {
        id: `coord-${parsedCoords.lat}-${parsedCoords.lon}`,
        displayName: `Coordenadas: ${parsedCoords.lat.toFixed(6)}, ${parsedCoords.lon.toFixed(6)}`,
        shortName: `${parsedCoords.lat.toFixed(4)}°, ${parsedCoords.lon.toFixed(4)}°`,
        lat: parsedCoords.lat,
        lon: parsedCoords.lon,
        category: 'Coordenadas',
        type: 'point',
        source: 'coordinates',
      },
    ];
  }

  // 2. Brazilian CEP lookup (00000-000 or 00000000)
  const cepClean = query.replace(/\D/g, '');
  let nominatimQuery = query;
  let cepPrefix: string | null = null;

  if (/^\d{8}$/.test(cepClean) && /^[\d\s-]+$/.test(query)) {
    try {
      const viaRes = await fetch(`https://viacep.com.br/ws/${cepClean}/json/`, {
        signal,
      });
      if (viaRes.ok) {
        const viaData = (await viaRes.json()) as ViaCepResponse;
        if (!viaData.erro && viaData.localidade) {
          const parts = [
            viaData.logradouro,
            viaData.bairro,
            viaData.localidade,
            viaData.uf,
            'Brasil',
          ].filter(Boolean);
          nominatimQuery = parts.join(', ');
          cepPrefix = `CEP ${viaData.cep ?? cepClean}`;
        }
      }
    } catch {
      // Fallback to Nominatim postalcode query
      nominatimQuery = query;
    }
  }

  // 3. OpenStreetMap Nominatim Geocoding
  const params = new URLSearchParams({
    q: nominatimQuery,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '8',
    'accept-language': 'pt-BR,pt,en',
  });

  const response = await fetch(`${NOMINATIM_ENDPOINT}?${params.toString()}`, {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Falha na pesquisa geográfica (HTTP ${response.status})`);
  }

  const data = (await response.json()) as NominatimItem[];
  return data.map((item) => {
    const lat = Number(item.lat);
    const lon = Number(item.lon);
    const firstPart = item.display_name.split(',')[0]?.trim() || item.display_name;
    const bbox = item.boundingbox
      ? ([
          Number(item.boundingbox[0]),
          Number(item.boundingbox[1]),
          Number(item.boundingbox[2]),
          Number(item.boundingbox[3]),
        ] as [number, number, number, number])
      : undefined;

    return {
      id: String(item.place_id),
      displayName: cepPrefix ? `${cepPrefix} — ${item.display_name}` : item.display_name,
      shortName: cepPrefix ? `${cepPrefix} (${firstPart})` : firstPart,
      lat,
      lon,
      category: item.category ?? 'local',
      type: item.type ?? 'place',
      boundingBox: bbox,
      source: cepPrefix ? 'viacep' : 'nominatim',
    };
  });
}
