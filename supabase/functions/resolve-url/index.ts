// resolve-url: turns a product link into title / image / price.
//
// Order: canonicalise -> shared cache -> data the extension captured in the
// user's own browser -> one honest server fetch -> Shopify .json -> give up
// gracefully (low confidence) so the app opens a prefilled manual form.
//
// We never bypass bot walls, CAPTCHAs or challenges and we identify ourselves
// with an honest User-Agent. See the strategy doc for the reasoning.

import { createClient } from 'npm:@supabase/supabase-js@2';
import {
  canonicalizeUrl,
  domainOf,
  extractFromHtml,
  extractFromShopifyJson,
  type ProductData,
} from '../_shared/extractor/index.ts';
import { assertPublicUrl } from './ssrf.ts';

const USER_AGENT = 'WNTDBot/1.0 (link preview; +https://wntd.app/bot)';
const CACHE_DAYS = 7;
const FETCH_TIMEOUT_MS = 5000;
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 3;
const RATE_LIMIT_PER_MINUTE = 30;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = (Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY'))!;
const SERVICE_KEY = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY'))!;
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

interface RequestBody {
  url?: string;
  /** Product data the extension already read from the open page. */
  captured?: Partial<ProductData>;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  // Who is asking (the gateway already checked the JWT is valid).
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData } = await userClient.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) return json({ error: 'Sign in to add items' }, 401);

  if (!(await withinRateLimit(userId))) {
    return json({ error: 'Too many links at once. Try again in a minute.' }, 429);
  }

  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Body must be JSON' }, 400);
  }
  const rawUrl = body.url?.trim();
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl) || rawUrl.length > 2048) {
    return json({ error: 'Send a full http(s) link' }, 400);
  }

  const canonicalUrl = canonicalizeUrl(rawUrl);

  // 1. Shared cache.
  const cached = await readCache(canonicalUrl);
  if (cached && !body.captured) return json({ product: cached, from: 'cache' });

  // 2. What the extension captured in the user's browser.
  const captured = sanitizeCaptured(body.captured, canonicalUrl);
  if (captured && captured.title) {
    // Only fill the cache from captures when there is nothing fresher from a fetch,
    // so one user cannot overwrite good shared data.
    if (!cached) await writeCache(captured);
    return json({ product: captured, from: 'extension' });
  }
  if (cached) return json({ product: cached, from: 'cache' });

  // 3. One honest fetch.
  let product: ProductData = { canonicalUrl, domain: domainOf(canonicalUrl), source: 'none', confidence: 'low' };
  let blocked = false;
  try {
    const page = await fetchPage(rawUrl);
    if (page.status >= 400) {
      blocked = page.status === 401 || page.status === 403 || page.status === 429 || page.status === 503;
    } else if (page.html) {
      product = { ...extractFromHtml(page.html, page.finalUrl), canonicalUrl };
      // 4. Shopify stores expose clean product JSON.
      if (product.price === undefined && /cdn\.shopify\.com|Shopify\.theme/.test(page.html)) {
        product = await fillFromShopify(page.finalUrl, product);
      }
    }
  } catch (err) {
    console.warn('fetch failed', canonicalUrl, String(err));
  }

  // 5. TODO: LLM extraction from cleaned page text when LLM_EXTRACTION=on and confidence is low.

  if (product.confidence !== 'low') await writeCache(product);
  return json({ product, from: 'fetch', blocked });
});

// ---------------------------------------------------------------------------

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

async function withinRateLimit(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - 60_000).toISOString();
  const { count } = await admin
    .from('resolve_requests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', since);
  if ((count ?? 0) >= RATE_LIMIT_PER_MINUTE) return false;
  await admin.from('resolve_requests').insert({ user_id: userId });
  return true;
}

async function readCache(canonicalUrl: string): Promise<ProductData | null> {
  const since = new Date(Date.now() - CACHE_DAYS * 86_400_000).toISOString();
  const { data } = await admin
    .from('products')
    .select('*')
    .eq('canonical_url', canonicalUrl)
    .gte('fetched_at', since)
    .maybeSingle();
  if (!data) return null;
  return {
    canonicalUrl: data.canonical_url,
    domain: data.domain,
    title: data.title ?? undefined,
    description: data.description ?? undefined,
    brand: data.brand ?? undefined,
    image: data.image_url ?? undefined,
    price: data.price === null ? undefined : Number(data.price),
    currency: data.currency ?? undefined,
    source: data.source,
    confidence: data.confidence,
  };
}

async function writeCache(p: ProductData): Promise<void> {
  const { error } = await admin.from('products').upsert(
    {
      canonical_url: p.canonicalUrl,
      domain: p.domain,
      title: p.title ?? null,
      description: p.description ?? null,
      brand: p.brand ?? null,
      image_url: p.image ?? null,
      price: p.price ?? null,
      currency: p.currency ?? null,
      source: p.source,
      confidence: p.confidence,
      fetched_at: new Date().toISOString(),
    },
    { onConflict: 'canonical_url' },
  );
  if (error) console.warn('cache write failed', error.message);
}

function sanitizeCaptured(c: Partial<ProductData> | undefined, canonicalUrl: string): ProductData | null {
  if (!c || typeof c !== 'object') return null;
  const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
  const image = text(c.image, 2048);
  const price = typeof c.price === 'number' && Number.isFinite(c.price) && c.price >= 0 ? c.price : undefined;
  const currency = typeof c.currency === 'string' && /^[A-Z]{3}$/.test(c.currency) ? c.currency : undefined;
  const title = text(c.title, 300);
  return {
    canonicalUrl,
    domain: domainOf(canonicalUrl),
    title,
    description: text(c.description, 1000),
    brand: text(c.brand, 120),
    image: image && /^https?:\/\//.test(image) ? image : undefined,
    price,
    currency,
    source: c.source ?? 'none',
    confidence: title && price !== undefined ? 'high' : title ? 'medium' : 'low',
  };
}

async function fetchPage(url: string): Promise<{ status: number; html?: string; finalUrl: string }> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(current);
    const res = await fetch(current, {
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location')!, current).toString();
      await res.body?.cancel();
      continue;
    }
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.includes('html')) {
      await res.body?.cancel();
      return { status: res.status, finalUrl: current };
    }
    return { status: res.status, html: await readLimited(res), finalUrl: current };
  }
  throw new Error('Too many redirects');
}

async function readLimited(res: Response): Promise<string> {
  const reader = res.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader.cancel();
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.length;
  }
  return new TextDecoder().decode(all);
}

async function fillFromShopify(pageUrl: string, current: ProductData): Promise<ProductData> {
  const u = new URL(pageUrl);
  const handle = u.pathname.match(/\/products\/([^/?#]+)/)?.[1];
  if (!handle) return current;
  try {
    const jsonUrl = `${u.origin}/products/${handle}.json`;
    await assertPublicUrl(jsonUrl);
    const res = await fetch(jsonUrl, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    });
    if (!res.ok) return current;
    const fromJson = extractFromShopifyJson(await res.json(), current.canonicalUrl);
    return {
      ...fromJson,
      title: current.title ?? fromJson.title,
      image: current.image ?? fromJson.image,
      currency: fromJson.currency ?? current.currency,
    };
  } catch {
    return current;
  }
}
