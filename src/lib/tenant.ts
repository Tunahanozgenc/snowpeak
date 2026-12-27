import type { PisteStatusCode, ShopFeatures, ShopPublic, ShopThemeConfig } from './types.ts';
import { getPublicEnv, isProductionRuntime } from './env.ts';
import { getAnonClient, getServiceClient, hasServiceRoleKey } from './supabase.ts';

const DEFAULT_FEATURES: ShopFeatures = {
  arabic: false,
  wizard: true,
  coupons: false,
  weather: false,
  push: false,
  show_prices: true,
};

const DEFAULT_THEME: ShopThemeConfig = {
  bg: '#0A0C0F',
  surface: '#1A222B',
  accent: '#FFB591',
  cta: '#F05A1A',
  text: '#E6EDF3',
  muted: '#8B98A5',
};

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{3,8}$/;
const DEMO_SLUG = 'snowpeak-palandoken';

interface RawShopRow {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  theme_config: Record<string, unknown> | null;
  features: Record<string, unknown> | null;
  whatsapp_number: string | null;
  google_maps_url: string | null;
  google_review_url?: string | null;
  manual_snow_depth_cm?: number | null;
  peak_mode_enabled?: boolean | null;
  peak_multiplier_percent?: number | null;
  peak_mode_note?: string | null;
  hotel_delivery_enabled?: boolean | null;
  hotel_delivery_fee?: number | string | null;
  damage_protection_fee?: number | string | null;
  google_rating?: number | string | null;
  google_review_count?: number | null;
}

export function normalizeHostname(hostHeader: string | null): string {
  if (!hostHeader) return '';
  const first = hostHeader.split(',')[0]?.trim().toLowerCase() ?? '';
  if (!first) return '';

  let host = first;
  if (host.startsWith('[')) {
    const closingIdx = host.indexOf(']');
    if (closingIdx !== -1) {
      host = host.slice(0, closingIdx + 1);
    }
  } else {
    const colonIdx = host.indexOf(':');
    if (colonIdx !== -1) {
      host = host.slice(0, colonIdx);
    }
  }

  return host.replace(/\.+$/, '').replace(/^www\./, '');
}

export function isCloudflarePreviewHost(hostname: string): boolean {
  if (!hostname) return false;
  return hostname.endsWith('.workers.dev') || hostname.endsWith('.pages.dev');
}

export function isLocalDevHost(hostname: string): boolean {
  if (!hostname) return false;
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '::1' ||
    hostname.endsWith('.localhost') ||
    isCloudflarePreviewHost(hostname)
  );
}

function sanitizeThemeConfig(raw: Record<string, unknown> | null | undefined): ShopThemeConfig {
  const result: ShopThemeConfig = { ...DEFAULT_THEME };
  if (!raw || typeof raw !== 'object') return result;

  const colorKeys = ['bg', 'surface', 'accent', 'cta', 'text', 'muted'] as const;
  for (const key of colorKeys) {
    const val = raw[key];
    if (typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim())) {
      result[key] = val.trim();
    }
  }
  if (typeof raw.latitude === 'number' && Number.isFinite(raw.latitude)) {
    result.latitude = raw.latitude;
  }
  if (typeof raw.longitude === 'number' && Number.isFinite(raw.longitude)) {
    result.longitude = raw.longitude;
  }
  if (typeof raw.address === 'string' && raw.address.trim()) {
    result.address = raw.address.trim().slice(0, 240);
  }
  if (typeof raw.instagramHandle === 'string' && raw.instagramHandle.trim()) {
    result.instagramHandle = raw.instagramHandle.trim().slice(0, 64);
  }
  if (typeof raw.workingHours === 'string' && raw.workingHours.trim()) {
    result.workingHours = raw.workingHours.trim().slice(0, 64);
  }
  if (typeof raw.heroImageUrl === 'string' && (raw.heroImageUrl.startsWith('https://') || raw.heroImageUrl.startsWith('/'))) {
    result.heroImageUrl = raw.heroImageUrl.trim().slice(0, 500);
  }
  if (typeof raw.atelierImageUrl === 'string' && (raw.atelierImageUrl.startsWith('https://') || raw.atelierImageUrl.startsWith('/'))) {
    result.atelierImageUrl = raw.atelierImageUrl.trim().slice(0, 500);
  }
  if (typeof raw.announcementEnabled === 'boolean') {
    result.announcementEnabled = raw.announcementEnabled;
  }
  if (typeof raw.announcementText === 'string' && raw.announcementText.trim()) {
    result.announcementText = raw.announcementText.trim().slice(0, 180);
  }
  if (Array.isArray(raw.outOfStockSizes)) {
    result.outOfStockSizes = raw.outOfStockSizes
      .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      .map((s) => s.trim().slice(0, 40))
      .slice(0, 40);
  }
  if (typeof raw.groupDiscountPercent === 'number' && Number.isFinite(raw.groupDiscountPercent)) {
    result.groupDiscountPercent = Math.min(50, Math.max(0, Math.round(raw.groupDiscountPercent)));
  }
  if (raw.pisteStatuses && typeof raw.pisteStatuses === 'object' && !Array.isArray(raw.pisteStatuses)) {
    const validCodes = new Set<PisteStatusCode>(['open', 'windy', 'maintenance', 'night', 'closed']);
    const cleaned: Record<string, PisteStatusCode> = {};
    for (const [k, v] of Object.entries(raw.pisteStatuses as Record<string, unknown>)) {
      if (typeof k === 'string' && k.trim() && typeof v === 'string' && validCodes.has(v as PisteStatusCode)) {
        cleaned[k.trim().slice(0, 40)] = v as PisteStatusCode;
      }
    }
    result.pisteStatuses = cleaned;
  }
  return result;
}

function sanitizeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function toFiniteNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const num = Number(raw);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function sanitizeFeatures(raw: Record<string, unknown> | null | undefined): ShopFeatures {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_FEATURES };
  return {
    arabic: typeof raw.arabic === 'boolean' ? raw.arabic : DEFAULT_FEATURES.arabic,
    wizard: typeof raw.wizard === 'boolean' ? raw.wizard : DEFAULT_FEATURES.wizard,
    coupons: typeof raw.coupons === 'boolean' ? raw.coupons : DEFAULT_FEATURES.coupons,
    weather: typeof raw.weather === 'boolean' ? raw.weather : DEFAULT_FEATURES.weather,
    push: typeof raw.push === 'boolean' ? raw.push : DEFAULT_FEATURES.push,
    show_prices:
      typeof raw.show_prices === 'boolean' ? raw.show_prices : DEFAULT_FEATURES.show_prices,
  };
}

function toShopPublic(row: RawShopRow): ShopPublic {
  const manualDepth = toFiniteNumber(row.manual_snow_depth_cm);
  const peakMultiplier = toFiniteNumber(row.peak_multiplier_percent);
  const hotelFee = toFiniteNumber(row.hotel_delivery_fee);
  const damageFee = toFiniteNumber(row.damage_protection_fee);
  const googleRating = toFiniteNumber(row.google_rating);
  const googleReviewCount = toFiniteNumber(row.google_review_count);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    logo_url: row.logo_url ?? null,
    theme_config: sanitizeThemeConfig(row.theme_config),
    features: sanitizeFeatures(row.features),
    whatsapp_number: row.whatsapp_number ?? null,
    google_maps_url: row.google_maps_url ?? null,
    google_review_url: sanitizeHttpsUrl(row.google_review_url),
    manual_snow_depth_cm:
      manualDepth !== null && manualDepth >= 0 && manualDepth <= 1000 ? Math.round(manualDepth) : null,
    peak_mode_enabled: Boolean(row.peak_mode_enabled),
    peak_multiplier_percent:
      peakMultiplier !== null && peakMultiplier >= 0 && peakMultiplier <= 100
        ? Math.round(peakMultiplier)
        : 15,
    peak_mode_note:
      typeof row.peak_mode_note === 'string' && row.peak_mode_note.trim()
        ? row.peak_mode_note.trim().slice(0, 180)
        : null,
    hotel_delivery_enabled:
      typeof row.hotel_delivery_enabled === 'boolean' ? row.hotel_delivery_enabled : true,
    hotel_delivery_fee: hotelFee !== null && hotelFee >= 0 ? hotelFee : 0,
    damage_protection_fee: damageFee !== null && damageFee >= 0 ? damageFee : 150,
    google_rating:
      googleRating !== null && googleRating >= 1 && googleRating <= 5
        ? Math.round(googleRating * 10) / 10
        : 4.9,
    google_review_count:
      googleReviewCount !== null && googleReviewCount >= 0 ? Math.trunc(googleReviewCount) : 128,
  };
}

