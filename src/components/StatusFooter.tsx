import React from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Satellite } from 'lucide-react';
import type { CameraTelemetry, ImageryLoadStatus } from '@/types/geo';
import { formatAltitude, formatCoordinates } from '@/utils/geodesy';

interface StatusFooterProps {
  telemetry: CameraTelemetry;
  imageryStatus: ImageryLoadStatus;
}

export const StatusFooter: React.FC<StatusFooterProps> = ({
  telemetry,
  imageryStatus,
}) => {
  return (
    <footer className="h-8 shrink-0 bg-jps-surface border-t border-jps-border px-3 flex items-center justify-between text-[11px] font-mono text-jps-muted z-30">
      <div className="flex items-center gap-4 truncate">
        <span className="text-jps-text">
          {formatCoordinates(telemetry.lat, telemetry.lon)}
        </span>
        <span>
          Alt. Câmera:{' '}
          <strong className="text-jps-sky font-medium">
            {formatAltitude(telemetry.cameraAltitudeMeters)}
          </strong>
        </span>
        <span className="hidden md:inline">
          Elevação:{' '}
          <strong className="text-jps-text font-medium">
            {telemetry.terrainElevationMeters !== null
              ? `${Math.round(telemetry.terrainElevationMeters)} m`
              : 'Elipsoide WGS84'}
          </strong>
        </span>
        <span className="hidden lg:inline">
          Escala:{' '}
          <strong className="text-jps-cyan font-medium">
            {telemetry.scaleText}
          </strong>
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {imageryStatus.hasError ? (
          <span
            className="flex items-center gap-1 text-jps-warning"
            title={imageryStatus.lastError}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Falha parcial de rede</span>
          </span>
        ) : imageryStatus.isLoading ? (
          <span className="flex items-center gap-1 text-jps-electric">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Carregando ({imageryStatus.tilesLoading})</span>
          </span>
        ) : (
          <span className="flex items-center gap-1 text-jps-success">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Sincronizado</span>
          </span>
        )}

        <span
          className="hidden sm:flex items-center gap-1.5 text-jps-text/90 border-l border-jps-border pl-3 max-w-[320px] truncate"
          title={imageryStatus.attribution}
        >
          <Satellite className="w-3.5 h-3.5 text-jps-electric shrink-0" />
          <span className="truncate">{imageryStatus.providerName}</span>
        </span>
      </div>
    </footer>
  );
};
