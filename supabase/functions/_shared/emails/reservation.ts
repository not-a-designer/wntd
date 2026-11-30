import type { Email } from '../mailer.ts';

export interface ReservationEmailData {
  to: string;
  guestName: string | null;
  ownerName: string | null;
  listTitle: string;
  itemTitle: string;
  itemUrl: string | null;
  itemImage: string | null;
  quantity: number;
  deliveryAddress: string | null;
  listUrl: string;
  cancelUrl: string;
}

const C = {
  bg: '#faf9f5',
  card: '#fdfcf8',
  line: '#e2e3d8',
  ink: '#34382c',
  muted: '#757b69',
  accent: '#d9543d',
  olive: '#3f4c33',
  sage: '#eceee0',
};

/** Confirmation for a guest who reserved without an account, with their cancel link. */
export function reservationEmail(d: ReservationEmailData): Email {
  const owner = d.ownerName ?? 'your friend';
  const hello = d.guestName ? `Hi ${d.guestName},` : 'Hi,';
  const what = d.quantity > 1 ? `${d.quantity} × ${d.itemTitle}` : d.itemTitle;
  const subject = `You reserved “${d.itemTitle}” for ${owner}`;

  const text = [
    hello,
    '',
    `You reserved ${what} on ${owner}’s list “${d.listTitle}”. Nobody else can take it, and ${owner} won’t know it was you.`,
    d.itemUrl ? `\nWhere to buy it: ${d.itemUrl}` : null,
    d.deliveryAddress ? `\nDelivery address:\n${d.deliveryAddress}` : null,
    `\nSee the list: ${d.listUrl}`,
    `\nChanged your mind? Cancel your reservation: ${d.cancelUrl}`,
    '',
    'WNTD · a wish from any shop',
  ]
    .filter((l) => l !== null)
    .join('\n');

  const button = (href: string, label: string, bg: string) =>
    `<a href="${esc(href)}" style="display:inline-block;background:${bg};color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 20px;border-radius:8px">${esc(label)}</a>`;

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:'DM Sans',Helvetica,Arial,sans-serif;color:${C.ink}">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg};padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
        <tr><td style="padding:0 4px 20px;font-size:22px;font-weight:700;letter-spacing:-0.5px">wntd<span style="color:${C.accent}">.</span></td></tr>
        <tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:16px;padding:28px">
          <p style="margin:0 0 4px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${C.muted}">Gift reserved</p>
          <h1 style="margin:0 0 16px;font-family:Lora,Georgia,serif;font-weight:400;font-size:28px;line-height:1.2;letter-spacing:-0.5px">It’s yours to give.</h1>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.6">${esc(hello)}<br>You reserved <strong>${esc(what)}</strong> on ${esc(owner)}’s list “${esc(d.listTitle)}”. Nobody else can take it, and ${esc(owner)} won’t know it was you.</p>
          ${
            d.itemImage
              ? `<div style="background:${C.sage};border-radius:12px;padding:16px;text-align:center;margin:0 0 16px"><img src="${esc(d.itemImage)}" alt="" width="200" style="max-width:200px;height:auto;border-radius:8px"></div>`
              : ''
          }
          ${
            d.deliveryAddress
              ? `<div style="background:${C.sage};border-radius:12px;padding:14px 16px;margin:0 0 20px;font-size:14px;line-height:1.5"><strong>Delivery address</strong><br>${esc(d.deliveryAddress).replace(/\n/g, '<br>')}</div>`
              : ''
          }
          <p style="margin:0 0 24px">
            ${d.itemUrl ? button(d.itemUrl, 'Where to buy it', C.accent) + '&nbsp;&nbsp;' : ''}${button(d.listUrl, 'See the list', C.olive)}
          </p>
          <p style="margin:0;padding-top:20px;border-top:1px solid ${C.line};font-size:13px;line-height:1.6;color:${C.muted}">
            Changed your mind? <a href="${esc(d.cancelUrl)}" style="color:${C.ink}">Cancel your reservation</a> so someone else can give it.
          </p>
        </td></tr>
        <tr><td style="padding:16px 4px;font-size:12px;color:${C.muted}">You got this email because you reserved a gift on WNTD. We don’t send anything else.</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  return { to: d.to, subject, html, text };
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
