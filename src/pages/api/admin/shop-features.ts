import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { ShopFeatures } from '../../../lib/types.ts';
import { shopFeaturesPatchSchema } from '../../../lib/validation.ts';

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
}

export const PATCH: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return json({ error: 'shop_not_found' }, 404);
  }

  const auth = await requireAdminSession(request, shop.id, {
    allowedRoles: ['owner'],
  });
  if (!auth.session) {
    return json({ error: auth.status === 401 ? 'unauthorized' : 'forbidden' }, auth.status);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400, auth.session.setCookies);
  }

  const parsed = shopFeaturesPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const patchKeys = Object.entries(parsed.data).filter(([, val]) => val !== undefined);
  if (patchKeys.length === 0) {
    return json({ error: 'empty_patch' }, 400, auth.session.setCookies);
  }

  const nextFeatures: ShopFeatures = {
    ...shop.features,
    ...Object.fromEntries(patchKeys),
  };

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const updated = await userClient.update<{ id: string; features: ShopFeatures }>(
      'shops',
      {
        features: nextFeatures,
        updated_at: new Date().toISOString(),
      },
      {
        eq: { id: shop.id },
      }
    );

    if (!updated[0]) {
      return json({ error: 'shop_update_failed' }, 500, auth.session.setCookies);
    }

    return json({ features: updated[0].features }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'shop_update_failed' }, 500, auth.session.setCookies);
  }
};
