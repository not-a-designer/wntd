import type { PageSignals } from './types.ts';

/** The small part of the DOM API we use, so this file needs no "dom" lib types. */
interface ElementLike {
  getAttribute(name: string): string | null;
  textContent: string | null;
}
interface DocumentLike {
  title: string;
  querySelectorAll(selector: string): ArrayLike<ElementLike>;
  querySelector(selector: string): ElementLike | null;
}

/**
 * Reads PageSignals from a live document. The extension's content script uses
 * this on the page the user already has open, so no bot wall is involved.
 */
export function signalsFromDocument(doc: DocumentLike, url: string): PageSignals {
  const signals: PageSignals = { url, meta: {}, jsonLd: [], itemprops: {} };
  signals.title = doc.title?.trim() || undefined;

  const canonical = doc.querySelector('link[rel~="canonical"]')?.getAttribute('href');
  if (canonical) signals.canonical = canonical;

  for (const el of Array.from(doc.querySelectorAll('meta[content]'))) {
    const key = (el.getAttribute('property') ?? el.getAttribute('name') ?? el.getAttribute('itemprop'))?.toLowerCase();
    const content = el.getAttribute('content');
    if (key && content !== null && !(key in signals.meta)) signals.meta[key] = content.trim();
  }

  for (const el of Array.from(doc.querySelectorAll('script[type="application/ld+json"]'))) {
    if (el.textContent) signals.jsonLd.push(el.textContent.trim());
  }

  for (const el of Array.from(doc.querySelectorAll('[itemprop]'))) {
    const prop = el.getAttribute('itemprop');
    if (!prop || prop in signals.itemprops) continue;
    const value =
      el.getAttribute('content') ?? el.getAttribute('src') ?? el.getAttribute('href') ?? el.textContent ?? '';
    if (value.trim()) signals.itemprops[prop] = value.trim();
  }

  return signals;
}
