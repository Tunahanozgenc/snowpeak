import type { APIRoute } from 'astro';
import { z } from 'zod';
import { requireApiFeature } from '../../lib/flags';
import { isWithinValidityWindow } from '../../lib/pricing';
import { checkRateLimit, getClientIp } from '../../lib/rate-limit';
import { getServiceClient, SupabaseError } from '../../lib/supabase';
import { verifyTurnstileToken } from '../../lib/turnstile';
import type { CampaignRecord, CouponRecord, MemberRecord } from '../../lib/types';
import { couponInputSchema } from '../../lib/validation';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateCouponCode(): string {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += CODE_ALPHABET[bytes[i]! % CODE_ALPHABET.length]!;
  }
  return `SNOW-${suffix}`;
}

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

  const featureBlocked = requireApiFeature(shop, 'coupons');
  if (featureBlocked) return featureBlocked;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`coupons:${shop.id}:${ip}`, 10, 10 * 60 * 1000);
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

  const parsed = couponInputSchema.safeParse(rawBody);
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

    const existingMember = await service.selectSingle<MemberRecord>('members', {
      columns: 'id,is_student',
      eq: { shop_id: shop.id, phone: input.phone },
    });

    const isStudent = input.isStudent || Boolean(existingMember?.is_student);

    const upsertedMembers = await service.upsert<MemberRecord>(
      'members',
      {
        shop_id: shop.id,
        full_name: input.fullName,
        phone: input.phone,
        is_student: isStudent,
        marketing_consent: input.marketingConsent,
        kvkk_consent_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id,phone' }
    );
    const member = upsertedMembers[0];

    const campaigns = await service.select<CampaignRecord>('campaigns', {
      eq: { shop_id: shop.id, is_active: true },
    });

    let bestCampaignDiscount = 0;
    for (const campaign of campaigns) {
      if (!isWithinValidityWindow(campaign.valid_until)) continue;
      if (campaign.is_members_only && !isStudent) continue;
      if (campaign.discount_percent > bestCampaignDiscount) {
        bestCampaignDiscount = campaign.discount_percent;
      }
    }

    const baseDiscount = isStudent ? 20 : 10;
    const discountPercent = Math.min(100, Math.max(baseDiscount, bestCampaignDiscount));
    const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    let createdCoupon: CouponRecord | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidateCode = generateCouponCode();
      try {
        const inserted = await service.insert<CouponRecord>('coupons', {
          shop_id: shop.id,
          member_id: member?.id ?? null,
          code: candidateCode,
          discount_percent: discountPercent,
          status: 'active',
          valid_until: validUntil,
        });
        createdCoupon = inserted[0] ?? null;
        if (createdCoupon) break;
      } catch (err) {
        if (err instanceof SupabaseError && err.status === 409) {
          continue;
        }
        throw err;
      }
    }

    if (!createdCoupon) {
      return jsonResponse({ error: 'coupon_generation_failed' }, 500);
    }

    return jsonResponse(
      {
        code: createdCoupon.code,
        discountPercent: createdCoupon.discount_percent,
        validUntil: createdCoupon.valid_until,
      },
      201
    );
  } catch (err) {
    const status = err instanceof SupabaseError ? 502 : 500;
    console.error('[api/coupons] Coupon issuance failed', { status });
    return jsonResponse({ error: 'internal_error' }, status);
  }
};
