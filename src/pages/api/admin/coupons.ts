import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { isWithinValidityWindow } from '../../../lib/pricing.ts';
import { getServiceClient, getUserClient } from '../../../lib/supabase.ts';
import type { CouponRecord, CouponRedemptionRecord } from '../../../lib/types.ts';
import { couponRedeemSchema } from '../../../lib/validation.ts';

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
}

export const GET: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return json({ error: 'shop_not_found' }, 404);
  }

  const auth = await requireAdminSession(request, shop.id, {
    allowedRoles: ['owner', 'staff'],
  });
  if (!auth.session) {
    return json({ error: auth.status === 401 ? 'unauthorized' : 'forbidden' }, auth.status);
  }

  const url = new URL(request.url);
  const query = url.searchParams.get('q')?.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') ?? '';

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const allCoupons = await userClient.select<CouponRecord>('coupons', {
      eq: { shop_id: shop.id },
      order: 'created_at.desc',
      limit: 200,
    });

    const coupons = query
      ? allCoupons.filter((c) => c.code.toUpperCase().includes(query))
      : allCoupons;

    return json({ coupons }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'coupons_fetch_failed' }, 500, auth.session.setCookies);
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return json({ error: 'shop_not_found' }, 404);
  }

  const auth = await requireAdminSession(request, shop.id, {
    allowedRoles: ['owner', 'staff'],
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

  const parsed = couponRedeemSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  try {
    // 004_rls.sql restricts coupons UPDATE and coupon_redemptions INSERT to service_role
    const service = getServiceClient();
    const lookupEq: Record<string, string> = { shop_id: shop.id };
    if (parsed.data.id) {
      lookupEq.id = parsed.data.id;
    } else if (parsed.data.code) {
      lookupEq.code = parsed.data.code;
    }

    const coupon = await service.selectSingle<CouponRecord>('coupons', { eq: lookupEq });
    if (!coupon) {
      return json({ error: 'coupon_not_found' }, 404, auth.session.setCookies);
    }

    if (coupon.status === 'used') {
      return json({ error: 'coupon_already_used' }, 409, auth.session.setCookies);
    }

    if (coupon.status === 'expired' || !isWithinValidityWindow(coupon.valid_until)) {
      if (coupon.status === 'active') {
        await service.update<CouponRecord>(
          'coupons',
          { status: 'expired' },
          { eq: { id: coupon.id, shop_id: shop.id, status: 'active' } }
        );
      }
      return json({ error: 'coupon_expired' }, 409, auth.session.setCookies);
    }

    const updated = await service.update<CouponRecord>(
      'coupons',
      { status: 'used' },
      {
        eq: {
          id: coupon.id,
          shop_id: shop.id,
          status: 'active',
        },
      }
    );

    if (!updated[0]) {
      return json({ error: 'coupon_already_used' }, 409, auth.session.setCookies);
    }

    const redemptions = await service.insert<CouponRedemptionRecord>('coupon_redemptions', {
      shop_id: shop.id,
      coupon_id: coupon.id,
      lead_id: parsed.data.leadId ?? null,
    });

    return json(
      {
        coupon: updated[0],
        redemption: redemptions[0] ?? null,
      },
      200,
      auth.session.setCookies
    );
  } catch {
    return json({ error: 'coupon_redeem_failed' }, 500, auth.session.setCookies);
  }
};
