import React from 'react';
import {
  X,
  Cpu,
  ShieldCheck,
  Satellite,
  Palette,
  Type,
  Globe2,
  Mountain,
  Sun,
  Compass,
} from 'lucide-react';
import type { AppSettings, ImageryProviderId, QualityProfile } from '@/types/geo';
import { SATELLITE_PROVIDERS } from '@/services/imagery/providers';
import { MarkerStyleControls } from '@/components/MarkerStyleControls';
import { LabelStyleControls } from '@/components/LabelStyleControls';
import {
  markerStyleFromSettings,
  settingsPatchFromMarkerStyle,
} from '@/utils/markerStyle';
import {
  labelStyleFromSettings,
  settingsPatchFromLabelStyle,
} from '@/utils/labelStyle';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  /** Voa o globo até uma coordenada (atalhos de navegação rápida). */
  onFlyToCoords: (lat: number, lon: number, alt: number) => void;
}

const PROFILES: Array<{
  id: QualityProfile;
  title: string;
  desc: string;
}> = [
  {
    id: 'economic',
    title: 'Econômico',
    desc: 'Menor consumo de GPU e bateria (resolução 0.75x, renderização sob demanda).',
  },
  {
    id: 'balanced',
    title: 'Equilibrado',
    desc: 'Padrão recomendado para exploração fluida com antialiasing FXAA.',
  },
  {
    id: 'high_performance',
    title: 'Alto Desempenho',
    desc: 'Máxima nitidez de terreno e satélite (HiDPI nativo e menor erro geométrico).',
  },
];

