import React from 'react';
import { Palette, Type } from 'lucide-react';
import { MARKER_FONT_FAMILIES, normalizeMarkerColor } from '@/utils/markerIcons';
import {
  LABEL_FONT_FAMILY_DEFAULT,
  LABEL_FONT_SIZE_DEFAULT,
  LABEL_FONT_SIZE_MAX,
  LABEL_FONT_SIZE_MIN,
  LABEL_TEXT_COLOR_DEFAULT,
  LABEL_TEXT_COLOR_PRESETS,
  clampLabelFontSize,
  getLabelOutlineColor,
  type LabelStyleValue,
} from '@/utils/labelStyle';

export interface LabelStyleControlsProps {
  value: LabelStyleValue;
  onChange: (patch: Partial<LabelStyleValue>) => void;
  /** Texto exibido na pré-visualização. */
  previewText?: string;
  compact?: boolean;
}

function toColorInputValue(color: string, fallback: string): string {
  const normalized = normalizeMarkerColor(color, fallback);
  if (/^#[0-9a-fA-F]{3}$/.test(normalized)) {
    return `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`;
  }
  if (/^#[0-9a-fA-F]{4}$/.test(normalized)) {
    return `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`;
  }
  if (/^#[0-9a-fA-F]{6}/.test(normalized)) return normalized.slice(0, 7);
  return fallback;
}

export const LabelStyleControls: React.FC<LabelStyleControlsProps> = ({
  value,
  onChange,
  previewText = 'Exemplo de rótulo no globo',
  compact = false,
}) => {
  const safeSize = clampLabelFontSize(value.fontSize);
  const safeColor = normalizeMarkerColor(value.color, LABEL_TEXT_COLOR_DEFAULT);
  const safeFontFamily = value.fontFamily || LABEL_FONT_FAMILY_DEFAULT;
  const hasKnownFont = MARKER_FONT_FAMILIES.some((f) => f.value === safeFontFamily);
  const previewFontSize = Math.min(28, Math.max(12, safeSize));
  const outlineColor = getLabelOutlineColor(safeColor);

  return (
    <div className="space-y-3">
      {/* Pré-visualização do rótulo */}
      <div
        className={`relative overflow-hidden rounded-lg border border-jps-border bg-gradient-to-b from-[#0f172a] via-[#111827] to-[#1e293b] flex items-center justify-center px-4 ${
          compact ? 'h-20' : 'h-24'
        }`}
      >
        <div
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, rgba(96,165,250,0.35) 0, transparent 38%), radial-gradient(circle at 82% 72%, rgba(34,197,94,0.25) 0, transparent 42%)',
          }}
        />
        <span
          className="relative z-10 max-w-full truncate text-center font-semibold leading-tight"
          style={{
            fontFamily: safeFontFamily,
            fontSize: `${previewFontSize}px`,
            color: safeColor,
            textShadow: `0 0 3px ${outlineColor}, 0 1px 2px ${outlineColor}, 0 0 1px ${outlineColor}`,
          }}
        >
          {previewText || 'Rótulo de exemplo'}
        </span>
        <span className="absolute right-2 top-1.5 z-10 rounded bg-black/35 px-1.5 py-0.5 font-mono text-[9px] text-jps-muted">
          {safeSize}px
        </span>
      </div>

      <div className="space-y-2.5 rounded-lg border border-jps-border bg-jps-bg/60 p-2.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-jps-muted flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-jps-cyan" />
          Fonte e cor do rótulo
        </span>

        <label className="block space-y-1">
          <span className="text-[10px] text-jps-muted">Fonte (estilo do texto)</span>
          <select
            aria-label="Fonte do texto do rótulo"
            value={safeFontFamily}
            onChange={(e) => onChange({ fontFamily: e.target.value })}
            className="w-full h-8 px-2 rounded-md bg-jps-surface border border-jps-border text-[11px] focus:outline-none focus:border-jps-electric"
          >
            {!hasKnownFont && (
              <option value={safeFontFamily}>{safeFontFamily} (Importada)</option>
            )}
            {MARKER_FONT_FAMILIES.map((font) => (
              <option key={font.value} value={font.value}>
                {font.label}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-jps-muted">Tamanho da fonte</span>
            <span className="font-mono text-[10px] text-jps-sky">{safeSize}px</span>
          </div>
          <input
            type="range"
            aria-label="Tamanho da fonte do texto do rótulo"
            min={LABEL_FONT_SIZE_MIN}
            max={LABEL_FONT_SIZE_MAX}
            step={1}
            value={safeSize}
            onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            className="w-full accent-jps-electric"
          />
          <div className="flex justify-between text-[9px] text-jps-muted">
            <span>Menor</span>
            <span>Padrão {LABEL_FONT_SIZE_DEFAULT}px</span>
            <span>Maior</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-jps-muted">Cor do texto</span>
            <span className="font-mono text-[10px] text-jps-muted">
              {safeColor.toUpperCase()}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {LABEL_TEXT_COLOR_PRESETS.map((preset) => {
              const active = safeColor.toLowerCase() === preset.value.toLowerCase();
              return (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.name}
                  aria-label={`Cor do texto do rótulo ${preset.name}`}
                  aria-pressed={active}
                  onClick={() => onChange({ color: preset.value })}
                  className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                    active
                      ? 'border-white ring-2 ring-jps-electric ring-offset-1 ring-offset-jps-bg'
                      : 'border-black/50'
                  }`}
                  style={{ backgroundColor: preset.value }}
                />
              );
            })}
            <label
              className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-jps-border bg-jps-elevated"
              title="Escolher cor personalizada"
            >
              <Palette className="w-3 h-3 text-jps-muted pointer-events-none" />
              <input
                type="color"
                aria-label="Cor personalizada do texto do rótulo no globo"
                value={toColorInputValue(safeColor, LABEL_TEXT_COLOR_DEFAULT)}
                onChange={(e) => onChange({ color: e.target.value })}
                className="absolute inset-0 h-10 w-10 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
