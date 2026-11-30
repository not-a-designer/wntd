import { createClient } from '@supabase/supabase-js';
import { extractFromSignals, type PageSignals, type ProductData } from '@wntd/extractor';
import { config } from './config';

// Keep the session in extension storage (popups have no lasting localStorage of their own in Firefox).
const storage = {
  getItem: async (k: string) => ((await chrome.storage.local.get(k))[k] as string | undefined) ?? null,
  setItem: async (k: string, v: string) => chrome.storage.local.set({ [k]: v }),
  removeItem: async (k: string) => chrome.storage.local.remove(k),
};
const sb = createClient(config.supabaseUrl, config.supabaseKey, {
  auth: { storage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const views = ['signin', 'loading', 'save', 'done', 'error'] as const;
function show(view: (typeof views)[number]) {
  for (const v of views) $(`view-${v}`).hidden = v !== view;
}
function fail(message: string) {
  $('error-text').textContent = message;
  show('error');
}

let product: ProductData | null = null;
let pageUrl = '';

async function readActiveTab(): Promise<{ url: string; signals: PageSignals | null }> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url || !/^https?:/.test(tab.url)) return { url: tab?.url ?? '', signals: null };
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    const [res] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => (globalThis as unknown as { __wntdSignals: unknown }).__wntdSignals,
    });
    return { url: tab.url, signals: (res?.result as PageSignals) ?? null };
  } catch {
    // Some pages (browser stores, PDFs) can't be scripted: we still save the link.
    return { url: tab.url, signals: null };
  }
}

async function start() {
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    $<HTMLAnchorElement>('signup-link').href = `${config.siteUrl}/login`;
    show('signin');
    return;
  }
  show('loading');

  const tab = await readActiveTab();
  pageUrl = tab.url;
  if (!/^https?:/.test(pageUrl)) return fail('Open a product page in a shop, then click WNTD again.');

  product = tab.signals ? extractFromSignals(tab.signals) : null;

  const { data: lists, error } = await sb
    .from('lists')
    .select('id,title')
    .is('archived_at', null)
    .order('created_at', { ascending: false });
  if (error) return fail(error.message);
  if (!lists?.length) {
    $('no-lists').hidden = false;
    $<HTMLAnchorElement>('new-list-link').href = `${config.siteUrl}/lists`;
  }

  const select = $<HTMLSelectElement>('list');
  select.replaceChildren(...lists.map((l) => new Option(l.title, l.id)));
  const last = (await chrome.storage.local.get('lastListId'))['lastListId'] as string | undefined;
  if (last && lists.some((l) => l.id === last)) select.value = last;

  $<HTMLInputElement>('title').value = product?.title ?? '';
  $<HTMLInputElement>('price').value = product?.price?.toString() ?? '';
  $('currency').textContent = product?.currency ?? '';
  const img = $<HTMLImageElement>('image');
  img.hidden = !product?.image;
  if (product?.image) img.src = product.image;
  $('hint').hidden = !!product?.title;
  show('save');
}

$('signin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $<HTMLInputElement>('email').value.trim();
  const password = $<HTMLInputElement>('password').value;
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    $('signin-error').textContent = error.message;
    return;
  }
  await start();
});

$('save-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const listId = $<HTMLSelectElement>('list').value;
  const title = $<HTMLInputElement>('title').value.trim();
  if (!listId || !title) return;
  const priceText = $<HTMLInputElement>('price').value.trim();
  const price = priceText ? Number.parseFloat(priceText) : null;
  $<HTMLButtonElement>('save-btn').disabled = true;

  // Share what we read with the cache so other people adding this link get it instantly.
  if (product) {
    void sb.functions.invoke('resolve-url', { body: { url: pageUrl, captured: product } }).catch(() => undefined);
  }

  const { count } = await sb.from('items').select('id', { count: 'exact', head: true }).eq('list_id', listId);
  const { error } = await sb.from('items').insert({
    list_id: listId,
    title,
    url: pageUrl,
    image_url: product?.image ?? null,
    price: price !== null && Number.isFinite(price) ? price : null,
    currency: product?.currency ?? null,
    notes: $<HTMLInputElement>('notes').value.trim() || null,
    position: count ?? 0,
  });
  $<HTMLButtonElement>('save-btn').disabled = false;
  if (error) return fail(error.message);

  await chrome.storage.local.set({ lastListId: listId });
  $<HTMLAnchorElement>('open-list').href = `${config.siteUrl}/lists/${listId}`;
  show('done');
});

$('signout').addEventListener('click', async () => {
  await sb.auth.signOut();
  show('signin');
});
$('retry').addEventListener('click', () => void start());

void start();
