const SYMBOLS: Record<string, string> = {
  '£': 'GBP',
  '€': 'EUR',
  '¥': 'JPY',
  '₹': 'INR',
  'A$': 'AUD',
  'AU$': 'AUD',
  'C$': 'CAD',
  'CA$': 'CAD',
  'NZ$': 'NZD',
  US$: 'USD',
  $: 'USD',
};

/**
 * Parses a price written the way shops write it: "1,299.99", "1.299,99",
 * "£12.50", "12,50 €", 1299. Returns undefined when there is no number.
 */
export function parsePrice(input: unknown): number | undefined {
  if (typeof input === 'number') return Number.isFinite(input) ? input : undefined;
  if (typeof input !== 'string') return undefined;
  const match = input.replace(/\s| /g, '').match(/-?\d[\d.,']*/);
  if (!match) return undefined;
  let s = match[0].replace(/'/g, '');
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    // Both present: whichever comes last is the decimal separator.
    const decimal = lastDot > lastComma ? '.' : ',';
    const thousands = decimal === '.' ? ',' : '.';
    s = s.split(thousands).join('').replace(decimal, '.');
  } else if (lastComma >= 0) {
    // Only commas: "12,50" is a decimal, "1,299" is thousands.
    const decimals = s.length - lastComma - 1;
    s = decimals === 2 && s.indexOf(',') === lastComma ? s.replace(',', '.') : s.replace(/,/g, '');
  } else if (lastDot >= 0 && s.indexOf('.') !== lastDot) {
    // Several dots: "1.299.000" is thousands.
    s = s.replace(/\./g, '');
  }
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Normalises a currency code or guesses one from a symbol in a price string. */
export function parseCurrency(code: unknown, priceText?: unknown): string | undefined {
  if (typeof code === 'string') {
    const c = code.trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(c)) return c;
    if (SYMBOLS[code.trim()]) return SYMBOLS[code.trim()];
  }
  if (typeof priceText === 'string') {
    for (const symbol of Object.keys(SYMBOLS).sort((a, b) => b.length - a.length)) {
      if (priceText.includes(symbol)) return SYMBOLS[symbol];
    }
    const iso = priceText.match(/\b([A-Z]{3})\b/);
    if (iso) return iso[1];
  }
  return undefined;
}
