import test from 'node:test';
import assert from 'node:assert/strict';
import { signLeadToken, verifyLeadToken } from '../../src/lib/auth.ts';
import { isProductionRuntime } from '../../src/lib/env.ts';
import {
  isFeatureEnabled,
  maskPriceForShop,
  requireApiFeature,
  requirePageFeature,
} from '../../src/lib/flags.ts';
import { checkRateLimit, getClientIp } from '../../src/lib/rate-limit.ts';
import {
  isCloudflarePreviewHost,
  isLocalDevHost,
  normalizeHostname,
  resolveTenant,
} from '../../src/lib/tenant.ts';
import { verifyTurnstileToken } from '../../src/lib/turnstile.ts';
import type { ShopPublic } from '../../src/lib/types.ts';

function makeShop(overrides: Partial<ShopPublic['features']> = {}): ShopPublic {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'snowpeak-palandoken',
    name: 'SnowPeak Palandöken',
    logo_url: null,
    theme_config: {},
    features: {
      arabic: false,
      wizard: true,
      coupons: false,
      weather: false,
      push: false,
      show_prices: true,
      ...overrides,
    },
    whatsapp_number: null,
    google_maps_url: null,
  };
}

test('tenant: normalizeHostname strips www and isCloudflarePreviewHost detects workers.dev / pages.dev', () => {
  assert.equal(normalizeHostname('WWW.SnowPeak.com:443'), 'snowpeak.com');
  assert.equal(isCloudflarePreviewHost('snowpeak.ozgenctunahan.workers.dev'), true);
  assert.equal(isCloudflarePreviewHost('snowpeak.pages.dev'), true);
  assert.equal(isCloudflarePreviewHost('custom-domain.com'), false);
});

