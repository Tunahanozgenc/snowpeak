import type { APIRoute } from 'astro';
import { appendCookiesToResponse, buildAuthCookies } from '../../../lib/auth.ts';
import { checkRateLimit, getClientIp } from '../../../lib/rate-limit.ts';
import { getUserClient, signInWithPassword } from '../../../lib/supabase.ts';
import type { ShopRole } from '../../../lib/types.ts';
import { adminLoginSchema } from '../../../lib/validation.ts';

function json(data: unknown, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export const POST: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return json({ error: 'shop_not_found' }, 404);
  }

  const clientIp = getClientIp(request);
  const rate = checkRateLimit(`admin-login:${shop.id}:${clientIp}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return json({ error: 'rate_limited', resetAt: rate.resetAt }, 429);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  const parsed = adminLoginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json({ error: 'validation_error' }, 400);
  }

  try {
    const authSession = await signInWithPassword(
      parsed.data.email,
      parsed.data.password
    );

    const userClient = getUserClient(authSession.accessToken);
    const membership = await userClient.selectSingle<{ role: ShopRole }>('shop_users', {
      columns: 'role',
      eq: {
        shop_id: shop.id,
        user_id: authSession.user.id,
      },
    });

    if (!membership || (membership.role !== 'owner' && membership.role !== 'staff')) {
      return json({ error: 'unauthorized' }, 401);
    }

    const cookies = buildAuthCookies(
      authSession.accessToken,
      authSession.refreshToken,
      authSession.expiresIn
    );

    return appendCookiesToResponse(
      json({ ok: true, role: membership.role }, 200),
      cookies
    );
  } catch {
    return json({ error: 'invalid_credentials' }, 401);
  }
};
