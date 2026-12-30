import React, { useState } from 'react';
import {
  Crosshair,
  ExternalLink,
  LocateFixed,
  Navigation,
  Route,
  X,
} from 'lucide-react';
import { searchGeographic } from '@/services/geocoding/geocodingService';
import type { CoordPoint } from '@/types/geo';

export interface RouteRequest {
  mode: 'to' | 'from';
  lat: number;
  lon: number;
  label: string;
}

interface RoutePlannerModalProps {
  request: RouteRequest | null;
  cameraCenter: { lat: number; lon: number };
  onClose: () => void;
  onRouteCalculated: (name: string, coords: CoordPoint[], summary: string) => void;
}

export const RoutePlannerModal: React.FC<RoutePlannerModalProps> = ({
  request,
  cameraCenter,
  onClose,
  onRouteCalculated,
}) => {
  const [otherQuery, setOtherQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!request) return null;

  const isTo = request.mode === 'to';
  const anchorLabel = `${request.label} (${request.lat.toFixed(5)}, ${request.lon.toFixed(5)})`;

  const calculateWithCoords = async (otherLat: number, otherLon: number, otherName: string) => {
    setLoading(true);
    setError(null);
    try {
      const origin = isTo
        ? { lat: otherLat, lon: otherLon, name: otherName }
        : { lat: request.lat, lon: request.lon, name: request.label };
      const dest = isTo
        ? { lat: request.lat, lon: request.lon, name: request.label }
        : { lat: otherLat, lon: otherLon, name: otherName };

      const url = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${dest.lon},${dest.lat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Serviço de rotas indisponível (HTTP ${res.status})`);
      const data = (await res.json()) as {
        code?: string;
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates?: Array<[number, number]> };
        }>;
      };
      const route = data.routes?.[0];
      const rawCoords = route?.geometry?.coordinates;
      if (!route || !rawCoords || rawCoords.length < 2) {
        throw new Error('Nenhuma rota rodoviária encontrada entre os pontos.');
      }

      const coords: CoordPoint[] = rawCoords.map(([lon, lat]) => ({ lon, lat }));
      const km = (route.distance / 1000).toFixed(2);
      const mins = Math.round(route.duration / 60);
      const summary = `${km} km (~${mins} min)`;
      onRouteCalculated(`Rota: ${origin.name} → ${dest.name}`, coords, summary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao calcular rota.');
    } finally {
      setLoading(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocalização não suportada neste ambiente.');
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        void calculateWithCoords(
          pos.coords.latitude,
          pos.coords.longitude,
          'Minha Localização'
        );
      },
      (geoErr) => {
        setLocating(false);
        setError(
          geoErr.code === geoErr.PERMISSION_DENIED
            ? 'Permissão de localização negada pelo sistema. Verifique a privacidade do Windows ou informe o endereço manualmente.'
            : 'Não foi possível obter a localização atual. Tente informar o endereço ou usar o Centro do Globo.'
        );
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otherQuery.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const results = await searchGeographic(otherQuery);
      if (results.length === 0) {
        throw new Error('Local não encontrado para a origem/destino informado.');
      }
      await calculateWithCoords(results[0].lat, results[0].lon, results[0].shortName);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar endereço.');
      setLoading(false);
    }
  };

  const externalMapsUrl = isTo
    ? `https://www.google.com/maps/dir/?api=1&destination=${request.lat.toFixed(6)},${request.lon.toFixed(6)}`
    : `https://www.google.com/maps/dir/?api=1&origin=${request.lat.toFixed(6)},${request.lon.toFixed(6)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden">
        <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-jps-text flex items-center gap-2">
            <Route className="w-4 h-4 text-jps-electric" />
            <span>{isTo ? 'Rota: Até aqui' : 'Rota: Daqui'}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-jps-muted hover:text-jps-text p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          <div className="p-2.5 rounded-lg bg-jps-bg border border-jps-border space-y-1">
            <div className="text-[10px] uppercase text-jps-muted">
              {isTo ? 'Destino selecionado' : 'Origem selecionada'}
            </div>
            <div className="font-medium text-jps-cyan truncate">{anchorLabel}</div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] text-jps-muted block">
              {isTo
                ? 'Informe a Origem (endereço, CEP ou lat, lon)'
                : 'Informe o Destino (endereço, CEP ou lat, lon)'}
            </label>
            <input
              type="text"
              value={otherQuery}
              onChange={(e) => setOtherQuery(e.target.value)}
              placeholder="Ex: Av. Paulista, São Paulo ou -23.56, -46.65"
              className="w-full h-9 px-3 rounded-lg bg-jps-bg border border-jps-border text-xs text-jps-text focus:outline-none focus:border-jps-electric"
              autoFocus
            />
          </div>

          {error && (
            <div className="p-2 rounded bg-jps-danger/20 border border-jps-danger/50 text-jps-text">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              disabled={loading || locating}
              onClick={handleUseCurrentLocation}
              className="py-2 px-3 rounded-lg bg-jps-electric hover:bg-jps-electricHover text-white font-medium flex items-center justify-center gap-1.5 disabled:opacity-50"
              title="Usar localização GPS/rede atual do dispositivo"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{locating ? 'Localizando...' : 'Localização Atual'}</span>
            </button>

            <button
              type="button"
              disabled={loading || locating}
              onClick={() =>
                calculateWithCoords(
                  cameraCenter.lat,
                  cameraCenter.lon,
                  'Centro do Globo'
                )
              }
              className="py-2 px-3 rounded-lg bg-jps-elevated hover:bg-jps-electric/20 border border-jps-border text-jps-text flex items-center justify-center gap-1.5 disabled:opacity-50"
              title="Usar centro atual do globo"
            >
              <Crosshair className="w-3.5 h-3.5 text-jps-cyan" />
              <span>Centro do Globo</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={loading || locating || !otherQuery.trim()}
            className="w-full py-2 px-3 rounded-lg bg-jps-elevated hover:bg-jps-electric/20 border border-jps-electric/50 text-jps-cyan font-medium flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{loading ? 'Calculando rota...' : 'Traçar Rota pelo Endereço'}</span>
          </button>

          <div className="pt-2 border-t border-jps-border flex justify-between items-center">
            <span className="text-[10px] text-jps-muted">Motor de rotas: OSRM</span>
            <a
              href={externalMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-jps-sky hover:underline flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Abrir no Google Maps</span>
            </a>
          </div>
        </form>
      </div>
    </div>
  );
};
