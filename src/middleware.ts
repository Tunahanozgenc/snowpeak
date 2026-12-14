import { defineMiddleware } from 'astro:middleware';
import { parseCookies } from './lib/auth.ts';
import { getAdminPath, isProductionRuntime, setCloudflareRuntimeEnv } from './lib/env.ts';
import {
  createAdminPathNotFoundResponse,
  resolveAdminPathRequest,
} from './lib/admin-path-routing.ts';
import { resolveTenant } from './lib/tenant.ts';

let cfEnvHydrated = false;
async function hydrateCloudflareEnv(): Promise<void> {
  if (cfEnvHydrated) return;
  cfEnvHydrated = true;
  try {
    const mod = (await import('cloudflare:workers')) as { env?: Record<string, unknown> };
    if (mod?.env) {
      setCloudflareRuntimeEnv(mod.env);
    }
  } catch {
    // Non-Cloudflare runtime (Node unit tests / local Vite)
  }
}

const STATIC_PREFIXES = ['/_astro/', '/fonts/', '/icons/'];
const STATIC_EXACT = new Set([
  '/robots.txt',
  '/manifest.webmanifest',
  '/sw.js',
]);
const REF_CODE_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const REF_COOKIE_NAME = 'ref_source';
const REF_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function isStaticAssetPath(pathname: string): boolean {
  if (STATIC_EXACT.has(pathname)) return true;
  if (pathname.startsWith('/favicon.')) return true;
  return STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isAdminPath(pathname: string): boolean {
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/')
  );
}

function isAdminPagePath(pathname: string, basePath: string): boolean {
  return pathname === basePath || pathname.startsWith(`${basePath}/`);
}

function applyResponseHeaders(
  response: Response,
  isAdmin: boolean,
  refCookieHeader: string | null
): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set(
    'Permissions-Policy',
    isAdmin
      ? 'camera=(self), microphone=(), geolocation=()'
      : 'camera=(), microphone=(), geolocation=()'
  );

  if (isAdmin) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    headers.set('Cache-Control', 'private, no-store');
  }
  if (refCookieHeader) {
    headers.append('Set-Cookie', refCookieHeader);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function buildRefCookieHeader(refCode: string): string {
  const secure = isProductionRuntime() ? '; Secure' : '';
  return `${REF_COOKIE_NAME}=${encodeURIComponent(refCode)}; Max-Age=${REF_COOKIE_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
}

export const onRequest = defineMiddleware(async (context, next) => {
  await hydrateCloudflareEnv();
  const url = new URL(context.request.url);
  const { pathname } = url;
  const adminPath = getAdminPath();
  const adminPathResolution = resolveAdminPathRequest(
    pathname,
    adminPath,
    context.locals.isInternalAdminRewrite === true
  );

  if (isStaticAssetPath(pathname)) {
    return next();
  }

  const adminRoute =
    isAdminPath(pathname) || isAdminPagePath(pathname, adminPath);
  if (adminPathResolution.action === 'not-found') {
    return applyResponseHeaders(createAdminPathNotFoundResponse(), true, null);
  }

  let refCookieHeader: string | null = null;
  const refQuery = url.searchParams.get('ref')?.trim();
  if (refQuery && REF_CODE_REGEX.test(refQuery)) {
    context.locals.refSource = refQuery;
    refCookieHeader = buildRefCookieHeader(refQuery);
  } else {
    const cookies = parseCookies(context.request);
    const existingRef = cookies[REF_COOKIE_NAME]?.trim();
    if (existingRef && REF_CODE_REGEX.test(existingRef)) {
      context.locals.refSource = existingRef;
    }
  }

  if (
    pathname.startsWith('/api/') &&
    (context.request.method === 'POST' ||
      context.request.method === 'PATCH' ||
      context.request.method === 'DELETE')
  ) {
    const reqOrigin = context.request.headers.get('origin');
    if (reqOrigin && reqOrigin !== url.origin) {
      return applyResponseHeaders(
        new Response(JSON.stringify({ error: 'csrf_origin_mismatch' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        }),
        adminRoute,
        refCookieHeader
      );
    }
  }

  let shop = null;
  try {
    shop = await resolveTenant(context.request);
  } catch {
    shop = null;
  }

  if (!shop) {
    const notFoundResponse = pathname.startsWith('/api/')
      ? new Response(JSON.stringify({ error: 'shop_not_found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        })
      : new Response(
          '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 — Not Found</title></head><body style="margin:0;background:#0F1419;color:#E6EDF3;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh"><main style="text-align:center;padding:24px"><h1 style="margin:0 0 8px">404</h1><p style="margin:0;color:#8B98A5">Store not found.</p></main></body></html>',
          {
            status: 404,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }
        );
    return applyResponseHeaders(notFoundResponse, adminRoute, refCookieHeader);
  }

  context.locals.shop = shop;

  if (pathname === '/') {
    const target = `/tr/${url.search}`;
    const redirectResponse = context.redirect(target, 302);
    return applyResponseHeaders(redirectResponse, false, refCookieHeader);
  }

  if (adminPathResolution.action === 'rewrite') {
    context.locals.isInternalAdminRewrite = true;
    const rewritten = await context.rewrite(`${adminPathResolution.pathname}${url.search}`);
    return applyResponseHeaders(rewritten, true, refCookieHeader);
  }

  const response = await next();
  return applyResponseHeaders(response, adminRoute, refCookieHeader);
});
