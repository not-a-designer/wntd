// Blocks fetches to private, loopback and link-local addresses so a pasted
// link can't make our server reach internal services (SSRF).

const BLOCKED_HOSTS = /(^|\.)(localhost|local|internal|intranet|home|lan|corp)$/i;

export async function assertPublicUrl(url: string): Promise<void> {
  const u = new URL(url);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Only http(s) links');
  if (u.port && u.port !== '80' && u.port !== '443') throw new Error('Non-standard port');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTS.test(host)) throw new Error('Blocked host');

  const addresses: string[] = [];
  if (isIpLiteral(host)) {
    addresses.push(host);
  } else {
    for (const type of ['A', 'AAAA'] as const) {
      try {
        addresses.push(...(await Deno.resolveDns(host, type)));
      } catch {
        // No record of this type.
      }
    }
    if (addresses.length === 0) throw new Error('Host does not resolve');
  }
  if (addresses.some(isPrivateAddress)) throw new Error('Private address');
}

function isIpLiteral(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':');
}

export function isPrivateAddress(ip: string): boolean {
  if (ip.includes(':')) {
    const v = ip.toLowerCase();
    if (v === '::1' || v === '::') return true;
    if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
    const mapped = v.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? isPrivateAddress(mapped[1]) : false;
  }
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}
