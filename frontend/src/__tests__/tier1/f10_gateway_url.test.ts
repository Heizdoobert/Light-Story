import { describe, it, expect, afterEach, vi } from 'vitest';
import { getGatewayUrl } from '@/lib/utils/gateway-url';

const DEV = 'https://dev.example';
const PROD = 'https://prod.example';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getGatewayUrl', () => {
  it('uses the dev URL outside production', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', `${DEV}/`);
    expect(getGatewayUrl()).toBe(DEV);
  });

  it('falls back to the dev URL when production URL is missing', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', DEV);
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL_PRODUCTION', '');
    expect(getGatewayUrl()).toBe(DEV);
  });

  it('prefers the production URL in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', DEV);
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL_PRODUCTION', `${PROD}/`);
    expect(getGatewayUrl()).toBe(PROD);
  });

  it('rejects missing production configuration', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', '');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL_PRODUCTION', '');
    expect(getGatewayUrl).toThrow('Configure a valid gateway origin');
  });

  it('falls back to the localhost dev URL outside production when none is configured', () => {
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', '');
    expect(getGatewayUrl()).toBe('http://localhost:8787');
  });

  it.each([
    'http://gateway.example',
    'relative/path',
    'https://user:password@gateway.example',
    'https://gateway.example/other',
    'https://gateway.example?query=1',
    'https://gateway.example#fragment',
    'https://*.example',
  ])('rejects invalid production origin %s even with a valid secondary origin', (configured) => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL', DEV);
    vi.stubEnv('NEXT_PUBLIC_GATEWAY_URL_PRODUCTION', configured);
    expect(getGatewayUrl).toThrow('Configure a valid gateway origin');
  });
});