test('tenant: resolveTenant falls back to default store on workers.dev in production without exact domain match', async () => {
  const originalFetch = globalThis.fetch;
  const demoRow = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'snowpeak-palandoken',
    name: 'SnowPeak Palandöken',
    logo_url: null,
    theme_config: {},
    features: { arabic: true, wizard: true, coupons: true, weather: true, push: true, show_prices: true },
    whatsapp_number: null,
    google_maps_url: null,
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('domain=eq.')) {
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (url.includes('slug=eq.snowpeak-palandoken')) {
      return new Response(JSON.stringify([demoRow]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  try {
    const req = new Request('https://snowpeak.ozgenctunahan.workers.dev/tr/', {
      headers: { host: 'snowpeak.ozgenctunahan.workers.dev' },
    });
    const shop = await resolveTenant(req, {
      PUBLIC_SUPABASE_URL: 'https://mock.supabase.co',
      PUBLIC_SUPABASE_ANON_KEY: 'mock-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'mock-service-key',
      NODE_ENV: 'production',
    });
    assert.ok(shop);
    assert.equal(shop.slug, 'snowpeak-palandoken');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('tenant: normalizeHostname and isLocalDevHost handle ports, IPv6, trailing dots, and evil hosts', () => {
  assert.equal(normalizeHostname('LocalHost:4322'), 'localhost');
  assert.equal(normalizeHostname('snowpeak.example.'), 'snowpeak.example');
  assert.equal(normalizeHostname('[::1]:4322'), '[::1]');
  assert.equal(normalizeHostname('a.example, b.example'), 'a.example');
  assert.equal(normalizeHostname(null), '');

  assert.equal(isLocalDevHost('localhost'), true);
  assert.equal(isLocalDevHost('127.0.0.1'), true);
  assert.equal(isLocalDevHost('[::1]'), true);
  assert.equal(isLocalDevHost('shop.localhost'), true);
  assert.equal(isLocalDevHost('preview.workers.dev'), true);
  assert.equal(isLocalDevHost('unknown-evil-tenant.example'), false);
});

test('tenant: resolveTenant returns null for unknown hostnames and ignores X-Forwarded-Host in production', async () => {
  const evilReq = new Request('https://unknown-evil-tenant.example/tr/', {
    headers: {
      host: 'unknown-evil-tenant.example',
      'x-forwarded-host': 'localhost',
    },
  });

  const devUnknown = await resolveTenant(evilReq, {
    NODE_ENV: 'development',
    ENVIRONMENT: 'development',
    SUPABASE_SERVICE_ROLE_KEY: '',
  });
  assert.equal(devUnknown, null);

  const spoofedReq = new Request('https://unknown-evil-tenant.example/tr/', {
    headers: {
      'x-forwarded-host': 'localhost',
    },
  });
  const prodSpoofed = await resolveTenant(spoofedReq, {
    NODE_ENV: 'production',
    ENVIRONMENT: 'production',
    SUPABASE_SERVICE_ROLE_KEY: '',
  });
  assert.equal(prodSpoofed, null);
});

test('flags: server-side feature enforcement and price masking', async () => {
  const disabledShop = makeShop({
    arabic: false,
    coupons: false,
    show_prices: false,
  });

  assert.equal(isFeatureEnabled(disabledShop, 'wizard'), true);
  assert.equal(isFeatureEnabled(disabledShop, 'coupons'), false);

  const pageRes = requirePageFeature(disabledShop, 'coupons');
  assert.ok(pageRes);
  assert.equal(pageRes.status, 404);

  const apiRes = requireApiFeature(disabledShop, 'coupons');
  assert.ok(apiRes);
  assert.equal(apiRes.status, 403);
  const body = (await apiRes.json()) as { error: string; feature: string };
  assert.equal(body.error, 'feature_disabled');
  assert.equal(body.feature, 'coupons');

  assert.equal(maskPriceForShop(disabledShop, 400), null);
  assert.equal(maskPriceForShop(makeShop({ show_prices: true }), 400), 400);
});

test('turnstile: fails closed in production when secret missing, allows dev_bypass in dev', async () => {
  const prodRes = await verifyTurnstileToken(undefined, '1.2.3.4', {
    NODE_ENV: 'production',
    ENVIRONMENT: 'production',
    TURNSTILE_SECRET_KEY: '',
  });
  assert.deepEqual(prodRes, { ok: false, mode: 'rejected' });

  const devRes = await verifyTurnstileToken(undefined, '127.0.0.1', {
    NODE_ENV: 'development',
    ENVIRONMENT: 'development',
    TURNSTILE_SECRET_KEY: '',
  });
  assert.deepEqual(devRes, { ok: true, mode: 'dev_bypass' });
});

test('rate-limit: enforces quota and extracts client IP without throwing on high cardinality', () => {
  const key = `test-quota:${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  const third = checkRateLimit(key, 2, 60_000);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);

  const req = new Request('https://snowpeak.example/api/leads', {
    headers: { 'cf-connecting-ip': '198.51.100.42' },
  });
  assert.equal(getClientIp(req), '198.51.100.42');
});

test('auth: lead HMAC token signs and verifies per leadId and shopId', async () => {
  const leadId = '33333333-3333-4333-8333-333333333333';
  const shopId = '11111111-1111-4111-8111-111111111111';
  const env = { NODE_ENV: 'development', SUPABASE_SERVICE_ROLE_KEY: 'test-hmac-secret' };

  const token = await signLeadToken(leadId, shopId, env);
  assert.ok(token.length > 16);
  assert.equal(await verifyLeadToken(leadId, shopId, token, env), true);
  assert.equal(await verifyLeadToken(leadId, shopId, `${token}x`, env), false);
  assert.equal(await verifyLeadToken(leadId, '22222222-2222-4222-8222-222222222222', token, env), false);
  assert.equal(await verifyLeadToken(leadId, shopId, '', env), false);
});

test('env: isProductionRuntime respects NODE_ENV and ENVIRONMENT overrides', () => {
  assert.equal(isProductionRuntime({ NODE_ENV: 'production' }), true);
  assert.equal(isProductionRuntime({ ENVIRONMENT: 'production' }), true);
  assert.equal(isProductionRuntime({ NODE_ENV: 'development', ENVIRONMENT: 'preview' }), false);
  assert.equal(isProductionRuntime({ NODE_ENV: 'test' }), false);
});

test('tenant: resolveTenant falls back to shops_public in dev when service_role throws, but fails closed in production', async () => {
  const originalFetch = globalThis.fetch;
  const demoRow = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'snowpeak-palandoken',
    name: 'SnowPeak Palandöken',
    logo_url: null,
    theme_config: { bg: '#0F1419', cta: '#F97316' },
    features: { arabic: true, wizard: true, coupons: true, weather: true, push: true, show_prices: true },
    whatsapp_number: null,
    google_maps_url: null,
  };

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/rest/v1/shops?')) {
      return new Response(
        JSON.stringify({ code: '42501', message: 'permission denied for table shops' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/rest/v1/shops_public?')) {
      return new Response(JSON.stringify([demoRow]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  try {
    const sharedEnv = {
      PUBLIC_SUPABASE_URL: 'https://mock.supabase.co',
      PUBLIC_SUPABASE_ANON_KEY: 'mock-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'mock-service-key',
    };

    const devLocalReq = new Request('http://localhost:4322/tr/', {
      headers: { host: 'localhost:4322' },
    });
    const devShop = await resolveTenant(devLocalReq, {
      ...sharedEnv,
      NODE_ENV: 'development',
    });
    assert.ok(devShop);
    assert.equal(devShop.slug, 'snowpeak-palandoken');
    assert.equal(devShop.features.arabic, true);

    const devUnknownReq = new Request('http://unknown-evil-tenant.example/tr/', {
      headers: { host: 'unknown-evil-tenant.example' },
    });
    const devUnknownShop = await resolveTenant(devUnknownReq, {
      ...sharedEnv,
      NODE_ENV: 'development',
    });
    assert.equal(devUnknownShop, null);

    const prodLocalReq = new Request('http://localhost:4322/tr/', {
      headers: { host: 'localhost:4322' },
    });
    const prodShop = await resolveTenant(prodLocalReq, {
      ...sharedEnv,
      NODE_ENV: 'production',
    });
    assert.equal(prodShop, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
