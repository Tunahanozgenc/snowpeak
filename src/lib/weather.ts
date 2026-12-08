import type { WeatherData } from './types.ts';

const PALANDOKEN_LAT = '39.854';
const PALANDOKEN_LON = '41.281';
const YR_NO_URL = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${PALANDOKEN_LAT}&lon=${PALANDOKEN_LON}`;
const USER_AGENT = 'SnowPeakPalandoken/1.0 (+https://snowpeak-palandoken.example)';
const CACHE_TTL_SECONDS = 1800; // 30 minutes
const CACHE_TTL_MS = CACHE_TTL_SECONDS * 1000;
const CACHE_KEY_URL = 'https://weather-cache.internal/palandoken-compact-v1';

let memoryCache: { data: WeatherData; expiresAt: number } | null = null;

interface YrTimeseriesEntry {
  data?: {
    instant?: {
      details?: {
        air_temperature?: number;
        wind_speed?: number;
      };
    };
    next_1_hours?: {
      summary?: {
        symbol_code?: string;
      };
    };
    next_6_hours?: {
      summary?: {
        symbol_code?: string;
      };
    };
  };
}

interface YrCompactPayload {
  properties?: {
    meta?: {
      updated_at?: string;
    };
    timeseries?: YrTimeseriesEntry[];
  };
}

function getDefaultCache(): Cache | null {
  try {
    const cacheStorage = (globalThis as { caches?: { default?: Cache } }).caches;
    return cacheStorage?.default ?? null;
  } catch {
    return null;
  }
}

function buildFallbackWeather(): WeatherData {
  return {
    tempC: -4,
    windKmh: 18,
    symbolCode: 'snow',
    pisteStatus: 'open',
    updatedAt: new Date().toISOString(),
    source: 'fallback',
  };
}

function parseYrPayload(payload: YrCompactPayload): WeatherData | null {
  const first = payload.properties?.timeseries?.[0];
  const details = first?.data?.instant?.details;
  if (!details || typeof details.air_temperature !== 'number') {
    return null;
  }

  const tempC = Math.round(details.air_temperature * 10) / 10;
  const windMs = typeof details.wind_speed === 'number' ? details.wind_speed : 0;
  const windKmh = Math.round(windMs * 3.6);
  const symbolCode =
    first?.data?.next_1_hours?.summary?.symbol_code ??
    first?.data?.next_6_hours?.summary?.symbol_code ??
    'cloudy';

  const pisteStatus: WeatherData['pisteStatus'] = windKmh >= 55 ? 'caution' : 'open';
  const updatedAt = payload.properties?.meta?.updated_at ?? new Date().toISOString();

  return {
    tempC,
    windKmh,
    symbolCode,
    pisteStatus,
    updatedAt,
    source: 'yr.no',
  };
}

export async function getPalandokenWeather(): Promise<WeatherData> {
  const now = Date.now();
  if (memoryCache && memoryCache.expiresAt > now) {
    return memoryCache.data;
  }

  const cfCache = getDefaultCache();
  if (cfCache) {
    try {
      const cachedRes = await cfCache.match(CACHE_KEY_URL);
      if (cachedRes) {
        const cachedData = (await cachedRes.json()) as WeatherData;
        memoryCache = { data: cachedData, expiresAt: now + CACHE_TTL_MS };
        return cachedData;
      }
    } catch {
      // Ignore cache read error
    }
  }

  try {
    const res = await fetch(YR_NO_URL, {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(3000),
    });

    if (res.ok) {
      const payload = (await res.json()) as YrCompactPayload;
      const parsed = parseYrPayload(payload);
      if (parsed) {
        memoryCache = { data: parsed, expiresAt: now + CACHE_TTL_MS };

        if (cfCache) {
          try {
            const cacheRes = new Response(JSON.stringify(parsed), {
              headers: {
                'Content-Type': 'application/json',
                'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
              },
            });
            await cfCache.put(CACHE_KEY_URL, cacheRes);
          } catch {
            // Ignore cache write error
          }
        }

        return parsed;
      }
    }
  } catch {
    // Timeout or network failure: serve stale memory cache if present, else fallback
  }

  if (memoryCache) {
    return memoryCache.data;
  }

  return buildFallbackWeather();
}
