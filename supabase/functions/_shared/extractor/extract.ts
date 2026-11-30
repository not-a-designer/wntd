import { signalsFromHtml, decodeEntities } from './html.ts';
import { parseCurrency, parsePrice } from './price.ts';
import type { PageSignals, ProductData, ProductSource } from './types.ts';
import { absoluteUrl, canonicalizeUrl, domainOf } from './url.ts';

type Json = Record<string, unknown>;

interface ProductFields {
  title?: string;
  description?: string;
  brand?: string;
  image?: string;
  price?: number;
  currency?: string;
}

/** Extracts product data from a raw HTML string (server side). */
export function extractFromHtml(html: string, url: string): ProductData {
  return extractFromSignals(signalsFromHtml(html, url));
}

/**
 * Picks the best product data from the page's signals.
 * Order: JSON-LD Product, then microdata, then OpenGraph/Twitter/product meta, then <title>.
 * Missing fields are filled from the next source down.
 */
export function extractFromSignals(signals: PageSignals): ProductData {
  const canonicalUrl = canonicalizeUrl(signals.url);
  const layers: Array<[ProductSource, ProductFields]> = [
    ['json-ld', fromJsonLd(signals.jsonLd, signals.url)],
    ['microdata', fromMicrodata(signals.itemprops, signals.url)],
    ['open-graph', fromMeta(signals.meta, signals.url)],
    ['title-only', { title: cleanTitle(signals.title) }],
  ];

  const merged: ProductFields = {};
  let source: ProductSource = 'none';
  for (const [name, layer] of layers) {
    const hasAny = Object.values(layer).some((v) => v !== undefined && v !== '');
    if (hasAny && source === 'none') source = name;
    for (const key of Object.keys(layer) as Array<keyof ProductFields>) {
      if (merged[key] === undefined && layer[key] !== undefined && layer[key] !== '') {
        (merged as Record<string, unknown>)[key] = layer[key];
      }
    }
  }

  return finish(merged, source, canonicalUrl);
}

/** Builds ProductData from a Shopify `/products/<handle>.json` response. */
export function extractFromShopifyJson(json: unknown, url: string): ProductData {
  const product = (json as Json)?.['product'] as Json | undefined;
  const canonicalUrl = canonicalizeUrl(url);
  if (!product) return finish({}, 'none', canonicalUrl);
  const variants = (product['variants'] as Json[] | undefined) ?? [];
  const images = (product['images'] as Json[] | undefined) ?? [];
  const image = (product['image'] as Json | undefined)?.['src'] ?? images[0]?.['src'];
  return finish(
    {
      title: str(product['title']),
      description: str(product['body_html'])?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      brand: str(product['vendor']),
      image: absoluteUrl(str(image), url),
      price: parsePrice(variants[0]?.['price']),
      currency: parseCurrency(variants[0]?.['price_currency']),
    },
    'shopify',
    canonicalUrl,
  );
}

function finish(p: ProductFields, source: ProductSource, canonicalUrl: string): ProductData {
  const data: ProductData = {
    canonicalUrl,
    domain: domainOf(canonicalUrl),
    source,
    confidence: 'low',
  };
  if (p.title) data.title = truncate(decodeEntities(p.title).trim(), 300);
  if (p.description) data.description = truncate(decodeEntities(p.description).trim(), 1000);
  if (p.brand) data.brand = truncate(p.brand.trim(), 120);
  if (p.image) data.image = p.image;
  if (p.price !== undefined && p.price >= 0) data.price = Math.round(p.price * 100) / 100;
  if (p.currency) data.currency = p.currency;

  const structured = source === 'json-ld' || source === 'microdata' || source === 'shopify';
  if (structured && data.title && data.price !== undefined) data.confidence = 'high';
  else if (data.title && (data.image || data.price !== undefined)) data.confidence = 'medium';
  return data;
}

// ---------- JSON-LD ----------

function fromJsonLd(blocks: string[], url: string): ProductFields {
  for (const raw of blocks) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.replace(/^\s*<!--|-->\s*$/g, ''));
    } catch {
      continue;
    }
    const product = findProduct(parsed);
    if (product) return productFromJsonLd(product, url);
  }
  return {};
}

