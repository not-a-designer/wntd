// Sends email through Resend in production (RESEND_API_KEY set) or, locally,
// through the Supabase stack's Mailpit catcher (view it at http://127.0.0.1:54324).

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const EMAIL_FROM = Deno.env.get('EMAIL_FROM') ?? 'WNTD <gifts@wntd.app>';
// Container name of the local mail catcher, reachable from the edge runtime.
const MAILPIT_URL = Deno.env.get('MAILPIT_URL') ?? 'http://supabase_inbucket_WNTD:8025';

export async function sendEmail(email: Email): Promise<void> {
  if (RESEND_API_KEY) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: EMAIL_FROM, to: [email.to], subject: email.subject, html: email.html, text: email.text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return;
  }

  const from = parseFrom(EMAIL_FROM);
  const res = await fetch(`${MAILPIT_URL}/api/v1/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      From: { Email: from.email, Name: from.name },
      To: [{ Email: email.to }],
      Subject: email.subject,
      HTML: email.html,
      Text: email.text,
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) throw new Error(`Mailpit ${res.status}: ${await res.text()}`);
}

function parseFrom(from: string): { name: string; email: string } {
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m ? { name: m[1], email: m[2] } : { name: '', email: from.trim() };
}
