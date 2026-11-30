/** Query parameters that only track the visit and never change the product. */
const TRACKING_PARAMS = new Set([
  'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'dclid', 'yclid', 'igshid', 'mc_cid', 'mc_eid',
  'ref', 'ref_', 'referrer', 'tag', 'linkcode', 'linkid', 'camp', 'creative', 'creativeasin', 'ascsubtag',
  'psc', 'th', 'sr', 'qid', 'keywords', 'crid', 'sprefix', 'pd_rd_i', 'pd_rd_r', 'pd_rd_w', 'pd_rd_wg',
  'pf_rd_p', 'pf_rd_r', 'content-id', 'spm', 'scm', '_pos', '_sid', '_ss', '_psq', 'si', 'srsltid',
  'affiliate', 'aff', 'affid', 'clickid', 'irclickid', 'irgwc', 'ranmid', 'raneaid', 'ransiteid', 'cjevent',
  'awc', 'share_id', 'click_key', 'click_sum', 'ga_order', 'ga_search_type',
  'ga_view_type', 'ga_search_query', 'ga_page', 'sts', 'organic_search_click', 'plkey', 'nsdOptOutParam',
]);

const AMAZON_ASIN = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/asin|o\/asin)\/([A-Z0-9]{10})(?:[/?]|$)/i;

/** Hostname without "www." / "m.", lowercased. */
export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^(www\d?|m)\./, '');
  } catch {
    return '';
  }
}

/**
 * Cleans a product URL so the same product always gives the same string:
 * https only, no "www.", no fragment, no tracking parameters, sorted query,
 * no trailing slash, and Amazon links reduced to /dp/ASIN.
 */
export function canonicalizeUrl(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return input.trim();
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return input.trim();

  url.protocol = 'https:';
  url.hash = '';
  url.username = '';
  url.password = '';
  url.hostname = url.hostname.toLowerCase().replace(/^(www\d?|m)\./, '');
  url.port = '';

  if (/(^|\.)amazon\.[a-z.]+$/.test(url.hostname)) {
    const asin = url.pathname.match(AMAZON_ASIN);
    if (asin) return `https://${url.hostname}/dp/${asin[1].toUpperCase()}`;
  }

  const kept = [...url.searchParams.entries()]
    .filter(([key]) => {
      const k = key.toLowerCase();
      return !k.startsWith('utm_') && !k.startsWith('pf_rd_') && !k.startsWith('pd_rd_') && !TRACKING_PARAMS.has(k);
    })
    .sort(([a], [b]) => a.localeCompare(b));
  url.search = '';
  for (const [k, v] of kept) url.searchParams.append(k, v);
  if (url.pathname.length > 1 && url.pathname.endsWith('/')) url.pathname = url.pathname.replace(/\/+$/, '');
  return url.toString();
}

/** Makes a possibly relative URL absolute against the page URL. */
export function absoluteUrl(maybeRelative: string | undefined, base: string): string | undefined {
  if (!maybeRelative) return undefined;
  const s = maybeRelative.trim();
  if (!s || s.startsWith('data:')) return undefined;
  try {
    return new URL(s.startsWith('//') ? `https:${s}` : s, base).toString();
  } catch {
    return undefined;
  }
}
