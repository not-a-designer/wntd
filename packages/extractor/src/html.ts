import type { PageSignals } from './types.ts';

/**
 * Reads PageSignals from a raw HTML string without a DOM library, so it runs
 * the same in Deno (edge function), Node and browsers. It only looks at
 * <head>-style tags (title, meta, link, JSON-LD) and itemprop attributes.
 */
export function signalsFromHtml(html: string, url: string): PageSignals {
  const signals: PageSignals = { url, meta: {}, jsonLd: [], itemprops: {} };

  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (title) signals.title = decodeEntities(stripTags(title[1])).trim() || undefined;

  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs = parseAttributes(tag);
    const key = (attrs['property'] ?? attrs['name'] ?? attrs['itemprop'])?.toLowerCase();
    const content = attrs['content'];
    if (key && content !== undefined) {
      if (!(key in signals.meta)) signals.meta[key] = decodeEntities(content).trim();
      if (attrs['itemprop'] && !(attrs['itemprop'] in signals.itemprops)) {
        signals.itemprops[attrs['itemprop']] = decodeEntities(content).trim();
      }
    }
  }

  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const attrs = parseAttributes(tag);
    const rel = attrs['rel']?.toLowerCase().split(/\s+/) ?? [];
    if (rel.includes('canonical') && attrs['href'] && !signals.canonical) signals.canonical = attrs['href'];
    if (attrs['itemprop'] && attrs['href'] && !(attrs['itemprop'] in signals.itemprops)) {
      signals.itemprops[attrs['itemprop']] = attrs['href'];
    }
  }

  const ldRe = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(ldRe)) signals.jsonLd.push(m[1].trim());

  // Microdata on body elements: <span itemprop="price" content="12.00">, <img itemprop="image" src>, or text.
  const propRe = /<([a-z][a-z0-9]*)\b([^>]*\bitemprop\s*=\s*["']?([\w:-]+)["']?[^>]*)>(?:([^<]*)<\/\1>)?/gi;
  for (const m of html.matchAll(propRe)) {
    const prop = m[3];
    if (prop in signals.itemprops) continue;
    const attrs = parseAttributes(`<${m[1]} ${m[2]}>`);
    const value = attrs['content'] ?? attrs['src'] ?? attrs['href'] ?? m[4];
    if (value !== undefined && value.trim()) signals.itemprops[prop] = decodeEntities(value).trim();
  }

  return signals;
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  for (const m of tag.matchAll(re)) attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  return attrs;
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, '');
}

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Number.parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&pound;/g, '£')
    .replace(/&euro;/g, '€')
    .replace(/&amp;/g, '&');
}
