import type { APIRoute } from 'astro';
import { z } from 'zod';
import { requireApiFeature } from '../../../lib/flags';
import { checkRateLimit, getClientIp } from '../../../lib/rate-limit';
import { getServiceClient, SupabaseError } from '../../../lib/supabase';
import { verifyTurnstileToken } from '../../../lib/turnstile';
import { pushSubscribeSchema } from '../../../lib/validation';

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

export const POST: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return jsonResponse({ error: 'shop_not_found' }, 404);
  }

  const featureBlocked = requireApiFeature(shop, 'push');
  if (featureBlocked) return featureBlocked;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`push-sub:${shop.id}:${ip}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    const retryAfter = Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000));
    return jsonResponse(
      { error: 'rate_limited' },
      429,
      { 'Retry-After': String(retryAfter) }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const parsed = pushSubscribeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: 'validation_error',
        details: z.flattenError(parsed.error),
      },
      400
    );
  }

  const input = parsed.data;
  const turnstile = await verifyTurnstileToken(input.turnstileToken, ip);
  if (!turnstile.ok) {
    return jsonResponse({ error: 'turnstile_failed' }, 403);
  }

  try {
    const service = getServiceClient();
    await service.upsert(
      'push_subscriptions',
      {
        shop_id: shop.id,
        endpoint: input.endpoint,
        p256dh: input.keys.p256dh,
        auth: input.keys.auth,
        device_type: input.deviceType,
      },
      { onConflict: 'endpoint', returning: false }
    );

    return jsonResponse({ ok: true }, 201);
  } catch (err) {
    const status = err instanceof SupabaseError ? 502 : 500;
    console.error('[api/push/subscribe] Subscription failed', { status });
    return jsonResponse({ error: 'internal_error' }, status);
  }
};
