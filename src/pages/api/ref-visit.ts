import type { APIRoute } from 'astro';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '../../lib/rate-limit';
import { getServiceClient, SupabaseError } from '../../lib/supabase';
import { verifyTurnstileToken } from '../../lib/turnstile';
import { refVisitSchema } from '../../lib/validation';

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

  const ip = getClientIp(request);
  const rate = checkRateLimit(`ref-visit:${shop.id}:${ip}`, 30, 10 * 60 * 1000);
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

  const parsed = refVisitSchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonResponse(
      {
        error: 'validation_error',
        details: z.flattenError(parsed.error),
      },
      400
    );
  }

  const turnstile = await verifyTurnstileToken(parsed.data.turnstileToken, ip);
  if (!turnstile.ok) {
    return jsonResponse({ error: 'turnstile_failed' }, 403);
  }

  try {
    const service = getServiceClient();
    await service.insert(
      'ref_visits',
      {
        shop_id: shop.id,
        ref_code: parsed.data.refCode,
      },
      { returning: false }
    );

    return jsonResponse({ ok: true }, 201);
  } catch (err) {
    const status = err instanceof SupabaseError ? 502 : 500;
    console.error('[api/ref-visit] Insert failed', { status });
    return jsonResponse({ error: 'internal_error' }, status);
  }
};
