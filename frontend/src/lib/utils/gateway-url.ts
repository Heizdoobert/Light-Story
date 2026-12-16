export function getConfiguredGatewayOrigin(): string | undefined {
  const production = process.env.NODE_ENV === 'production';
  const configured = production
    ? process.env.NEXT_PUBLIC_GATEWAY_URL_PRODUCTION || process.env.NEXT_PUBLIC_GATEWAY_URL
    : process.env.NEXT_PUBLIC_GATEWAY_URL || 'http://localhost:8787';

  // The origin also appears in CSP. Accept a literal host and optional port only.
  if (!configured || !/^https?:\/\/[a-z0-9.:[\]-]+\/*$/i.test(configured)) return undefined;
  try {
    const url = new URL(configured);
    if (production && url.protocol !== 'https:') return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

export function getGatewayUrl(): string {
  const origin = getConfiguredGatewayOrigin();
  if (!origin) {
    throw new TypeError('Configure a valid gateway origin. Production requires HTTPS.');
  }
  return origin;
}