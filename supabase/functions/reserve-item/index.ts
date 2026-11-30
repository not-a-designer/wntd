// reserve-item: reserves a gift through the reserve_item() RPC (which holds all
// the rules), then emails guests a confirmation with their cancel link.
// Guests call this without an account, so the gateway JWT check is off for it
// (see config.jsonc); the RPC still runs as the caller, never as the service role.

import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendEmail } from '../_shared/mailer.ts';
import { reservationEmail } from '../_shared/emails/reservation.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = (Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY'))!;
const SERVICE_KEY = (Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY'))!;
const SITE_URL = (Deno.env.get('SITE_URL') ?? 'http://localhost:4200').replace(/\/$/, '');
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface Body {
  token?: string;
  itemId?: string;
  quantity?: number;
  guestName?: string;
  guestEmail?: string;
  message?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Body must be JSON' }, 400);
  }
  if (!body.token || !body.itemId) return json({ error: 'Missing list or item' }, 400);

  // Act as the caller: a signed-in user's JWT if there is one, otherwise anonymous.
  const bearer = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const isJwt = bearer.split('.').length === 3;
  const caller = createClient(SUPABASE_URL, ANON_KEY, {
    global: isJwt ? { headers: { Authorization: `Bearer ${bearer}` } } : {},
    auth: { persistSession: false },
  });

  const { data, error } = await caller.rpc('reserve_item', {
    p_token: body.token,
    p_item_id: body.itemId,
    p_quantity: body.quantity ?? 1,
    p_guest_name: body.guestName ?? null,
    p_guest_email: body.guestEmail ?? null,
    p_message: body.message ?? null,
  });
  if (error) {
    const status = error.code === 'P0002' ? 404 : error.code === '22023' || error.code === 'P0001' ? 400 : 500;
    if (status === 500) console.error('reserve_item failed', error);
    return json({ error: status === 500 ? 'Could not reserve right now. Try again.' : error.message }, status);
  }

  const result = data as { reservation_id: string; cancel_token: string; delivery_address: string | null };
  let emailedTo: string | null = null;
  try {
    emailedTo = await emailGuest(result.reservation_id, body.token);
  } catch (err) {
    // The reservation stands even if the email fails; the dialog still shows the cancel link.
    console.error('confirmation email failed', String(err));
  }

  return json({ ...result, emailed_to: emailedTo });
});

/** Emails the guest (not signed-in users) their confirmation. Returns the address used. */
async function emailGuest(reservationId: string, shareToken: string): Promise<string | null> {
  const { data: r, error } = await admin
    .from('reservations')
    .select('quantity, guest_name, guest_email, cancel_token, items(title, url, image_url, lists(title, owner_id, delivery_address))')
    .eq('id', reservationId)
    .single();
  if (error) throw error;
  if (!r?.guest_email) return null;

  const item = r.items as unknown as {
    title: string;
    url: string | null;
    image_url: string | null;
    lists: { title: string; owner_id: string; delivery_address: string | null };
  };
  const { data: owner } = await admin.from('profiles').select('display_name').eq('id', item.lists.owner_id).single();

  await sendEmail(
    reservationEmail({
      to: r.guest_email,
      guestName: r.guest_name,
      ownerName: owner?.display_name ?? null,
      listTitle: item.lists.title,
      itemTitle: item.title,
      itemUrl: item.url && /^https?:\/\//.test(item.url) ? item.url : null,
      itemImage: item.image_url && /^https:\/\//.test(item.image_url) ? item.image_url : null,
      quantity: r.quantity,
      deliveryAddress: item.lists.delivery_address,
      listUrl: `${SITE_URL}/l/${encodeURIComponent(shareToken)}`,
      cancelUrl: `${SITE_URL}/cancel/${r.cancel_token}`,
    }),
  );
  return r.guest_email;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