const PUBLIC_COLUMNS =
  'id,slug,name,logo_url,theme_config,features,whatsapp_number,google_maps_url,google_review_url,manual_snow_depth_cm,peak_mode_enabled,peak_multiplier_percent,peak_mode_note,hotel_delivery_enabled,hotel_delivery_fee,damage_protection_fee,google_rating,google_review_count';

function extractRequestHostname(
  request: Request,
  isProd: boolean
): string {
  const hostHeader = normalizeHostname(request.headers.get('host'));
  if (hostHeader) return hostHeader;

  if (!isProd) {
    const forwardedHost = normalizeHostname(request.headers.get('x-forwarded-host'));
    if (forwardedHost) return forwardedHost;
  }

  try {
    return normalizeHostname(new URL(request.url).hostname);
  } catch {
    return '';
  }
}

function logTenantFailure(
  hostname: string,
  isProd: boolean,
  reason: string,
  envOverrides?: Record<string, string | undefined>
): void {
  console.error(
    '[tenant]',
    JSON.stringify({
      hostname,
      isProd,
      hasSupabaseUrl: Boolean(getPublicEnv('PUBLIC_SUPABASE_URL', envOverrides)),
      hasAnonKey: Boolean(getPublicEnv('PUBLIC_SUPABASE_ANON_KEY', envOverrides)),
      hasServiceRoleKey: hasServiceRoleKey(envOverrides),
      reason,
    })
  );
}

export async function resolveTenant(
  request: Request,
  envOverrides?: Record<string, string | undefined>
): Promise<ShopPublic | null> {
  const isProd = isProductionRuntime(envOverrides);
  const hostname = extractRequestHostname(request, isProd);
  if (!hostname) return null;

  const allowFallback = (!isProd && isLocalDevHost(hostname)) || isCloudflarePreviewHost(hostname);
  const serviceAvailable = hasServiceRoleKey(envOverrides);

  if (serviceAvailable) {
    try {
      const service = getServiceClient(envOverrides);
      const byDomain = await service.selectSingle<RawShopRow>('shops', {
        columns: PUBLIC_COLUMNS,
        eq: { domain: hostname },
      });
      if (byDomain) {
        return toShopPublic(byDomain);
      }

      if (allowFallback) {
        const demo = await service.selectSingle<RawShopRow>('shops', {
          columns: PUBLIC_COLUMNS,
          eq: { slug: DEMO_SLUG },
        });
        if (demo) return toShopPublic(demo);

        const firstActive = await service.selectSingle<RawShopRow>('shops', {
          columns: PUBLIC_COLUMNS,
          order: 'created_at.asc',
        });
        if (firstActive) return toShopPublic(firstActive);
      }

      logTenantFailure(hostname, isProd, 'domain_not_found', envOverrides);
      return null;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'service_lookup_error';
      logTenantFailure(hostname, isProd, msg, envOverrides);
      if (!allowFallback) {
        return null;
      }
    }
  }

  if (!allowFallback) {
    logTenantFailure(hostname, isProd, 'no_service_key_and_no_fallback', envOverrides);
    return null;
  }

  try {
    const anon = getAnonClient(envOverrides);
    const demoPublic = await anon.selectSingle<RawShopRow>('shops_public', {
      columns: PUBLIC_COLUMNS,
      eq: { slug: DEMO_SLUG },
    });
    if (demoPublic) return toShopPublic(demoPublic);

    const firstPublic = await anon.selectSingle<RawShopRow>('shops_public', {
      columns: PUBLIC_COLUMNS,
    });
    if (firstPublic) return toShopPublic(firstPublic);

    logTenantFailure(hostname, isProd, 'public_fallback_empty', envOverrides);
    return null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'anon_lookup_error';
    logTenantFailure(hostname, isProd, msg, envOverrides);
    return null;
  }
}

export function buildThemeCssVars(theme: ShopThemeConfig): string {
  const entries: Array<[string, string | undefined]> = [
    ['--color-bg', theme.bg],
    ['--color-surface', theme.surface],
    ['--color-accent', theme.accent],
    ['--color-cta', theme.cta],
    ['--color-text', theme.text],
    ['--color-muted', theme.muted],
  ];

  const declarations: string[] = [];
  for (const [varName, value] of entries) {
    if (typeof value === 'string' && HEX_COLOR_REGEX.test(value.trim())) {
      declarations.push(`${varName}: ${value.trim()};`);
    }
  }
  return declarations.join(' ');
}
