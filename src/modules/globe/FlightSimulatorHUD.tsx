import React from 'react';
import { Plane, X } from 'lucide-react';

export interface FlightTelemetry {
  speedKnots: number;
  altitudeMeters: number;
  headingDeg: number;
  pitchDeg: number;
  rollDeg: number;
  throttlePct: number;
}

interface FlightSimulatorHUDProps {
  telemetry: FlightTelemetry;
  onExit: () => void;
}

export const FlightSimulatorHUD: React.FC<FlightSimulatorHUDProps> = ({
  telemetry,
  onExit,
}) => {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top HUD */}
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto jps-panel-glass border border-jps-electric/60 rounded-lg px-3 py-2 text-xs font-mono space-y-0.5 shadow-panel">
          <div className="flex items-center gap-2 text-jps-cyan font-sans font-semibold">
            <Plane className="w-4 h-4 text-jps-electric" />
            <span>Simulador de Voo — JPS EARTH 3D</span>
          </div>
          <div className="text-[11px] text-jps-muted font-sans">
            Setas / WASD: Arfagem e Inclinação | Q/E ou PgUp/PgDn: Potência | Esc: Sair
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="pointer-events-auto px-3 py-1.5 rounded-lg bg-jps-danger/80 hover:bg-jps-danger text-white text-xs font-medium flex items-center gap-1.5 shadow-panel"
        >
          <X className="w-3.5 h-3.5" />
          <span>Encerrar Voo</span>
        </button>
      </div>

      {/* Center Artificial Horizon */}
      <div className="flex items-center justify-center">
        <div className="w-44 h-44 rounded-full border border-jps-cyan/40 flex items-center justify-center relative">
          <div
            className="w-28 h-0.5 bg-jps-electric/80 transition-transform duration-75"
            style={{
              transform: `translateY(${Math.max(-40, Math.min(40, telemetry.pitchDeg * 1.2))}px) rotate(${-telemetry.rollDeg}deg)`,
            }}
          />
          <div className="w-2 h-2 rounded-full border border-jps-cyan absolute" />
        </div>
      </div>

      {/* Bottom Flight Instruments */}
      <div className="flex items-end justify-center gap-4">
        <div className="jps-panel-glass border border-jps-border rounded-lg px-4 py-2 font-mono text-xs flex items-center gap-6 shadow-panel">
          <div>
            <div className="text-[10px] text-jps-muted">VELOCIDADE</div>
            <div className="text-sm text-jps-cyan font-semibold">
              {Math.round(telemetry.speedKnots)} kt
            </div>
          </div>
          <div>
            <div className="text-[10px] text-jps-muted">ALTITUDE</div>
            <div className="text-sm text-jps-text font-semibold">
              {Math.round(telemetry.altitudeMeters)} m
            </div>
          </div>
          <div>
            <div className="text-[10px] text-jps-muted">PROA</div>
            <div className="text-sm text-jps-sky font-semibold">
              {String(Math.round(telemetry.headingDeg)).padStart(3, '0')}°
            </div>
          </div>
          <div>
            <div className="text-[10px] text-jps-muted">POTÊNCIA</div>
            <div className="text-sm text-jps-electric font-semibold">
              {Math.round(telemetry.throttlePct)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