function findProduct(node: unknown, depth = 0): Json | undefined {
  if (!node || typeof node !== 'object' || depth > 6) return undefined;
  if (Array.isArray(node)) {
    for (const n of node) {
      const found = findProduct(n, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  const obj = node as Json;
  const types = ([] as unknown[]).concat(obj['@type'] ?? []).map(String);
  if (types.some((t) => /^(Product|ProductGroup|IndividualProduct|ProductModel|Book|Vehicle)$/i.test(t))) return obj;
  for (const key of ['@graph', 'mainEntity', 'itemListElement', 'item']) {
    const found = findProduct(obj[key], depth + 1);
    if (found) return found;
  }
  return undefined;
}

function productFromJsonLd(product: Json, url: string): ProductFields {
  // A ProductGroup keeps its offers on the variants.
  const variants = ([] as unknown[]).concat(product['hasVariant'] ?? []) as Json[];
  const offerSource = product['offers'] ?? variants.find((v) => v?.['offers'])?.['offers'];
  const offer = pickOffer(offerSource);
  const brand = product['brand'];
  return {
    title: str(product['name']),
    description: str(product['description']),
    brand: typeof brand === 'string' ? brand : str((brand as Json | undefined)?.['name']),
    image: absoluteUrl(imageFrom(product['image'] ?? variants[0]?.['image']), url),
    price: offer.price,
    currency: offer.currency,
  };
}

function pickOffer(offers: unknown): { price?: number; currency?: string } {
  const list = ([] as unknown[]).concat(offers ?? []) as Json[];
  for (const o of list) {
    if (!o || typeof o !== 'object') continue;
    const spec = ([] as unknown[]).concat(o['priceSpecification'] ?? []) as Json[];
    const rawPrice = o['price'] ?? o['lowPrice'] ?? spec[0]?.['price'];
    const price = parsePrice(rawPrice);
    if (price !== undefined) {
      return {
        price,
        currency: parseCurrency(o['priceCurrency'] ?? spec[0]?.['priceCurrency'], rawPrice),
      };
    }
    // AggregateOffer may nest a list of offers.
    if (o['offers']) {
      const nested = pickOffer(o['offers']);
      if (nested.price !== undefined) return nested;
    }
  }
  return {};
}

function imageFrom(image: unknown): string | undefined {
  if (!image) return undefined;
  if (typeof image === 'string') return image;
  if (Array.isArray(image)) return imageFrom(image[0]);
  const obj = image as Json;
  return str(obj['url']) ?? str(obj['contentUrl']) ?? str(obj['@id']);
}

// ---------- Microdata ----------

function fromMicrodata(props: Record<string, string>, url: string): ProductFields {
  const rawPrice = props['price'] ?? props['lowPrice'];
  return {
    title: props['name'],
    description: props['description'],
    brand: props['brand'],
    image: absoluteUrl(props['image'], url),
    price: parsePrice(rawPrice),
    currency: parseCurrency(props['priceCurrency'], rawPrice),
  };
}

// ---------- Meta tags ----------

function fromMeta(meta: Record<string, string>, url: string): ProductFields {
  const rawPrice =
    meta['product:price:amount'] ?? meta['og:price:amount'] ?? meta['product:sale_price:amount'] ?? meta['twitter:data1'];
  const price = parsePrice(rawPrice);
  return {
    title: cleanTitle(meta['og:title'] ?? meta['twitter:title']),
    description: meta['og:description'] ?? meta['twitter:description'] ?? meta['description'],
    brand: meta['product:brand'] ?? meta['og:brand'] ?? meta['og:site_name'],
    image: absoluteUrl(
      meta['og:image:secure_url'] ?? meta['og:image'] ?? meta['og:image:url'] ?? meta['twitter:image'] ?? meta['twitter:image:src'],
      url,
    ),
    price,
    currency:
      price === undefined
        ? undefined
        : parseCurrency(meta['product:price:currency'] ?? meta['og:price:currency'] ?? meta['product:sale_price:currency'], rawPrice),
  };
}

// ---------- helpers ----------

function str(v: unknown): string | undefined {
  if (typeof v === 'string') return v.trim() || undefined;
  if (typeof v === 'number') return String(v);
  return undefined;
}

/** Drops " | Shop Name" style suffixes from page titles. */
function cleanTitle(title: string | undefined): string | undefined {
  if (!title) return undefined;
  const parts = title.split(/\s+[|–—]\s+|\s+-\s+(?=[^-]+$)/);
  return (parts[0] ?? title).trim() || undefined;
}

function truncate(s: string, max: number): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
