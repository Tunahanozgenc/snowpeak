import { getEnv } from 'astro/env/runtime';

export type PublicEnvKey =
  | 'PUBLIC_SUPABASE_URL'
  | 'PUBLIC_SUPABASE_ANON_KEY'
  | 'PUBLIC_TURNSTILE_SITE_KEY';

let cfRuntimeEnv: Record<string, unknown> | null = null;

export function setCloudflareRuntimeEnv(env: Record<string, unknown> | null | undefined): void {
  if (env && typeof env === 'object') {
    cfRuntimeEnv = env;
  }
}

function normalizeEnvValue(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readImportMetaEnv(key: string): string | undefined {
  try {
    const metaEnv = (import.meta as { env?: Record<string, unknown> } | undefined)?.env;
    return normalizeEnvValue(metaEnv?.[key]);
  } catch {
    return undefined;
  }
}

function readProcessEnv(key: string): string | undefined {
  try {
    if (typeof process !== 'undefined' && process?.env) {
      return normalizeEnvValue(process.env[key]);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function getServerEnv(
  key: string,
  overrides?: Record<string, string | undefined>
): string | undefined {
  if (overrides && Object.prototype.hasOwnProperty.call(overrides, key)) {
    return normalizeEnvValue(overrides[key]);
  }

  if (cfRuntimeEnv) {
    const cfVal = normalizeEnvValue(cfRuntimeEnv[key]);
    if (cfVal !== undefined) return cfVal;
  }

  try {
    const runtimeVal = normalizeEnvValue(getEnv(key));
    if (runtimeVal !== undefined) return runtimeVal;
  } catch {
    // Ignore when astro/env/runtime is unavailable
  }

  const metaVal = readImportMetaEnv(key);
  if (metaVal !== undefined) return metaVal;

  return readProcessEnv(key);
}

export function getPublicEnv(
  key: PublicEnvKey,
  overrides?: Record<string, string | undefined>
): string | undefined {
  return getServerEnv(key, overrides);
}

export function isDemoMode(overrides?: Record<string, string | undefined>): boolean {
  return getServerEnv('PUBLIC_IS_DEMO', overrides)?.toLowerCase() === 'true';
}

export function getAdminPath(overrides?: Record<string, string | undefined>): string {
  const raw = getServerEnv('ADMIN_PATH', overrides)?.trim() ?? '/shop-owner-access';
  const path = raw.startsWith('/') ? raw : `/${raw}`;
  if (!/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path) || path.startsWith('/api/')) {
    return '/shop-owner-access';
  }
  return path;
}

export interface CloudflareKvLike {
  get(key: string, type?: 'text' | 'json'): Promise<unknown>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export function getCloudflareKv(bindingName = 'SESSION'): CloudflareKvLike | null {
  if (!cfRuntimeEnv) return null;
  const candidate = cfRuntimeEnv[bindingName];
  if (
    candidate &&
    typeof candidate === 'object' &&
    typeof (candidate as CloudflareKvLike).get === 'function' &&
    typeof (candidate as CloudflareKvLike).put === 'function'
  ) {
    return candidate as CloudflareKvLike;
  }
  return null;
}

export function isProductionRuntime(
  overrides?: Record<string, string | undefined>
): boolean {
  if (overrides) {
    const overrideNodeEnv = normalizeEnvValue(overrides.NODE_ENV);
    const overrideEnv = normalizeEnvValue(overrides.ENVIRONMENT);
    if (overrideNodeEnv !== undefined || overrideEnv !== undefined) {
      return overrideNodeEnv === 'production' || overrideEnv === 'production';
    }
  }

  try {
    const metaEnv = (import.meta as { env?: Record<string, unknown> } | undefined)?.env;
    if (metaEnv?.DEV === true) {
      return false;
    }
    if (metaEnv?.PROD === true) {
      return true;
    }
  } catch {
    // Ignore
  }

  const nodeEnv = getServerEnv('NODE_ENV');
  const envName = getServerEnv('ENVIRONMENT');
  return nodeEnv === 'production' || envName === 'production';
}
