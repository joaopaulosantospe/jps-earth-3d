/** Utilitários de ícones/recursos para KML/KMZ. */

export function normalizeKmlHref(raw: string): string {
  let href = raw.trim();
  try {
    href = decodeURIComponent(href);
  } catch {
    // mantém o valor original
  }
  return href
    .split(/[?#]/)[0]
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/^\/+/, '')
    .toLowerCase();
}

/** Extrai hrefs relativos (ícones locais) de um KML avulso. */
export function extractKmlExternalIconHrefs(xmlText: string): string[] {
  const hrefs = new Set<string>();
  const regex = /<href>\s*([^<]+?)\s*<\/href>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xmlText))) {
    const raw = match[1].trim();
    if (!raw) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) continue;
    hrefs.add(raw);
  }
  return Array.from(hrefs);
}

/** Monta o mapa de recursos no formato esperado por parseKML. */
export function buildKmlResourceMap(
  items: Array<{ href: string; data_url: string }>
): Map<string, string> {
  const map = new Map<string, string>();
  for (const item of items) {
    const normalized = normalizeKmlHref(item.href);
    if (!normalized) continue;
    map.set(normalized, item.data_url);
    const base = normalized.split('/').pop();
    if (base) map.set(base, item.data_url);
  }
  return map;
}

/** Gera um identificador estável para um asset (data URL) a ser salvo no SQLite. */
export async function hashAssetContent(content: string): Promise<string> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (subtle) {
      const data = new TextEncoder().encode(content);
      const digest = await subtle.digest('SHA-256', data);
      const bytes = new Uint8Array(digest).subarray(0, 12);
      return `sha-${Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')}`;
    }
  } catch {
    // usa fallback abaixo
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < content.length; i += 1) {
    const c = content.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return `fnv-${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}-${content.length.toString(16)}`;
}
