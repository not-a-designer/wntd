// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractFromSignals, signalsFromDocument } from '../src/index.ts';
import { JSON_LD_GRAPH, MICRODATA } from './fixtures.ts';

function doc(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('signalsFromDocument (extension path)', () => {
  it('gives the same result as the HTML-string reader for JSON-LD', () => {
    const p = extractFromSignals(signalsFromDocument(doc(JSON_LD_GRAPH), 'https://hearth.example/p/duvet'));
    expect(p).toMatchObject({ title: 'Linen Duvet Cover, Queen', price: 189, currency: 'USD', confidence: 'high' });
  });

  it('reads microdata from live elements', () => {
    const p = extractFromSignals(signalsFromDocument(doc(MICRODATA), 'https://games.example/valley'));
    expect(p).toMatchObject({ title: 'Settlers of the Valley', price: 42.5, currency: 'GBP' });
  });
});
