import { getCloudflareKv } from './env.ts';
import type { ShopPublic, WeatherData } from './types.ts';

export const EJDER_3200_LIVE_URL = 'https://www.ejder3200.com/';

const SUMMIT_URL =
  'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=39.85&lon=41.28&altitude=3176';
const BASE_URL =
  'https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=39.85&lon=41.28&altitude=2200';
const USER_AGENT = 'SnowPeakPalandoken/1.0 (https://snowpeak.ozgenctunahan.workers.dev)';
const CACHE_TTL_SECONDS = 3600;
const CACHE_TTL_MS = CACHE_TTL_SECONDS * 1000;
const KV_CACHE_KEY = 'weather:palandoken:v5';
const KV_STALE_TTL_SECONDS = 60 * 60 * 24;
const CACHE_KEY_URL = 'https://weather-cache.internal/palandoken-v5';

interface CachedWeather {
  data: WeatherData;
  fetchedAt: number;
}

let memoryCache: CachedWeather | null = null;

interface YrTimeseriesEntry {
  data?: {
    instant?: {
      details?: {
        air_temperature?: number;
        wind_speed?: number;
      };
    };
    next_1_hours?: { summary?: { symbol_code?: string } };
    next_6_hours?: { summary?: { symbol_code?: string } };
  };
}

interface YrCompactPayload {
  properties?: {
    meta?: { updated_at?: string };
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

function buildUnavailableWeather(): WeatherData {
  return {
    tempC: null,
    summitTempC: null,
    baseTempC: null,
    snowDepthCm: null,
    freshSnow24hCm: null,
    windKmh: null,
    visibilityKm: null,
    symbolCode: 'cloudy',
    pisteStatus: 'unknown',
    forecast3d: [],
    forecast5d: [],
    ejderLiveUrl: EJDER_3200_LIVE_URL,
    updatedAt: new Date().toISOString(),
    source: 'unavailable',
  };
}

function parseYrPayload(payload: YrCompactPayload, basePayload?: YrCompactPayload | null): WeatherData | null {
  const first = payload.properties?.timeseries?.[0];
  const details = first?.data?.instant?.details;
  if (!details || typeof details.air_temperature !== 'number') {
    return null;
  }

  const tempC = Math.round(details.air_temperature * 10) / 10;
  const baseTemp = basePayload?.properties?.timeseries?.[0]?.data?.instant?.details?.air_temperature;
  const windMs = typeof details.wind_speed === 'number' ? details.wind_speed : null;
  const windKmh = windMs !== null ? Math.round(windMs * 3.6) : null;
  const symbolCode =
    first?.data?.next_1_hours?.summary?.symbol_code ??
    first?.data?.next_6_hours?.summary?.symbol_code ??
    'cloudy';

  return {
    tempC,
    summitTempC: tempC,
    baseTempC:
      typeof baseTemp === 'number' && Number.isFinite(baseTemp)
        ? Math.round(baseTemp * 10) / 10
        : null,
    snowDepthCm: null,
    freshSnow24hCm: null,
    windKmh,
    visibilityKm: null,
    symbolCode,
    pisteStatus: windKmh === null ? 'unknown' : windKmh >= 55 ? 'caution' : 'open',
    forecast3d: [],
    forecast5d: [],
    ejderLiveUrl: EJDER_3200_LIVE_URL,
    updatedAt: payload.properties?.meta?.updated_at ?? new Date().toISOString(),
    source: 'yr.no',
  };
}

export function applyShopWeatherOverrides(
  weather: WeatherData,
  shop?: Pick<ShopPublic, 'manual_snow_depth_cm'> | null
): WeatherData {
  const override = shop?.manual_snow_depth_cm;
  const hasOverride = typeof override === 'number' && Number.isFinite(override) && override >= 0;
  return {
    ...weather,
    snowDepthCm: hasOverride ? Math.round(override) : weather.snowDepthCm,
    manualSnowDepthCm: hasOverride ? Math.round(override) : null,
    ejderLiveUrl: weather.ejderLiveUrl ?? EJDER_3200_LIVE_URL,
  };
}

async function writeCaches(data: WeatherData, now: number): Promise<void> {
  const cached: CachedWeather = { data, fetchedAt: now };
  memoryCache = cached;

  const kv = getCloudflareKv('SESSION');
  if (kv) {
    try {
      await kv.put(KV_CACHE_KEY, JSON.stringify(cached), { expirationTtl: KV_STALE_TTL_SECONDS });
    } catch {
      // Ignore KV write error
    }
  }

  const cfCache = getDefaultCache();
  if (cfCache) {
    try {
      const cacheRes = new Response(JSON.stringify(cached), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
          Expires: new Date(now + CACHE_TTL_MS).toUTCString(),
        },
      });
      await cfCache.put(CACHE_KEY_URL, cacheRes);
    } catch {
      // Ignore cache write error
    }
  }
}

export async function getPalandokenWeather(): Promise<WeatherData> {
  const now = Date.now();
  let staleCache = memoryCache;
  if (memoryCache && memoryCache.fetchedAt + CACHE_TTL_MS > now) {
    return memoryCache.data;
  }

  const kv = getCloudflareKv('SESSION');
  if (kv) {
    try {
      const kvVal = (await kv.get(KV_CACHE_KEY, 'json')) as CachedWeather | null;
      if (kvVal?.data && kvVal.data.source !== 'unavailable') {
        staleCache = kvVal;
        if (kvVal.fetchedAt + CACHE_TTL_MS > now) {
          memoryCache = kvVal;
          return kvVal.data;
        }
      }
    } catch {
      // Ignore KV read error
    }
  }

  const cfCache = getDefaultCache();
  if (cfCache) {
    try {
      const cachedRes = await cfCache.match(CACHE_KEY_URL);
      if (cachedRes) {
        const cached = (await cachedRes.json()) as CachedWeather;
        if (cached.data?.source !== 'unavailable') {
          staleCache ??= cached;
          if (cached.fetchedAt + CACHE_TTL_MS > now) {
            memoryCache = cached;
            return cached.data;
          }
        }
      }
    } catch {
      // Ignore cache read error
    }
  }

  try {
    const fetchLocation = async (url: string): Promise<Response> => {
      const lastModified = staleCache?.data.updatedAt;
      const headers = new Headers({
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      });
      if (lastModified) {
        const modifiedDate = new Date(lastModified);
        if (!Number.isNaN(modifiedDate.getTime())) {
          headers.set('If-Modified-Since', modifiedDate.toUTCString());
        }
      }
      return fetch(url, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(5000),
      });
    };

    const [summitRes, baseRes] = await Promise.all([
      fetchLocation(SUMMIT_URL),
      fetchLocation(BASE_URL),
    ]);

    if (summitRes.status === 304 && staleCache) {
      const refreshed = { ...staleCache, fetchedAt: now };
      await writeCaches(refreshed.data, now);
      return refreshed.data;
    }

    if (summitRes.ok) {
      const summitJson = (await summitRes.json()) as YrCompactPayload;
      const baseJson =
        baseRes.status === 304
          ? null
          : baseRes.ok
            ? ((await baseRes.json()) as YrCompactPayload)
            : null;
      const parsed = parseYrPayload(summitJson, baseJson);
      if (parsed) {
        await writeCaches(parsed, now);
        return parsed;
      }
    }
  } catch {
    // Return the previous reading below when the upstream is temporarily unavailable.
  }

  if (staleCache) {
    return staleCache.data;
  }

  return buildUnavailableWeather();
}
