/** Where the product data came from, best first. */
export type ProductSource = 'json-ld' | 'microdata' | 'open-graph' | 'shopify' | 'title-only' | 'none';

export interface ProductData {
  /** The URL as given, cleaned of tracking parameters. Used as the cache key. */
  canonicalUrl: string;
  /** Hostname without "www.", e.g. "etsy.com". */
  domain: string;
  title?: string;
  description?: string;
  brand?: string;
  /** Absolute image URL. */
  image?: string;
  price?: number;
  /** ISO 4217 code, e.g. "USD". */
  currency?: string;
  source: ProductSource;
  /** high = structured product data with a price; medium = a title and image; low = little or nothing. */
  confidence: 'high' | 'medium' | 'low';
}

/**
 * The few things we read from a page. Both the HTML-string reader (server)
 * and the live-DOM reader (extension) produce this, so extraction is shared.
 */
export interface PageSignals {
  url: string;
  /** Text of <title>. */
  title?: string;
  /** href of <link rel="canonical">. */
  canonical?: string;
  /** <meta property|name> lowercased -> content. First occurrence wins. */
  meta: Record<string, string>;
  /** Raw text of every <script type="application/ld+json">. */
  jsonLd: string[];
  /** Microdata: itemprop -> content/href/src/text. First occurrence wins. */
  itemprops: Record<string, string>;
}
