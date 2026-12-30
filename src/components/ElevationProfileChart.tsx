import React, { useState } from 'react';
import type { ElevationProfilePoint } from '@/services/elevation/elevationService';
import { formatDistance } from '@/utils/geodesy';

interface ElevationProfileChartProps {
  points: ElevationProfilePoint[];
}

export const ElevationProfileChart: React.FC<ElevationProfileChartProps> = ({
  points,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (points.length < 2) return null;

  const elevations = points.map((p) => p.elevationMeters);
  const minEle = Math.min(...elevations);
  const maxEle = Math.max(...elevations);
  const span = Math.max(10, maxEle - minEle);
  const totalDist = points[points.length - 1].distanceMeters;

  let gain = 0;
  for (let i = 1; i < points.length; i++) {
    const diff = points[i].elevationMeters - points[i - 1].elevationMeters;
    if (diff > 0) gain += diff;
  }

  const width = 240;
  const height = 90;
  const pad = 6;

  const svgPoints = points
    .map((p, i) => {
      const x = pad + (i / (points.length - 1)) * (width - pad * 2);
      const y =
        height - pad - ((p.elevationMeters - minEle) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPath = `M ${pad},${height - pad} L ${svgPoints
    .split(' ')
    .join(' L ')} L ${width - pad},${height - pad} Z`;

  const hovered = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="p-2 rounded-lg bg-jps-surface border border-jps-border space-y-2">
      <div className="flex items-center justify-between text-[10px] font-mono text-jps-muted">
        <span>Mín: {Math.round(minEle)}m</span>
        <span>Máx: {Math.round(maxEle)}m</span>
        <span className="text-jps-cyan">+{Math.round(gain)}m</span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.min(
            1,
            Math.max(0, (e.clientX - rect.left) / rect.width)
          );
          setHoverIdx(Math.round(ratio * (points.length - 1)));
        }}
      >
        <defs>
          <linearGradient id="eleFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00A3FF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#00A3FF" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#eleFill)" />
        <polyline
          fill="none"
          stroke="#5CE1E6"
          strokeWidth="2"
          points={svgPoints}
        />
        {hoverIdx !== null && (
          <circle
            cx={pad + (hoverIdx / (points.length - 1)) * (width - pad * 2)}
            cy={
              height -
              pad -
              ((points[hoverIdx].elevationMeters - minEle) / span) *
                (height - pad * 2)
            }
            r="3.5"
            fill="#E6F0FF"
            stroke="#00A3FF"
            strokeWidth="1.5"
          />
        )}
      </svg>

      <div className="text-[10px] font-mono text-jps-sky flex justify-between">
        <span>
          {hovered
            ? `Dist: ${formatDistance(hovered.distanceMeters)}`
            : `Total: ${formatDistance(totalDist)}`}
        </span>
        <span>
          {hovered ? `Alt: ${Math.round(hovered.elevationMeters)} m` : 'SRTM 90m'}
        </span>
      </div>
    </div>
  );
};
