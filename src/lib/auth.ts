import type { ShopRole } from './types.ts';
import { getServerEnv, isProductionRuntime } from './env.ts';
import { getAuthUser, getUserClient, refreshAccessToken } from './supabase.ts';

export const ACCESS_COOKIE_NAME = 'sp_sb_access';
export const REFRESH_COOKIE_NAME = 'sp_sb_refresh';
const DEV_FALLBACK_HMAC_SECRET = 'snowpeak-dev-lead-hmac-secret-not-for-prod';

export interface AdminSession {
  userId: string;
  email?: string;
  role: ShopRole;
  accessToken: string;
  setCookies: string[];
}

export interface AdminSessionResult {
  session: AdminSession | null;
  status: 200 | 401 | 403;
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get('cookie');
  const cookies: Record<string, string> = {};
  if (!header) return cookies;

  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

function buildCookieString(
  name: string,
  value: string,
  maxAgeSeconds: number,
  envOverrides?: Record<string, string | undefined>
): string {
  const secure = isProductionRuntime(envOverrides) ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; HttpOnly; SameSite=Lax${secure}`;
}

export function buildAuthCookies(
  accessToken: string,
  refreshToken: string,
  expiresIn = 3600,
  envOverrides?: Record<string, string | undefined>
): string[] {
  const accessMaxAge = Math.max(60, Math.trunc(expiresIn));
  const refreshMaxAge = 60 * 60 * 24 * 30;
  return [
    buildCookieString(ACCESS_COOKIE_NAME, accessToken, accessMaxAge, envOverrides),
    buildCookieString(REFRESH_COOKIE_NAME, refreshToken, refreshMaxAge, envOverrides),
  ];
}

export function buildClearAuthCookies(
  envOverrides?: Record<string, string | undefined>
): string[] {
  return [
    buildCookieString(ACCESS_COOKIE_NAME, '', 0, envOverrides),
    buildCookieString(REFRESH_COOKIE_NAME, '', 0, envOverrides),
  ];
}

export function appendCookiesToResponse(
  response: Response,
  cookies: ReadonlyArray<string>
): Response {
  if (cookies.length === 0) return response;
  const headers = new Headers(response.headers);
  for (const cookie of cookies) {
    headers.append('Set-Cookie', cookie);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function requireAdminSession(
  request: Request,
  shopId: string,
  options?: {
    allowedRoles?: ShopRole[];
    envOverrides?: Record<string, string | undefined>;
  }
): Promise<AdminSessionResult> {
  const envOverrides = options?.envOverrides;
  const allowedRoles: ShopRole[] = options?.allowedRoles ?? ['owner', 'staff'];
  const cookies = parseCookies(request);

  const authHeader = request.headers.get('authorization');
  const bearerToken =
    authHeader && authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : undefined;

  let accessToken = bearerToken || cookies[ACCESS_COOKIE_NAME];
  const refreshToken = cookies[REFRESH_COOKIE_NAME];
  let setCookies: string[] = [];

  let user: Awaited<ReturnType<typeof getAuthUser>> = null;
  if (accessToken) {
    try {
      user = await getAuthUser(accessToken, envOverrides);
    } catch {
      user = null;
    }
  }

  if (!user && refreshToken) {
    try {
      const refreshed = await refreshAccessToken(refreshToken, envOverrides);
      accessToken = refreshed.accessToken;
      user = refreshed.user;
      setCookies = buildAuthCookies(
        refreshed.accessToken,
        refreshed.refreshToken,
        refreshed.expiresIn,
        envOverrides
      );
    } catch {
      return { session: null, status: 401 };
    }
  }

  if (!user || !accessToken) {
    return { session: null, status: 401 };
  }

  try {
    const userClient = getUserClient(accessToken, envOverrides);
    const membership = await userClient.selectSingle<{ role: ShopRole }>('shop_users', {
      columns: 'role',
      eq: {
        shop_id: shopId,
        user_id: user.id,
      },
    });

    if (!membership || !allowedRoles.includes(membership.role)) {
      return { session: null, status: 403 };
    }

    return {
      status: 200,
      session: {
        userId: user.id,
        email: user.email,
        role: membership.role,
        accessToken,
        setCookies,
      },
    };
  } catch {
    return { session: null, status: 403 };
  }
}

function getLeadHmacSecret(
  envOverrides?: Record<string, string | undefined>
): string {
  const serviceKey = getServerEnv('SUPABASE_SERVICE_ROLE_KEY', envOverrides);
  if (serviceKey) return serviceKey;

  if (isProductionRuntime(envOverrides)) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY for lead token signing');
  }
  return DEV_FALLBACK_HMAC_SECRET;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function computeLeadMac(
  leadId: string,
  shopId: string,
  envOverrides?: Record<string, string | undefined>
): Promise<string> {
  const secret = getLeadHmacSecret(envOverrides);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const payload = new TextEncoder().encode(`lead:${shopId}:${leadId}`);
  const sig = await crypto.subtle.sign('HMAC', key, payload);
  return toBase64Url(new Uint8Array(sig));
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signLeadToken(
  leadId: string,
  shopId: string,
  envOverrides?: Record<string, string | undefined>
): Promise<string> {
  return computeLeadMac(leadId, shopId, envOverrides);
}

export async function verifyLeadToken(
  leadId: string,
  shopId: string,
  token: string | null | undefined,
  envOverrides?: Record<string, string | undefined>
): Promise<boolean> {
  if (!token || typeof token !== 'string') return false;
  const trimmed = token.trim();
  if (!trimmed) return false;
  const expected = await computeLeadMac(leadId, shopId, envOverrides);
  return constantTimeEquals(trimmed, expected);
}
