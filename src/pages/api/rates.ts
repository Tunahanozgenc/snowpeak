import type { APIRoute } from 'astro';
import {
  FALLBACK_CURRENCY_RATES,
  sanitizeCurrencyRates,
} from '../../lib/currency';

const RATE_CACHE_KEY = 'https://snowpeak.internal/api/rates-v1';
const RATE_CACHE_TTL = 60 * 60 * 24;

function jsonResponse(rates: Record<string, number>, fallback: boolean): Response {
  return new Response(JSON.stringify({ base: 'TRY', rates, fallback }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${RATE_CACHE_TTL}, stale-while-revalidate=3600`,
    },
  });
}

export const GET: APIRoute = async () => {
  const edgeCache =
    typeof caches !== 'undefined'
      ? (caches as CacheStorage & { default?: Cache }).default
      : undefined;
  try {
    if (edgeCache) {
      const cachedResponse = await edgeCache.match(RATE_CACHE_KEY);
      if (cachedResponse) return cachedResponse;
    }
  } catch {
    // Continue to the upstream request if the runtime cache is unavailable.
  }

  let rates = { ...FALLBACK_CURRENCY_RATES };
  let fallback = false;
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/TRY', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`Exchange rate provider returned ${response.status}`);
    const payload = (await response.json()) as {
      result?: string;
      base_code?: string;
      rates?: Record<string, unknown>;
    };
    if (payload.result !== 'success' || payload.base_code !== 'TRY' || !payload.rates) {
      throw new Error('Exchange rate provider returned an invalid payload');
    }
    rates = sanitizeCurrencyRates({
      TRY: 1,
      USD: payload.rates.USD,
      EUR: payload.rates.EUR,
      RUB: payload.rates.RUB,
    });
    fallback = false;
  } catch {
    // Fixed fallback rates keep displayed prices informational if upstream is unavailable.
    fallback = true;
  }

  const response = jsonResponse(rates, fallback);
  if (!fallback && edgeCache) {
    try {
      await edgeCache.put(
        RATE_CACHE_KEY,
        new Response(response.clone().body, {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${RATE_CACHE_TTL}`,
          },
        })
      );
    } catch {
      // The response remains usable without the edge cache.
    }
  }
  return response;
};
