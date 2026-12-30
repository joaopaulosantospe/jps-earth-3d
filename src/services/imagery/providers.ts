import * as Cesium from 'cesium';
import type { ImageryProviderId, SatelliteProviderConfig } from '@/types/geo';

export const SATELLITE_PROVIDERS: SatelliteProviderConfig[] = [
  {
    id: 'esri_world_imagery',
    name: 'ESRI World Imagery (Satélite Alta Resolução)',
    shortName: 'ESRI Satélite',
    category: 'satellite',
    attribution: 'Esri, Maxar, Earthstar Geographics, CNES/Airbus DS, GIS User Community',
    maxZoom: 19,
    resolutionNote: 'Até ~0.3m - 1m em áreas urbanas; ~15m global',
    requiresApiKey: false,
    licenseNote: 'Uso autorizado via ArcGIS Online World Imagery Tile Service',
    enabled: true,
  },
  {
    id: 'nasa_gibs_blue_marble',
    name: 'NASA GIBS Blue Marble Next Generation',
    shortName: 'NASA Blue Marble',
    category: 'satellite',
    attribution: 'NASA EOSDIS Global Imagery Browse Services (GIBS)',
    maxZoom: 8,
    resolutionNote: 'Mosaico global ~500m/pixel (baixa/média resolução para visão orbital)',
    requiresApiKey: false,
    licenseNote: 'Domínio público NASA Earthdata GIBS',
    enabled: true,
  },
  {
    id: 'nasa_gibs_historical',
    name: 'NASA GIBS MODIS Terra (Imagens Históricas)',
    shortName: 'NASA Histórico',
    category: 'satellite',
    attribution: 'NASA EOSDIS GIBS — MODIS Terra Corrected Reflectance',
    maxZoom: 9,
    resolutionNote: 'Imagens diárias de satélite desde 2000 (~250m/pixel)',
    requiresApiKey: false,
    licenseNote: 'Domínio público NASA Earthdata GIBS',
    enabled: true,
  },
  {
    id: 'osm_standard',
    name: 'OpenStreetMap Padrão (Cartográfico)',
    shortName: 'OpenStreetMap',
    category: 'cartographic',
    attribution: '© OpenStreetMap contributors (ODbL)',
    maxZoom: 19,
    resolutionNote: 'Mapa vetorial rasterizado de ruas, bairros e municípios',
    requiresApiKey: false,
    licenseNote: 'Open Database License (ODbL) — respeitar política de tiles OSM',
    enabled: true,
  },
  {
    id: 'carto_dark_matter',
    name: 'CARTO Dark Matter (Mapa Noturno)',
    shortName: 'CARTO Dark',
    category: 'cartographic',
    attribution: '© OpenStreetMap contributors, © CARTO',
    maxZoom: 19,
    resolutionNote: 'Mapa cartográfico escuro de alto contraste',
    requiresApiKey: false,
    licenseNote: 'CARTO Basemaps',
    enabled: true,
  },
  {
    id: 'cesium_ion_bing',
    name: 'Cesium Ion / Bing Maps Aerial (Requer Token)',
    shortName: 'Cesium Ion Aerial',
    category: 'satellite',
    attribution: 'Microsoft Bing Maps / Cesium Ion',
    maxZoom: 19,
    resolutionNote: 'Alta resolução global (requer chave Cesium Ion do usuário)',
    requiresApiKey: true,
    apiKeyName: 'cesiumIonToken',
    licenseNote: 'Requer conta e token próprio Cesium Ion (não incluso no código)',
    enabled: true,
  },
];

export interface ImageryAdapterResult {
  provider: Cesium.ImageryProvider;
  config: SatelliteProviderConfig;
}

export function getProviderConfig(id: ImageryProviderId): SatelliteProviderConfig {
  return (
    SATELLITE_PROVIDERS.find((p) => p.id === id) ?? SATELLITE_PROVIDERS[0]
  );
}

/**
 * Adapter factory: creates a Cesium ImageryProvider for any configured provider
 * without coupling the core 3D globe engine to a specific tile service.
 */
export async function createImageryAdapter(
  providerId: ImageryProviderId,
  cesiumIonToken?: string,
  historicalDate?: string
): Promise<ImageryAdapterResult> {
  const config = getProviderConfig(providerId);

  switch (providerId) {
    case 'esri_world_imagery': {
      const provider = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
        {
          enablePickFeatures: false,
          credit: new Cesium.Credit(config.attribution),
        }
      );
      return { provider, config };
    }

    case 'nasa_gibs_blue_marble': {
      const provider = new Cesium.UrlTemplateImageryProvider({
        url: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg',
        maximumLevel: 8,
        credit: new Cesium.Credit(config.attribution),
      });
      return { provider, config };
    }

    case 'nasa_gibs_historical': {
      const dateStr =
        historicalDate && /^\d{4}-\d{2}-\d{2}$/.test(historicalDate)
          ? historicalDate
          : new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10);
      const provider = new Cesium.UrlTemplateImageryProvider({
        url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${dateStr}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
        maximumLevel: 9,
        credit: new Cesium.Credit(`${config.attribution} (${dateStr})`),
      });
      return { provider, config };
    }

    case 'osm_standard': {
      const provider = new Cesium.OpenStreetMapImageryProvider({
        url: 'https://tile.openstreetmap.org/',
        maximumLevel: 19,
        credit: new Cesium.Credit(config.attribution),
      });
      return { provider, config };
    }

    case 'carto_dark_matter': {
      const provider = new Cesium.UrlTemplateImageryProvider({
        url: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
        maximumLevel: 19,
        credit: new Cesium.Credit(config.attribution),
      });
      return { provider, config };
    }

    case 'cesium_ion_bing': {
      const token = cesiumIonToken?.trim();
      if (!token) {
        throw new Error(
          'Token Cesium Ion não configurado. Informe sua chave em Configurações > Provedores.'
        );
      }
      Cesium.Ion.defaultAccessToken = token;
      const provider = await Cesium.IonImageryProvider.fromAssetId(2);
      return { provider, config };
    }

    default: {
      return createImageryAdapter('esri_world_imagery');
    }
  }
}
