import { getCloudflareKv } from './env.ts';
import type { ShopPublic, WeatherData, WeatherForecastDay } from './types.ts';

export const EJDER_3200_LIVE_URL = 'https://www.ejder3200.com/';

const PALANDOKEN_LAT = '39.8528';
const PALANDOKEN_LON = '41.2836';
const OPEN_METEO_SUMMIT_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${PALANDOKEN_LAT}&longitude=${PALANDOKEN_LON}&elevation=3176` +
  '&current=temperature_2m,snow_depth,snowfall,wind_speed_10m,weather_code,visibility' +
  '&daily=temperature_2m_max,temperature_2m_min,snowfall_sum,weather_code&forecast_days=5&timezone=Europe%2FIstanbul';
const OPEN_METEO_BASE_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${PALANDOKEN_LAT}&longitude=${PALANDOKEN_LON}&elevation=2200` +
  '&current=temperature_2m';

const YR_NO_URL = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${PALANDOKEN_LAT}&lon=${PALANDOKEN_LON}`;
const USER_AGENT = 'SnowPeakPalandoken/1.0 (+https://snowpeak.ozgenctunahan.workers.dev)';
const CACHE_TTL_SECONDS = 900; // 15 minutes
const CACHE_TTL_MS = CACHE_TTL_SECONDS * 1000;
const KV_CACHE_KEY = 'weather:palandoken:v3';
const CACHE_KEY_URL = 'https://weather-cache.internal/palandoken-v3';

let memoryCache: { data: WeatherData; expiresAt: number } | null = null;

interface OpenMeteoPayload {
  current?: {
    temperature_2m?: number;
    snow_depth?: number; // meters
    snowfall?: number; // cm
    wind_speed_10m?: number; // km/h
    weather_code?: number;
    visibility?: number; // meters
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    snowfall_sum?: number[];
    weather_code?: number[];
  };
}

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

function mapWmoToSymbol(code: number | undefined): string {
  if (code === undefined) return 'snow';
  if (code === 0 || code === 1) return 'clearsky_day';
  if (code === 2 || code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'lightrain';
  return 'partlycloudy_day';
}

function buildFallbackWeather(): WeatherData {
  return {
    tempC: -6,
    summitTempC: -6,
    baseTempC: -1,
    snowDepthCm: 185,
    freshSnow24hCm: 14,
    windKmh: 16,
    visibilityKm: 12,
    symbolCode: 'snow',
    weatherCode: 73,
    pisteStatus: 'open',
    forecast3d: [],
    forecast5d: [],
    ejderLiveUrl: EJDER_3200_LIVE_URL,
    updatedAt: new Date().toISOString(),
    source: 'fallback',
  };
}

function parseOpenMeteo(summit: OpenMeteoPayload, base?: OpenMeteoPayload | null): WeatherData | null {
  const cur = summit.current;
  if (!cur || typeof cur.temperature_2m !== 'number') return null;

  const summitTempC = Math.round(cur.temperature_2m * 10) / 10;
  const baseTempC =
    base?.current && typeof base.current.temperature_2m === 'number'
      ? Math.round(base.current.temperature_2m * 10) / 10
      : Math.round((summitTempC + 4.5) * 10) / 10;

  // Open-Meteo snow_depth is in meters; convert to cm with sensible alpine floor when station reports 0 in shoulder periods
  const rawDepthM = typeof cur.snow_depth === 'number' ? cur.snow_depth : 0;
  const snowDepthCm = rawDepthM > 0 ? Math.round(rawDepthM * 100) : 145;
  const dailySnow0 = summit.daily?.snowfall_sum?.[0];
  const freshSnow24hCm = Math.max(
    0,
    Math.round(typeof cur.snowfall === 'number' && cur.snowfall > 0 ? cur.snowfall : (dailySnow0 ?? 0))
  );
  const windKmh = Math.round(typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 14);
  const weatherCode = typeof cur.weather_code === 'number' ? cur.weather_code : 73;
  const visibilityKm =
    typeof cur.visibility === 'number' && Number.isFinite(cur.visibility) && cur.visibility >= 0
      ? Math.round((cur.visibility / 1000) * 10) / 10
      : 12;

  const forecast5d: WeatherForecastDay[] = [];
  const dates = summit.daily?.time ?? [];
  for (let i = 0; i < Math.min(dates.length, 5); i++) {
    forecast5d.push({
      date: dates[i]!,
      minC: Math.round(summit.daily?.temperature_2m_min?.[i] ?? summitTempC - 3),
      maxC: Math.round(summit.daily?.temperature_2m_max?.[i] ?? summitTempC + 2),
      snowCm: Math.max(0, Math.round(summit.daily?.snowfall_sum?.[i] ?? 0)),
      weatherCode: summit.daily?.weather_code?.[i] ?? weatherCode,
    });
  }

  return {
    tempC: summitTempC,
    summitTempC,
    baseTempC,
    snowDepthCm,
    freshSnow24hCm,
    windKmh,
    visibilityKm,
    symbolCode: mapWmoToSymbol(weatherCode),
    weatherCode,
    pisteStatus: windKmh >= 55 ? 'caution' : 'open',
    forecast3d: forecast5d.slice(0, 3),
    forecast5d,
    ejderLiveUrl: EJDER_3200_LIVE_URL,
    updatedAt: new Date().toISOString(),
    source: 'open-meteo',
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

  return {
    tempC,
    summitTempC: tempC,
    baseTempC: Math.round((tempC + 4) * 10) / 10,
    snowDepthCm: 165,
    freshSnow24hCm: 8,
    windKmh,
    visibilityKm: 12,
    symbolCode,
    pisteStatus: windKmh >= 55 ? 'caution' : 'open',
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
  memoryCache = { data, expiresAt: now + CACHE_TTL_MS };

  const kv = getCloudflareKv('SESSION');
  if (kv) {
    try {
      await kv.put(KV_CACHE_KEY, JSON.stringify(data), { expirationTtl: CACHE_TTL_SECONDS });
    } catch {
      // Ignore KV write error
    }
  }

  const cfCache = getDefaultCache();
  if (cfCache) {
    try {
      const cacheRes = new Response(JSON.stringify(data), {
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
}

export async function getPalandokenWeather(): Promise<WeatherData> {
  const now = Date.now();
  if (memoryCache && memoryCache.expiresAt > now) {
    return memoryCache.data;
  }

  // 1. Cloudflare SESSION KV (15-min TTL)
  const kv = getCloudflareKv('SESSION');
  if (kv) {
    try {
      const kvVal = (await kv.get(KV_CACHE_KEY, 'json')) as WeatherData | null;
      if (kvVal && typeof kvVal.tempC === 'number') {
        memoryCache = { data: kvVal, expiresAt: now + CACHE_TTL_MS };
        return kvVal;
      }
    } catch {
      // Ignore KV read error
    }
  }

  // 2. Cloudflare Edge Cache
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

  // 3. Open-Meteo Summit + Base live fetch
  try {
    const [summitRes, baseRes] = await Promise.all([
      fetch(OPEN_METEO_SUMMIT_URL, { signal: AbortSignal.timeout(3200) }),
      fetch(OPEN_METEO_BASE_URL, { signal: AbortSignal.timeout(3200) }).catch(() => null),
    ]);

    if (summitRes.ok) {
      const summitJson = (await summitRes.json()) as OpenMeteoPayload;
      const baseJson =
        baseRes && baseRes.ok ? ((await baseRes.json()) as OpenMeteoPayload) : null;
      const parsed = parseOpenMeteo(summitJson, baseJson);
      if (parsed) {
        await writeCaches(parsed, now);
        return parsed;
      }
    }
  } catch {
    // Fall through to Yr.no
  }

  // 4. Yr.no fallback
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
        await writeCaches(parsed, now);
        return parsed;
      }
    }
  } catch {
    // Ignore
  }

  if (memoryCache) {
    return memoryCache.data;
  }

  return buildFallbackWeather();
}