/** Destinos de navegação rápida (movidos da antiga seção "Explorar"). */
const CONTINENTS = [
  { name: 'América do Sul (Brasília)', lat: -15.7801, lon: -47.9292, alt: 4_500_000 },
  { name: 'América do Norte', lat: 39.8283, lon: -98.5795, alt: 5_500_000 },
  { name: 'Europa', lat: 48.8566, lon: 10.5, alt: 4_200_000 },
  { name: 'África', lat: 2.0, lon: 21.0, alt: 6_500_000 },
  { name: 'Ásia', lat: 34.0479, lon: 100.6197, alt: 7_000_000 },
  { name: 'Oceania', lat: -25.2744, lon: 133.7751, alt: 4_800_000 },
  { name: 'Cordilheira dos Andes (Aconcágua)', lat: -32.6532, lon: -70.0109, alt: 35_000 },
  { name: 'Monte Everest (Himalaia)', lat: 27.9881, lon: 86.925, alt: 28_000 },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  onFlyToCoords,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-jps-surface border border-jps-border rounded-xl shadow-panel overflow-hidden">
        <div className="px-4 py-3 border-b border-jps-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-jps-text flex items-center gap-2">
            <Cpu className="w-4 h-4 text-jps-electric" />
            Configurações — JPS EARTH 3D
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-jps-muted hover:text-jps-text p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Perfis de Qualidade */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan">
              Perfil de Qualidade Gráfica
            </h3>
            <div className="space-y-2">
              {PROFILES.map((p) => {
                const active = settings.qualityProfile === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateSettings({ qualityProfile: p.id })}
                    className={`w-full text-left p-2.5 rounded-lg border transition-all ${
                      active
                        ? 'bg-jps-electric/15 border-jps-electric text-jps-text'
                        : 'bg-jps-bg border-jps-border text-jps-muted hover:text-jps-text'
                    }`}
                  >
                    <div className="font-medium">{p.title}</div>
                    <div className="text-[11px] text-jps-muted mt-0.5">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Atmosfera & Elevação */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Satellite className="w-3.5 h-3.5" />
              Visualização e Relevo
            </h3>
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-jps-bg border border-jps-border cursor-pointer">
              <span>Atmosfera Orbital 3D</span>
              <input
                type="checkbox"
                checked={settings.showAtmosphere}
                onChange={(e) =>
                  onUpdateSettings({ showAtmosphere: e.target.checked })
                }
                className="accent-jps-electric"
              />
            </label>
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-jps-bg border border-jps-border cursor-pointer">
              <span>Consulta de Altitude SRTM (OpenTopoData)</span>
              <input
                type="checkbox"
                checked={settings.openTopoDataEnabled}
                onChange={(e) =>
                  onUpdateSettings({ openTopoDataEnabled: e.target.checked })
                }
                className="accent-jps-electric"
              />
            </label>
          </section>

          {/* Provedor de Satélite / Mapa (movido da antiga seção "Explorar") */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Globe2 className="w-3.5 h-3.5" />
              Provedor de Satélite / Mapa
            </h3>
            <div className="space-y-1.5">
              {SATELLITE_PROVIDERS.map((p) => {
                const selected = settings.activeImageryProvider === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        activeImageryProvider: p.id as ImageryProviderId,
                      })
                    }
                    className={`w-full text-left p-2 rounded-lg border transition-all ${
                      selected
                        ? 'bg-jps-electric/15 border-jps-electric text-jps-text'
                        : 'bg-jps-bg border-jps-border text-jps-muted hover:border-jps-electric/50 hover:text-jps-text'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-xs">{p.shortName}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-jps-elevated text-jps-sky">
                        Zoom {p.maxZoom}
                      </span>
                    </div>
                    <p className="text-[10px] text-jps-muted mt-0.5 line-clamp-2">
                      {p.resolutionNote}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Terreno 3D e Relevo (movido da antiga seção "Explorar") */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Mountain className="w-3.5 h-3.5" />
              Terreno 3D e Relevo
            </h3>
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-jps-bg border border-jps-border cursor-pointer">
              <span>Terreno 3D / Elevação</span>
              <input
                type="checkbox"
                checked={settings.terrainEnabled}
                onChange={(e) =>
                  onUpdateSettings({ terrainEnabled: e.target.checked })
                }
                className="accent-jps-electric"
              />
            </label>
            <div className="p-2.5 rounded-lg bg-jps-bg border border-jps-border space-y-1">
              <div className="flex justify-between text-[11px]">
                <span>Exagero Vertical</span>
                <span className="text-jps-cyan font-mono">
                  {settings.verticalExaggeration.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="3"
                step="0.1"
                value={settings.verticalExaggeration}
                onChange={(e) =>
                  onUpdateSettings({
                    verticalExaggeration: Number(e.target.value),
                  })
                }
                className="w-full accent-jps-electric"
              />
            </div>
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-jps-bg border border-jps-border cursor-pointer">
              <span>Grade Geográfica (Lat/Lon)</span>
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) =>
                  onUpdateSettings({ showGrid: e.target.checked })
                }
                className="accent-jps-electric"
              />
            </label>
          </section>

          {/* Imagens Históricas & Luz Solar (movido da antiga seção "Explorar") */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5" />
              Imagens Históricas & Luz Solar
            </h3>
            <div className="p-2.5 rounded-lg bg-jps-bg border border-jps-border space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span>Data Satélite (NASA MODIS)</span>
                {settings.activeImageryProvider !== 'nasa_gibs_historical' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        activeImageryProvider: 'nasa_gibs_historical',
                      })
                    }
                    className="text-jps-electric hover:underline"
                  >
                    Ativar
                  </button>
                )}
              </div>
              <input
                type="date"
                value={settings.historicalDate}
                max={new Date().toISOString().slice(0, 10)}
                min="2000-02-24"
                onChange={(e) =>
                  onUpdateSettings({
                    historicalDate: e.target.value,
                    activeImageryProvider: 'nasa_gibs_historical',
                  })
                }
                className="w-full h-8 px-2 rounded bg-jps-surface border border-jps-border text-xs font-mono text-jps-text focus:outline-none focus:border-jps-electric"
              />
            </div>

            <div className="p-2.5 rounded-lg bg-jps-bg border border-jps-border space-y-1">
              <label className="flex items-center justify-between cursor-pointer">
                <span>Iluminação Solar 3D</span>
                <input
                  type="checkbox"
                  checked={settings.sunLightingEnabled}
                  onChange={(e) =>
                    onUpdateSettings({
                      sunLightingEnabled: e.target.checked,
                    })
                  }
                  className="accent-jps-electric"
                />
              </label>
              {settings.sunLightingEnabled && (
                <div className="pt-1 space-y-1">
                  <div className="flex justify-between text-[10px] font-mono text-jps-sky">
                    <span>Hora Solar (UTC)</span>
                    <span>
                      {String(Math.floor(settings.sunHourUtc)).padStart(2, '0')}:00 UTC
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="23.5"
                    step="0.5"
                    value={settings.sunHourUtc}
                    onChange={(e) =>
                      onUpdateSettings({ sunHourUtc: Number(e.target.value) })
                    }
                    className="w-full accent-jps-electric"
                  />
                </div>
              )}
            </div>
          </section>

          {/* Marcadores: modelo, cor, tamanho e fonte */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              Marcadores — Modelo e Fonte Padrão
            </h3>
            <p className="text-[11px] leading-relaxed text-jps-muted">
              Escolha o modelo de marcador, a cor, o tamanho e a fonte do rótulo usados ao
              criar novos marcadores (estilo Google Earth). Para alterar um marcador já
              existente, selecione-o no globo e edite no Inspetor Geográfico ou na
              Biblioteca de Marcadores.
            </p>
            <MarkerStyleControls
              value={markerStyleFromSettings(settings)}
              onChange={(patch) =>
                onUpdateSettings(settingsPatchFromMarkerStyle(patch))
              }
              labelPreview="Rótulo do marcador"
            />
          </section>

          {/* Rótulos independentes: fonte e cor padrão */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Type className="w-3.5 h-3.5" />
              Rótulos — Fonte e Cor Padrão
            </h3>
            <p className="text-[11px] leading-relaxed text-jps-muted">
              Defina a fonte, o tamanho e a cor dos rótulos de texto inseridos diretamente
              no globo com a ferramenta Rótulo. Cada rótulo pode ser ajustado
              individualmente no Inspetor Geográfico.
            </p>
            <LabelStyleControls
              value={labelStyleFromSettings(settings)}
              onChange={(patch) =>
                onUpdateSettings(settingsPatchFromLabelStyle(patch))
              }
              previewText="Exemplo de rótulo no globo"
            />
          </section>

          {/* Credenciais Opcionais */}
          <section className="space-y-2 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Chave Cesium Ion (Opcional)
            </h3>
            <p className="text-[11px] text-jps-muted leading-relaxed">
              Os provedores ESRI World Imagery, NASA GIBS, OpenStreetMap e CARTO
              funcionam gratuitamente sem chave. Caso possua uma conta Cesium Ion
              (plano gratuito ou comercial), informe seu token abaixo para habilitar
              terreno mundial Cesium World Terrain e Bing Aerial. O token é salvo
              apenas no banco SQLite local.
            </p>
            <input
              type="password"
              value={settings.cesiumIonToken}
              onChange={(e) =>
                onUpdateSettings({ cesiumIonToken: e.target.value })
              }
              placeholder="Cole seu Cesium Ion Access Token (opcional)..."
              className="w-full h-9 px-3 rounded-lg bg-jps-bg border border-jps-border text-xs font-mono focus:outline-none focus:border-jps-electric"
            />
          </section>

          {/* Navegação Rápida (movida da antiga seção "Explorar") */}
          <section className="space-y-1.5 pt-3 border-t border-jps-border">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-jps-cyan flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Navegação Rápida
            </h3>
            <div className="grid grid-cols-2 gap-1.5">
              {CONTINENTS.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => onFlyToCoords(c.lat, c.lon, c.alt)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-jps-bg hover:bg-jps-elevated border border-jps-border hover:border-jps-electric/50 text-left text-jps-text transition-colors"
                >
                  <Globe2 className="w-3.5 h-3.5 text-jps-electric shrink-0" />
                  <span className="truncate text-[11px]">{c.name}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="px-4 py-3 border-t border-jps-border flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-jps-electric hover:bg-jps-electricHover text-white text-xs font-medium"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
