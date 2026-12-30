import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { GeoFeature } from '@/types/geo';

interface FeatureBalloonProps {
  feature: GeoFeature;
  onClose: () => void;
  onOpenPhoto?: (url: string, title: string) => void;
  onRouteAction?: (mode: 'to' | 'from', lat: number, lon: number, label: string) => void;
}

/**
 * CSS injetado após o CSS original do KML para que o conteúdo ocupe a largura do balão
 * sem barra de rolagem horizontal (mantém fontes, tabelas e cores originais).
 */
const BALLOON_OVERRIDE_CSS = `
  html { background: #ffffff; }
  html, body { margin: 0 !important; padding: 0 !important; overflow-x: hidden !important; background: #ffffff; }
  /* Google Earth usa fonte base ~13px nos balões (Times New Roman), deixando as linhas
     e tabelas compactas como no cliente original. */
  body { padding: 2px 10px 10px !important; font-size: 13px !important; }
  body * { max-width: 100% !important; box-sizing: border-box; }
  .wrapper, .wrapper > div, body > div { width: auto !important; min-width: 0 !important; }
  img { height: auto !important; }
  table { max-width: 100% !important; }
  td, th { word-break: break-word; overflow-wrap: anywhere; }
  a { color: #0000ee; }
  .jps-balloon-footer {
    margin-top: 8px;
    padding-top: 2px;
    font-family: Arial, Helvetica, sans-serif;
    font-size: 12px;
    color: #000000;
  }
  .jps-balloon-footer a { color: #0000ee; text-decoration: underline; }
`;

/** Sanitiza o HTML do balão original (KML <description>) antes de exibi-lo em iframe isolado. */
export function sanitizeBalloonHtml(rawHtml: string, feature?: GeoFeature): string {
  if (typeof DOMParser === 'undefined') return rawHtml;
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');

  doc
    .querySelectorAll('script, iframe, frame, object, embed, link, meta, base, form, noscript')
    .forEach((el) => el.remove());

  const elements: Element[] = [];
  const walker = doc.createTreeWalker(doc.documentElement, NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node) {
    elements.push(node as Element);
    node = walker.nextNode();
  }

  for (const el of elements) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if (
        (name === 'href' || name === 'src' || name === 'xlink:href') &&
        /^\s*(?:javascript|vbscript|data:text\/html)/i.test(attr.value)
      ) {
        el.removeAttribute(attr.name);
      }
    }
  }

  const charset = doc.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  const base = doc.createElement('base');
  base.setAttribute('target', '_blank');
  doc.head.prepend(base);
  doc.head.prepend(charset);

  // Regras de ajuste entram depois do <style> original para vencerem por ordem/!important
  const override = doc.createElement('style');
  override.setAttribute('type', 'text/css');
  override.textContent = BALLOON_OVERRIDE_CSS;
  doc.head.appendChild(override);

  // Rodapé de rotas como no Google Earth ("Rotas: Até aqui - Daqui")
  const coord = feature?.coordinates?.[0];
  if (coord && Number.isFinite(coord.lat) && Number.isFinite(coord.lon) && doc.body) {
    const lat = coord.lat.toFixed(6);
    const lon = coord.lon.toFixed(6);
    const footer = doc.createElement('div');
    footer.className = 'jps-balloon-footer';
    const makeLink = (label: string, url: string, routeMode: 'to' | 'from'): HTMLAnchorElement => {
      const a = doc.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.dataset.jpsRoute = routeMode;
      a.textContent = label;
      return a;
    };
    footer.appendChild(doc.createTextNode('Rotas: '));
    footer.appendChild(
      makeLink('Até aqui', `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`, 'to')
    );
    footer.appendChild(doc.createTextNode(' - '));
    footer.appendChild(
      makeLink('Daqui', `https://www.google.com/maps/dir/?api=1&origin=${lat},${lon}`, 'from')
    );
    doc.body.appendChild(footer);
  }

  return `<!DOCTYPE html>${doc.documentElement.outerHTML}`;
}

