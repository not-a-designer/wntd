import { describe, expect, it } from 'vitest';
import { extractFromHtml, extractFromShopifyJson } from '../src/index.ts';
import * as f from './fixtures.ts';

describe('extractFromHtml', () => {
  it('reads a Product inside a JSON-LD @graph and prefers it over OG tags', () => {
    const p = extractFromHtml(f.JSON_LD_GRAPH, 'https://www.hearth.example/p/duvet?utm_source=ig#reviews');
    expect(p).toMatchObject({
      title: 'Linen Duvet Cover, Queen',
      brand: 'Hearth & Home',
      image: 'https://cdn.hearth.example/duvet-1.jpg',
      price: 189,
      currency: 'USD',
      source: 'json-ld',
      confidence: 'high',
      canonicalUrl: 'https://hearth.example/p/duvet',
      domain: 'hearth.example',
    });
  });

  it('takes the price from a ProductGroup variant and fixes protocol-relative images', () => {
    const p = extractFromHtml(f.PRODUCT_GROUP, 'https://stride.example/tr3');
    expect(p).toMatchObject({
      title: 'Trail Runner 3',
      brand: 'Stride',
      price: 129.95,
      currency: 'GBP',
      image: 'https://cdn.stride.example/tr3.png',
      confidence: 'high',
    });
  });

  it('reads an AggregateOffer lowPrice written European style', () => {
    const p = extractFromHtml(f.AGGREGATE_OFFER, 'https://lamps.example/desk');
    expect(p.price).toBe(1299);
    expect(p.currency).toBe('EUR');
  });

  it('falls back to OpenGraph and product meta tags', () => {
    const p = extractFromHtml(f.OG_ONLY, 'https://www.etsy.com/listing/123/mug?ref=hp_rv');
    expect(p).toMatchObject({
      title: 'Handmade Ceramic Mug',
      image: 'https://i.etsystatic.example/mug.jpg',
      price: 34,
      currency: 'USD',
      brand: 'Etsy',
      source: 'open-graph',
      confidence: 'medium',
      canonicalUrl: 'https://etsy.com/listing/123/mug',
    });
  });

  it('reads Shopify og:price tags', () => {
    const p = extractFromHtml(f.SHOPIFY_PAGE, 'https://shop.example/products/wool-beanie?variant=1');
    expect(p).toMatchObject({ title: 'Wool Beanie', price: 28, currency: 'CAD' });
  });

  it('reads microdata and resolves relative images', () => {
    const p = extractFromHtml(f.MICRODATA, 'https://games.example/valley');
    expect(p).toMatchObject({
      title: 'Settlers of the Valley',
      image: 'https://games.example/images/valley.jpg',
      price: 42.5,
      currency: 'GBP',
      source: 'microdata',
      confidence: 'high',
    });
  });

  it('returns low confidence, not an error, for a bot wall page', () => {
    const p = extractFromHtml(f.NO_DATA, 'https://blocked.example/item/9');
    expect(p.confidence).toBe('low');
    expect(p.price).toBeUndefined();
    expect(p.canonicalUrl).toBe('https://blocked.example/item/9');
  });

  it('survives broken JSON-LD and uses the next source', () => {
    const p = extractFromHtml(f.BROKEN_JSON_LD, 'https://x.example/a');
    expect(p).toMatchObject({ title: 'Fallback Title', source: 'open-graph', confidence: 'medium' });
  });
});

describe('extractFromShopifyJson', () => {
  it('maps a /products/<handle>.json response', () => {
    const p = extractFromShopifyJson(f.SHOPIFY_JSON, 'https://shop.example/products/wool-beanie');
    expect(p).toMatchObject({
      title: 'Wool Beanie',
      brand: 'North Knits',
      description: 'Merino wool, one size .',
      price: 28,
      currency: 'CAD',
      source: 'shopify',
      confidence: 'high',
    });
  });
});
