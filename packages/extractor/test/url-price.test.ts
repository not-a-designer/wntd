import { describe, expect, it } from 'vitest';
import { canonicalizeUrl, parseCurrency, parsePrice } from '../src/index.ts';

describe('canonicalizeUrl', () => {
  it.each([
    ['https://www.amazon.com/Some-Long-Name/dp/B0ABC12345/ref=sr_1_3?keywords=x&qid=1', 'https://amazon.com/dp/B0ABC12345'],
    ['https://www.amazon.co.uk/gp/product/b0abc12345?tag=affid-21', 'https://amazon.co.uk/dp/B0ABC12345'],
    ['http://WWW.Example.com/item/1/?utm_source=a&utm_medium=b&color=red&size=m#top', 'https://example.com/item/1?color=red&size=m'],
    ['https://example.com/p?size=m&color=red', 'https://example.com/p?color=red&size=m'],
    ['https://m.target.example/p/thing?fbclid=xyz', 'https://target.example/p/thing'],
    ['https://example.com/', 'https://example.com/'],
  ])('%s', (input, expected) => {
    expect(canonicalizeUrl(input)).toBe(expected);
  });

  it('leaves non-URLs alone', () => {
    expect(canonicalizeUrl('not a url')).toBe('not a url');
  });
});

describe('parsePrice', () => {
  it.each([
    ['$1,299.99', 1299.99],
    ['1.299,99 €', 1299.99],
    ['£12.50', 12.5],
    ['12,50', 12.5],
    ['1,299', 1299],
    ['1.299.000', 1299000],
    ["CHF 1'250.00", 1250],
    [42, 42],
    ['free', undefined],
  ])('%s -> %s', (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });
});

describe('parseCurrency', () => {
  it('normalises codes and reads symbols', () => {
    expect(parseCurrency('usd')).toBe('USD');
    expect(parseCurrency(undefined, '£20')).toBe('GBP');
    expect(parseCurrency(undefined, 'CA$15')).toBe('CAD');
    expect(parseCurrency(undefined, '15 EUR')).toBe('EUR');
    expect(parseCurrency(undefined, '15')).toBeUndefined();
  });
});
