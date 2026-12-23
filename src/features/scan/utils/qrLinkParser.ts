export type ParsedVemtapQr =
  | { kind: 'deal'; dealId: string }
  | { kind: 'product'; productId: string }
  | { kind: 'branchProducts'; branchId: string }
  | { kind: 'business'; code: string }
  | { kind: 'voucher'; claimIdOrCode: string }
  | { kind: 'giftReject'; token: string }
  | { kind: 'referral'; code: string; audience: 'customer' | 'business' }
  | { kind: 'externalVemtap'; url: string }
  | { kind: 'unsupported'; raw: string };

const CLAIM_CODE_PATTERN = /^VEM[A-Z0-9-]{4,}$/i;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isVemtapUrl(url: URL): boolean {
  if (url.protocol === 'vemtap:') return true;
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  return /(^|\.)vemtap\./i.test(url.hostname);
}

/**
 * Parses a scanned QR string or pasted link/code into an in-app destination.
 */
export function parseVemtapQr(rawValue: string): ParsedVemtapQr {
  const raw = rawValue.trim();
  if (!raw) return { kind: 'unsupported', raw };

  if (CLAIM_CODE_PATTERN.test(raw)) {
    return { kind: 'voucher', claimIdOrCode: raw };
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    if (UUID_PATTERN.test(raw)) {
      return { kind: 'voucher', claimIdOrCode: raw };
    }
    return { kind: 'unsupported', raw };
  }

  if (!isVemtapUrl(url)) {
    return { kind: 'unsupported', raw };
  }

  // For custom scheme `vemtap://deals/123`, host is `deals` and pathname is `/123`.
  const combinedPath =
    url.protocol === 'vemtap:'
      ? `/${[url.hostname, url.pathname.replace(/^\/+/, '')].filter(Boolean).join('/')}`
      : url.pathname;
  const segments = combinedPath
    .split('/')
    .map(segment => segment.trim())
    .filter(Boolean);

  if (segments[0] === 'deals' && segments[1]) {
    return { kind: 'deal', dealId: decodeURIComponent(segments[1]) };
  }
  if (segments[0] === 'products' && segments[1]) {
    return { kind: 'product', productId: decodeURIComponent(segments[1]) };
  }
  if (segments[0] === 'branches' && segments[1] && segments[2] === 'products') {
    return { kind: 'branchProducts', branchId: decodeURIComponent(segments[1]) };
  }
  if (segments[0] === 'store' && segments[1]) {
    return { kind: 'branchProducts', branchId: decodeURIComponent(segments[1]) };
  }
  if (
    (segments[0] === 'business' ||
      segments[0] === 'businesses' ||
      segments[0] === 'b' ||
      segments[0] === 'join') &&
    segments[1]
  ) {
    return { kind: 'business', code: decodeURIComponent(segments[1]) };
  }
  if (
    (segments[0] === 'voucher' && segments[1] === 'redeem' && segments[2]) ||
    (segments[0] === 'redeem' && segments[1]) ||
    (segments[0] === 'claims' && segments[1] === 'redeem' && segments[2])
  ) {
    const id = segments[0] === 'redeem' ? segments[1] : segments[2];
    return { kind: 'voucher', claimIdOrCode: decodeURIComponent(id) };
  }
  if (
    segments[0] === 'offers' &&
    segments[1] === 'gift' &&
    segments[2] &&
    segments[3] === 'reject'
  ) {
    return { kind: 'giftReject', token: decodeURIComponent(segments[2]) };
  }

  const ref = url.searchParams.get('ref')?.trim();
  if (ref && (segments[0] === 'auth-code' || segments[0] === 'business-auth')) {
    return {
      kind: 'referral',
      code: ref,
      audience: segments[0] === 'business-auth' ? 'business' : 'customer',
    };
  }

  return { kind: 'externalVemtap', url: raw };
}
