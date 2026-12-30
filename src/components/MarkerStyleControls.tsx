import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ImagePlus,
  Link2,
  Palette,
  Search,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  MARKER_FONT_FAMILIES,
  MARKER_ICON_CATEGORIES,
  MARKER_ICONS,
  buildMarkerIconDataUrl,
  findMarkerIconDef,
  normalizeMarkerColor,
  type MarkerIconCategoryId,
} from '@/utils/markerIcons';
import {
  DEFAULT_MARKER_COLOR,
  DEFAULT_MARKER_FONT_FAMILY,
  DEFAULT_MARKER_LABEL_COLOR,
  MARKER_COLOR_PRESETS,
  MARKER_LABEL_COLOR_PRESETS,
  MARKER_LABEL_SIZE_MAX,
  MARKER_LABEL_SIZE_MIN,
  MARKER_SCALE_MAX,
  MARKER_SCALE_MIN,
  MARKER_SCALE_STEP,
  clampMarkerFontSize,
  clampMarkerScale,
  type MarkerStyleValue,
} from '@/utils/markerStyle';

const MAX_CUSTOM_ICON_BYTES = 1024 * 1024; // 1 MB

type CategoryFilter = MarkerIconCategoryId | 'all';

export interface MarkerStyleControlsProps {
  value: MarkerStyleValue;
  onChange: (patch: Partial<MarkerStyleValue>) => void;
  /** URL/data URL de imagem personalizada atualmente aplicada ao marcador. */
  customIconUrl?: string;
  /** Quando informado, habilita a seção de imagem personalizada. */
  onCustomIconUrlChange?: (url: string | undefined) => void;
  allowCustomIcon?: boolean;
  compact?: boolean;
  /** Texto exibido na pré-visualização do rótulo. */
  labelPreview?: string;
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

function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const MarkerStyleControls: React.FC<MarkerStyleControlsProps> = ({
  value,
  onChange,
  customIconUrl,
  onCustomIconUrlChange,
  allowCustomIcon = false,
  compact = false,
  labelPreview = 'Rótulo do marcador',
}) => {
  const initialDef = findMarkerIconDef(value.iconId);
  const [category, setCategory] = useState<CategoryFilter>(initialDef?.category ?? 'basic');
  const [search, setSearch] = useState('');
  const [urlDraft, setUrlDraft] = useState(
    customIconUrl && !customIconUrl.startsWith('data:') ? customIconUrl : ''
  );
  const [customError, setCustomError] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(!compact || Boolean(customIconUrl));
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const customIconActive = Boolean(customIconUrl);

  useEffect(() => {
    if (customIconActive) setCustomOpen(true);
  }, [customIconActive]);
  const safeColor = normalizeMarkerColor(value.color, DEFAULT_MARKER_COLOR);
  const safeLabelColor = normalizeMarkerColor(value.labelColor, DEFAULT_MARKER_LABEL_COLOR);
  const selectedDef = customIconActive ? undefined : findMarkerIconDef(value.iconId);

  useEffect(() => {
    if (!customIconUrl) {
      setUrlDraft('');
    } else if (!customIconUrl.startsWith('data:')) {
      setUrlDraft(customIconUrl);
    } else {
      setUrlDraft('');
    }
  }, [customIconUrl]);

  const filteredIcons = useMemo(() => {
    const query = normalizeSearchText(search.trim());
    if (query) {
      return MARKER_ICONS.filter((icon) => {
        const haystack = normalizeSearchText(
          `${icon.label} ${icon.id} ${MARKER_ICON_CATEGORIES.find((c) => c.id === icon.category)?.label ?? ''}`
        );
        return haystack.includes(query);
      });
    }
    if (category === 'all') return MARKER_ICONS;
    return MARKER_ICONS.filter((icon) => icon.category === category);
  }, [category, search]);

  const applyCustomUrl = (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      setCustomError('Informe a URL de uma imagem.');
      return;
    }
    if (!/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
      setCustomError('Use uma URL http(s) ou envie um arquivo de imagem.');
      return;
    }
    setCustomError(null);
    onCustomIconUrlChange?.(trimmed);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setCustomError('Selecione um arquivo de imagem (PNG, JPG, SVG ou WebP).');
      return;
    }
    if (file.size > MAX_CUSTOM_ICON_BYTES) {
      setCustomError('A imagem deve ter no máximo 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomError(null);
        onCustomIconUrlChange?.(reader.result);
      } else {
        setCustomError('Não foi possível ler o arquivo de imagem.');
      }
    };
    reader.onerror = () => setCustomError('Não foi possível ler o arquivo de imagem.');
    reader.readAsDataURL(file);
  };

  const removeCustomIcon = () => {
    setCustomError(null);
    setUrlDraft('');
    onCustomIconUrlChange?.(undefined);
  };

  const safeFontSize = clampMarkerFontSize(value.fontSize);
  const safeScale = clampMarkerScale(value.scale);
  const hasKnownFont = MARKER_FONT_FAMILIES.some((f) => f.value === value.fontFamily);
  const previewIconSize = Math.round(32 * Math.min(1.65, Math.max(0.8, safeScale)));
  const previewFontSize = Math.min(18, Math.max(10, safeFontSize));

  const customIconEditor =
    allowCustomIcon && onCustomIconUrlChange ? (
      <>
        {compact && customIconActive && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={removeCustomIcon}
              className="flex items-center gap-1 text-[10px] text-jps-danger hover:underline"
            >
              <Trash2 className="w-3 h-3" />
              Remover imagem personalizada
            </button>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-jps-muted absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              value={urlDraft}
              onChange={(e) => {
                setUrlDraft(e.target.value);
                if (customError) setCustomError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyCustomUrl(urlDraft);
                }
              }}
              aria-label="URL da imagem personalizada do marcador"
              placeholder={
                customIconActive && customIconUrl?.startsWith('data:')
                  ? 'Arquivo de imagem carregado'
                  : 'https://exemplo.com/icone.png'
              }
              className="w-full h-8 pl-7 pr-2 rounded-md bg-jps-surface border border-jps-border text-[11px] focus:outline-none focus:border-jps-electric"
            />
          </div>
          <button
            type="button"
            onClick={() => applyCustomUrl(urlDraft)}
            disabled={!urlDraft.trim()}
            className="h-8 px-2.5 rounded-md bg-jps-elevated hover:bg-jps-electric/25 border border-jps-border text-jps-text disabled:opacity-40"
          >
            Aplicar
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Enviar arquivo de imagem (até 1 MB)"
            aria-label="Enviar arquivo de imagem para o marcador"
            className="h-8 w-8 shrink-0 rounded-md bg-jps-elevated hover:bg-jps-electric/25 border border-jps-border text-jps-cyan flex items-center justify-center"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
        <p className="text-[10px] leading-relaxed text-jps-muted">
          {compact
            ? 'Use uma URL ou envie um arquivo de imagem (até 1 MB). A imagem tem prioridade sobre o modelo.'
            : 'Escolha um dos modelos abaixo ou use uma imagem própria (URL ou arquivo de até 1 MB). A imagem personalizada tem prioridade sobre o modelo selecionado.'}
        </p>
        {customIconActive && !compact && (
          <p className="text-[10px] text-jps-success">Imagem personalizada em uso.</p>
        )}
        {customError && <p className="text-[10px] text-jps-danger">{customError}</p>}
      </>
    ) : null;

  return (
    <div className="space-y-3">
      {/* Pré-visualização estilo globo */}
      <div
        className={`relative overflow-hidden rounded-lg border border-jps-border bg-gradient-to-b from-[#0f172a] via-[#111827] to-[#1e293b] flex flex-col items-center justify-center gap-0.5 ${
          compact ? 'h-24' : 'h-28'
        }`}
      >
        <div
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, rgba(96,165,250,0.35) 0, transparent 38%), radial-gradient(circle at 82% 72%, rgba(34,197,94,0.25) 0, transparent 42%)',
          }}
        />
        {value.showLabel && (
          <span
            className="relative z-10 max-w-[88%] truncate px-1 font-semibold leading-tight"
            style={{
              fontFamily: value.fontFamily || DEFAULT_MARKER_FONT_FAMILY,
              fontSize: `${previewFontSize}px`,
              color: safeLabelColor,
              textShadow: '0 1px 3px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.9)',
            }}
          >
            {labelPreview || 'Rótulo do marcador'}
          </span>
        )}
        <img
          src={customIconUrl || buildMarkerIconDataUrl(value.iconId, safeColor)}
          alt=""
          draggable={false}
          className="relative z-10 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
          style={{ width: `${previewIconSize}px`, height: `${previewIconSize}px` }}
        />
        <span className="absolute right-2 top-1.5 z-10 rounded bg-black/35 px-1.5 py-0.5 font-mono text-[9px] text-jps-muted">
          {safeScale.toFixed(2).replace('.', ',')}x · {safeFontSize}px
        </span>
      </div>

      {/* Modelos de marcador */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-jps-muted flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-jps-cyan" />
            Modelo do marcador
          </span>
          <span className="truncate text-[10px] text-jps-cyan">
            {customIconActive ? 'Imagem personalizada' : selectedDef?.label ?? 'Alfinete'}
          </span>
        </div>

        {customIconEditor &&
          (compact ? (
            <details
              open={customOpen}
              onToggle={(e) => setCustomOpen(e.currentTarget.open)}
              className="rounded-lg border border-jps-border bg-jps-bg/60"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-2 select-none">
                <span className="flex items-center gap-1.5 text-[11px] font-medium text-jps-text">
                  <ImagePlus className="w-3.5 h-3.5 text-jps-cyan" />
                  Imagem personalizada (opcional)
                  {customIconActive && (
                    <span className="rounded bg-jps-success/20 px-1.5 py-0.5 text-[9px] text-jps-success">
                      em uso
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-jps-muted transition-transform ${
                    customOpen ? 'rotate-180' : ''
                  }`}
                />
              </summary>
              <div className="space-y-2 border-t border-jps-border/70 px-2.5 py-2.5">
                {customIconEditor}
              </div>
            </details>
          ) : (
            <div className="space-y-2 rounded-lg border border-jps-border bg-jps-bg/60 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-jps-text flex items-center gap-1.5">
                  <ImagePlus className="w-3.5 h-3.5 text-jps-cyan" />
                  Imagem personalizada (opcional)
                </span>
                {customIconActive && (
                  <button
                    type="button"
                    onClick={removeCustomIcon}
                    className="flex items-center gap-1 text-[10px] text-jps-danger hover:underline"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remover
                  </button>
                )}
              </div>
              {customIconEditor}
            </div>
          ))}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-jps-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Buscar modelo de marcador"
            placeholder="Buscar modelo (ex.: pin, câmera, hotel, seta)..."
            className="w-full h-8 pl-8 pr-2 rounded-md bg-jps-bg border border-jps-border text-[11px] focus:outline-none focus:border-jps-electric"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {[{ id: 'all' as CategoryFilter, label: 'Todos' }, ...MARKER_ICON_CATEGORIES].map(
            (cat) => {
              const active = !search.trim() && category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory(cat.id);
                  }}
                  className={`shrink-0 rounded-md border px-2 py-1 text-[10px] transition-colors ${
                    active
                      ? 'border-jps-electric bg-jps-electric/20 text-jps-cyan'
                      : 'border-jps-border bg-jps-bg text-jps-muted hover:text-jps-text'
                  }`}
                >
                  {cat.label}
                </button>
              );
            }
          )}
        </div>

        <div
          className={`grid grid-cols-[repeat(auto-fill,minmax(42px,1fr))] gap-1.5 overflow-y-auto pr-1 ${
            compact ? 'max-h-40' : 'max-h-52'
          }`}
        >
          {filteredIcons.map((icon) => {
            const active = !customIconActive && value.iconId === icon.id;
            return (
              <button
                key={icon.id}
                type="button"
                title={icon.label}
                aria-label={`Modelo ${icon.label}`}
                aria-pressed={active}
                data-icon-id={icon.id}
                onClick={() => onChange({ iconId: icon.id })}
                className={`group relative h-11 rounded-lg border flex items-center justify-center transition-all ${
                  active
                    ? 'border-jps-electric bg-jps-electric/20 ring-1 ring-jps-electric/60'
                    : 'border-jps-border bg-jps-bg hover:border-jps-cyan/70 hover:bg-jps-elevated/70'
                }`}
              >
                <img
                  src={buildMarkerIconDataUrl(icon.id, safeColor)}
                  alt=""
                  draggable={false}
                  className="w-7 h-7 object-contain transition-transform group-hover:scale-110"
                />
              </button>
            );
          })}
          {filteredIcons.length === 0 && (
            <div className="col-span-full py-4 text-center text-[11px] text-jps-muted">
              Nenhum modelo encontrado para &ldquo;{search}&rdquo;.
            </div>
          )}
        </div>
      </div>

      {/* Cor e tamanho */}
      <div className="grid gap-2.5 rounded-lg border border-jps-border bg-jps-bg/60 p-2.5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-jps-muted">
              Cor
            </span>
            <span className="font-mono text-[10px] text-jps-muted">{safeColor.toUpperCase()}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {MARKER_COLOR_PRESETS.map((preset) => {
              const active = safeColor.toLowerCase() === preset.value.toLowerCase();
              return (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.name}
                  aria-label={`Cor ${preset.name}`}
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
                aria-label="Cor personalizada do marcador"
                value={toColorInputValue(safeColor, DEFAULT_MARKER_COLOR)}
                onChange={(e) => onChange({ color: e.target.value })}
                className="absolute inset-0 h-10 w-10 cursor-pointer opacity-0"
              />
            </label>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-jps-muted">
              Tamanho do ícone
            </span>
            <span className="font-mono text-[10px] text-jps-sky">
              {safeScale.toFixed(2).replace('.', ',')}x
            </span>
          </div>
          <input
            type="range"
            aria-label="Tamanho do ícone do marcador"
            min={MARKER_SCALE_MIN}
            max={MARKER_SCALE_MAX}
            step={MARKER_SCALE_STEP}
            value={safeScale}
            onChange={(e) => onChange({ scale: Number(e.target.value) })}
            className="w-full accent-jps-electric"
          />
          <div className="flex justify-between text-[9px] text-jps-muted">
            <span>Menor</span>
            <span>Padrão 1,25x</span>
            <span>Maior</span>
          </div>
        </div>
      </div>

      {/* Rótulo e fonte */}
      <div className="space-y-2 rounded-lg border border-jps-border bg-jps-bg/60 p-2.5">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-jps-text flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-jps-cyan" />
            Rótulo e fonte do marcador
          </span>
          <input
            type="checkbox"
            checked={value.showLabel}
            onChange={(e) => onChange({ showLabel: e.target.checked })}
            className="accent-jps-electric"
          />
        </label>

        <div className={`space-y-2.5 ${value.showLabel ? '' : 'opacity-50'}`}>
          <label className="block space-y-1">
            <span className="text-[10px] text-jps-muted">Fonte (estilo do texto)</span>
            <select
              aria-label="Fonte do rótulo do marcador"
              value={value.fontFamily || DEFAULT_MARKER_FONT_FAMILY}
              disabled={!value.showLabel}
              onChange={(e) => onChange({ fontFamily: e.target.value })}
              className="w-full h-8 px-2 rounded-md bg-jps-surface border border-jps-border text-[11px] focus:outline-none focus:border-jps-electric disabled:cursor-not-allowed"
            >
              {!hasKnownFont && value.fontFamily && (
                <option value={value.fontFamily}>{value.fontFamily} (Importada)</option>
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
              <span className="font-mono text-[10px] text-jps-sky">{safeFontSize}px</span>
            </div>
            <input
              type="range"
              aria-label="Tamanho da fonte do rótulo"
              min={MARKER_LABEL_SIZE_MIN}
              max={MARKER_LABEL_SIZE_MAX}
              step={1}
              value={safeFontSize}
              disabled={!value.showLabel}
              onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
              className="w-full accent-jps-electric disabled:cursor-not-allowed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10px] text-jps-muted">Cor do texto</span>
            {MARKER_LABEL_COLOR_PRESETS.map((preset) => {
              const active = safeLabelColor.toLowerCase() === preset.value.toLowerCase();
              return (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.name}
                  aria-label={`Cor do texto ${preset.name}`}
                  aria-pressed={active}
                  disabled={!value.showLabel}
                  onClick={() => onChange({ labelColor: preset.value })}
                  className={`w-4 h-4 rounded-full border transition-transform hover:scale-110 disabled:cursor-not-allowed ${
                    active
                      ? 'border-white ring-2 ring-jps-electric ring-offset-1 ring-offset-jps-bg'
                      : 'border-black/50'
                  }`}
                  style={{ backgroundColor: preset.value }}
                />
              );
            })}
            <label className="relative flex h-5 w-5 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-jps-border bg-jps-elevated">
              <Palette className="w-3 h-3 text-jps-muted pointer-events-none" />
              <input
                type="color"
                aria-label="Cor personalizada do texto do rótulo"
                disabled={!value.showLabel}
                value={toColorInputValue(safeLabelColor, DEFAULT_MARKER_LABEL_COLOR)}
                onChange={(e) => onChange({ labelColor: e.target.value })}
                className="absolute inset-0 h-10 w-10 cursor-pointer opacity-0 disabled:cursor-not-allowed"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