export const FeatureBalloon: React.FC<FeatureBalloonProps> = ({
  feature,
  onClose,
  onOpenPhoto,
  onRouteAction,
}) => {
  const [frameHeight, setFrameHeight] = useState(220);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  const html = useMemo(
    () => sanitizeBalloonHtml(feature.description ?? '', feature),
    [feature]
  );

  // Mede o conteúdo do iframe (mesma origem, sem scripts) para exibir o balão inteiro,
  // limitado à altura disponível da área do globo (rolagem apenas vertical quando excede).
  const measure = useCallback(() => {
    const iframe = iframeRef.current;
    const panel = panelRef.current;
    if (!iframe || !panel) return;
    let doc: Document | null = null;
    try {
      doc = iframe.contentDocument;
    } catch {
      doc = null;
    }
    if (!doc || !doc.documentElement) return;

    const contentHeight = Math.ceil(
      Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0)
    );
    const parent = (panel.offsetParent as HTMLElement | null) ?? panel.parentElement;
    const parentHeight = parent
      ? parent.getBoundingClientRect().height
      : window.innerHeight - 80;
    const iframeRect = iframe.getBoundingClientRect();
    const headerHeight = panel.getBoundingClientRect().height - iframeRect.height;
    const maxFrameHeight = Math.max(140, Math.floor(parentHeight - headerHeight - 24));
    const nextHeight = Math.max(60, Math.min(contentHeight, maxFrameHeight));
    setFrameHeight((prev) => (Math.abs(prev - nextHeight) > 1 ? nextHeight : prev));
  }, []);

  useEffect(() => {
    setFrameHeight(220);
    observerRef.current?.disconnect();
    observerRef.current = null;
    const t = window.setTimeout(() => measure(), 40);
    return () => {
      window.clearTimeout(t);
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [html, measure]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [measure]);

  const handleFrameLoad = () => {
    const iframe = iframeRef.current;
    if (iframe) {
      try {
        const doc = iframe.contentDocument;
        const win = iframe.contentWindow as unknown as
          | { ResizeObserver?: typeof ResizeObserver }
          | null;
        const RO = win?.ResizeObserver ?? globalThis.ResizeObserver;
        if (doc?.body && RO) {
          observerRef.current?.disconnect();
          const ro = new RO(() => measure());
          ro.observe(doc.body);
          observerRef.current = ro;
        }
        if (doc) {
          doc.addEventListener('click', (ev) => {
            const target = ev.target as Element | null;
            const anchor = target?.closest?.('a') as HTMLAnchorElement | null;
            if (!anchor) return;
            const href = anchor.getAttribute('href') ?? '';
            if (!href) return;
            ev.preventDefault();

            const routeMode = anchor.dataset.jpsRoute;
            if (routeMode === 'to' || routeMode === 'from') {
              const coord = feature.coordinates?.[0];
              if (coord && onRouteAction) {
                onRouteAction(routeMode, coord.lat, coord.lon, feature.name);
                return;
              }
            }

            const label = anchor.textContent?.trim() || feature.name;
            const isPhoto =
              /\.(?:jpe?g|png|gif|webp|bmp|svg)(?:\?.*)?$/i.test(href) ||
              href.startsWith('data:image/') ||
              href.startsWith('blob:') ||
              /\b(foto|photo|imagem|image)\b/i.test(label);

            if (isPhoto && onOpenPhoto) {
              onOpenPhoto(href, label);
              return;
            }

            window.open(href, '_blank', 'noopener,noreferrer');
          });
        }
      } catch {
        // sem acesso ao documento: mantém altura padrão
      }
    }
    measure();
    requestAnimationFrame(() => measure());
    window.setTimeout(measure, 200);
  };

  return (
    <div
      ref={panelRef}
      className="absolute left-3 bottom-3 z-20 flex w-[420px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-[3px] border border-[#8a8a8a] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.5)]"
    >
      <div
        className="flex shrink-0 items-start justify-between gap-3 bg-white px-3 pb-1 pt-2.5"
        style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
      >
        <span
          className="break-words text-[15px] font-bold leading-snug text-black"
          title={feature.name}
        >
          {feature.name}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="-mr-1 -mt-0.5 shrink-0 rounded p-0.5 text-black/80 hover:bg-black/5 hover:text-black"
          title="Fechar balão"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={2.4} />
        </button>
      </div>
      <iframe
        ref={iframeRef}
        title={`Informações - ${feature.name}`}
        srcDoc={html}
        onLoad={handleFrameLoad}
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        className="block w-full border-0 bg-white"
        style={{ height: `${frameHeight}px` }}
      />
    </div>
  );
};
