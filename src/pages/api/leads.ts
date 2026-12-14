import type { APIRoute } from 'astro';
import { z } from 'zod';
import { signLeadToken } from '../../lib/auth';
import { maskPriceForShop, requireApiFeature } from '../../lib/flags';
import { parseLang, pickLocalized, sanitizeText } from '../../lib/i18n';
import { calculatePackageQuote, getGroupDiscountPercent, isWithinValidityWindow } from '../../lib/pricing';
import { checkRateLimit, getClientIp } from '../../lib/rate-limit';
import { getServiceClient, SupabaseError } from '../../lib/supabase';
import { verifyTurnstileToken } from '../../lib/turnstile';
import type {
  CampaignRecord,
  CouponRecord,
  HotelDeliveryInfo,
  Lang,
  LeadRentalRecord,
  LeadSelectedItem,
  LeadSelectedItemsPayload,
  MemberRecord,
  ProductRecord,
  ProductVariantRecord,
} from '../../lib/types';
import { leadInputSchema } from '../../lib/validation';
import { buildWhatsAppBookingUrl } from '../../lib/whatsapp';

function jsonResponse(body: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function inferLangFromRequest(request: Request): Lang {
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      const seg = new URL(referer).pathname.split('/').filter(Boolean)[0];
      const parsed = parseLang(seg);
      if (parsed) return parsed;
    } catch {
      // Ignore malformed referer
    }
  }
  return 'tr';
}

function productTitles(product: ProductRecord): string {
  return Object.values(product.title).filter((value): value is string => typeof value === 'string').join(' ').toLowerCase();
}

function productMatchesEquipment(product: ProductRecord, equipmentType: 'ski' | 'snowboard' | 'kids'): boolean {
  const title = productTitles(product);
  if (equipmentType === 'snowboard') {
    return /snowboard|burton|сноуборд|سنوبورد/.test(title);
  }
  if (equipmentType === 'kids') {
    return /kid|child|junior|çocuk|детск|أطفال/.test(title);
  }
  return !/snowboard|burton|сноуборд|سنوبорд|kid|child|junior|çocuk|детск|أطفال/.test(title);
}

export const POST: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return jsonResponse({ error: 'shop_not_found' }, 404);
  }

  const featureBlocked = requireApiFeature(shop, 'wizard');
  if (featureBlocked) return featureBlocked;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`leads:${shop.id}:${ip}`, 10, 10 * 60 * 1000);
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

  const parsed = leadInputSchema.safeParse(rawBody);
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

    const participants = input.participants ?? [];
    if (participants.length > 0 && input.riderCount !== undefined && input.riderCount !== participants.length) {
      return jsonResponse({ error: 'invalid_participant_count' }, 400);
    }
    const productIds = Array.from(new Set([
      ...input.items.map((item) => item.productId),
      ...participants.flatMap((person) => [person.productId, ...person.addonProductIds]),
    ]));
    const products = await service.select<ProductRecord>('products', {
      eq: { shop_id: shop.id, is_available: true },
      in: { id: productIds },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of input.items) {
      if (!productMap.has(item.productId)) {
        return jsonResponse({ error: 'invalid_product' }, 400);
      }
    }

    let requestedItems = input.items;
    if (participants.length > 0) {
      if (input.items.some((item) => productMap.get(item.productId)?.category !== 'addon')) {
        return jsonResponse({ error: 'invalid_group_items' }, 400);
      }
      for (const person of participants) {
        const product = productMap.get(person.productId);
        if (
          !product ||
          product.category !== 'rental' ||
          !productMatchesEquipment(product, person.equipmentType)
        ) {
          return jsonResponse({ error: 'invalid_participant_equipment' }, 400);
        }
        for (const addonId of person.addonProductIds) {
          if (productMap.get(addonId)?.category !== 'addon') {
            return jsonResponse({ error: 'invalid_participant_addon' }, 400);
          }
        }
      }
      requestedItems = [
        ...participants.flatMap((person) => [
          { productId: person.productId, ...(person.variantId ? { variantId: person.variantId } : {}), quantity: 1 },
          ...person.addonProductIds.map((productId) => ({ productId, quantity: 1 })),
        ]),
        ...input.items,
      ];
    }

    const variantIds = Array.from(
      new Set(requestedItems.map((item) => item.variantId).filter((v): v is string => Boolean(v)))
    );
    const variantMap = new Map<string, ProductVariantRecord>();
    if (variantIds.length > 0) {
      const variants = await service.select<ProductVariantRecord>('product_variants', {
        eq: { shop_id: shop.id },
        in: { id: variantIds },
      });
      for (const variant of variants) {
        variantMap.set(variant.id, variant);
      }

      const requestedQtyByVariant = new Map<string, number>();
      for (const item of requestedItems) {
        if (item.variantId) {
          const v = variantMap.get(item.variantId);
          if (!v || v.product_id !== item.productId) {
            return jsonResponse({ error: 'invalid_variant' }, 400);
          }
          const nextQty = (requestedQtyByVariant.get(item.variantId) ?? 0) + item.quantity;
          requestedQtyByVariant.set(item.variantId, nextQty);
        }
      }

      for (const [variantId, totalRequestedQty] of requestedQtyByVariant) {
        const v = variantMap.get(variantId);
        if (!v || v.stock_count < totalRequestedQty) {
          return jsonResponse({ error: 'invalid_variant' }, 400);
        }
      }
    }

    const existingMember = await service.selectSingle<MemberRecord>('members', {
      columns: 'id,is_student',
      eq: { shop_id: shop.id, phone: input.customerPhone },
    });

    const isEligibleForMembersOnly =
      input.isStudent || Boolean(existingMember);

    const upsertedMembers = await service.upsert<MemberRecord>(
      'members',
      {
        shop_id: shop.id,
        full_name: input.customerName,
        phone: input.customerPhone,
        is_student: input.isStudent || Boolean(existingMember?.is_student),
        marketing_consent: input.marketingConsent,
        kvkk_consent_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id,phone' }
    );
    const member = upsertedMembers[0];

    const campaigns = await service.select<CampaignRecord>('campaigns', {
      eq: { shop_id: shop.id, is_active: true },
    });
    let campaignDiscountPercent = 0;
    for (const campaign of campaigns) {
      if (!isWithinValidityWindow(campaign.valid_until)) continue;
      if (campaign.is_members_only && !isEligibleForMembersOnly) continue;
      if (campaign.discount_percent > campaignDiscountPercent) {
        campaignDiscountPercent = campaign.discount_percent;
      }
    }

    let couponDiscountPercent = 0;
    let appliedCouponCode: string | null = null;
    if (input.couponCode) {
      const coupon = await service.selectSingle<CouponRecord>('coupons', {
        eq: { shop_id: shop.id, code: input.couponCode, status: 'active' },
      });
      if (!coupon || !isWithinValidityWindow(coupon.valid_until)) {
        return jsonResponse({ error: 'invalid_coupon' }, 400);
      }
      couponDiscountPercent = coupon.discount_percent;
      appliedCouponCode = coupon.code;
    }

    const resolvedItems: LeadSelectedItem[] = requestedItems.map((item) => {
      const product = productMap.get(item.productId)!;
      const variant = item.variantId ? variantMap.get(item.variantId) : undefined;
      return {
        productId: product.id,
        variantId: variant?.id ?? null,
        title: product.title,
        size: variant?.size_label ?? null,
        quantity: item.quantity,
        unitPriceDaily: Number(product.price_daily),
      };
    });

    const totalQty = resolvedItems.reduce((sum, item) => sum + item.quantity, 0);
    const requestedRiderCount = Math.max(
      1,
      Math.min(20, Math.trunc(participants.length || input.riderCount || input.items[0]?.quantity || 1))
    );
    const riderCount = participants.length > 0
      ? participants.length
      : Math.max(1, Math.min(20, totalQty, requestedRiderCount));

    const hotelDeliveryEnabled = Boolean(
      input.hotelDelivery?.enabled && shop.hotel_delivery_enabled !== false
    );
    const hotelDeliveryFeeSetting = Number(shop.hotel_delivery_fee ?? 0);
    let hotelDeliveryPayload: HotelDeliveryInfo | null = null;
    if (hotelDeliveryEnabled) {
      const cleanHotelName = sanitizeText(input.hotelDelivery?.hotelName ?? '').slice(0, 120);
      if (cleanHotelName.length < 2) {
        return jsonResponse({ error: 'validation_error' }, 400);
      }
      const cleanRoomNote = input.hotelDelivery?.roomOrNote
        ? sanitizeText(input.hotelDelivery.roomOrNote).slice(0, 200)
        : '';
      hotelDeliveryPayload = {
        enabled: true,
        hotelName: cleanHotelName,
        ...(cleanRoomNote ? { roomOrNote: cleanRoomNote } : {}),
        ...(input.hotelDelivery?.window ? { window: input.hotelDelivery.window } : {}),
        fee:
          Number.isFinite(hotelDeliveryFeeSetting) && hotelDeliveryFeeSetting >= 0
            ? hotelDeliveryFeeSetting
            : 0,
      };
    }

    const damageProtection = Boolean(input.damageProtection);
    const damageProtectionFeePerRider = Number(shop.damage_protection_fee ?? 150);
    const peakModeEnabled = Boolean(shop.peak_mode_enabled);
    const peakMultiplierPercent = Number(shop.peak_multiplier_percent ?? 15);
    const configuredGroupDiscountPercent = shop.theme_config.groupDiscountPercent ?? 10;
    const verifiedGroupDiscountPercent = getGroupDiscountPercent(riderCount, configuredGroupDiscountPercent);
    if (
      participants.length > 0 &&
      input.groupDiscountPercent !== undefined &&
      input.groupDiscountPercent !== verifiedGroupDiscountPercent
    ) {
      return jsonResponse({ error: 'invalid_group_discount' }, 400);
    }

    const quote = calculatePackageQuote({
      items: resolvedItems.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        unitPriceDaily: i.unitPriceDaily,
      })),
      days: input.days,
      riderCount,
      campaignDiscountPercent,
      couponDiscountPercent,
      groupDiscountPercent: configuredGroupDiscountPercent,
      damageProtection,
      damageProtectionFeePerRider,
      hotelDelivery: Boolean(hotelDeliveryPayload),
      hotelDeliveryFee: hotelDeliveryFeeSetting,
      peakModeEnabled,
      peakMultiplierPercent,
    });

    const selectedItemsPayload: LeadSelectedItemsPayload = {
      items: resolvedItems,
      discountPercent: quote.discountPercent,
      appliedDiscountSource: quote.appliedDiscountSource,
      couponCode: appliedCouponCode,
      riderCount: quote.riderCount,
      tieredDiscountPercent: quote.tieredDiscountPercent,
      tieredDiscountType: quote.tieredDiscountType,
      damageProtectionFee: quote.damageProtectionFee,
      hotelDeliveryFee: quote.hotelDeliveryFee,
      peakAdjustmentAmount: quote.peakAdjustmentAmount,
    };

    const leadId = crypto.randomUUID();
    const reservationCode = `SP-${leadId.replace(/-/g, '').slice(0, 6).toUpperCase()}`;

    const participantDetails = participants.map((person) => {
      const variant = person.variantId ? variantMap.get(person.variantId) : undefined;
      const product = productMap.get(person.productId)!;
      return {
        heightCm: person.heightCm,
        equipmentType: person.equipmentType,
        equipmentTitle: product.title,
        size: variant?.size_label ?? null,
        addons: person.addonProductIds.map((id) => productMap.get(id)?.title).filter(Boolean),
      };
    });
    const measurementsPayload = {
      ...(input.measurements ?? {}),
      ...(participants.length > 0 ? { groupMembers: participantDetails } : {}),
    };

    const insertedLeads = await service.insert<LeadRentalRecord>('leads_rentals', {
      id: leadId,
      shop_id: shop.id,
      member_id: member?.id ?? null,
      customer_name: input.customerName,
      customer_phone: input.customerPhone,
      selected_items: selectedItemsPayload,
      days: input.days,
      estimated_total: quote.finalTotal,
      measurements: Object.keys(measurementsPayload).length > 0 ? measurementsPayload : null,
      ref_source: locals.refSource ?? null,
      status: 'pending',
      equipment_serial_no: null,
      deposit_note: null,
      hotel_delivery: hotelDeliveryPayload,
      damage_protection: damageProtection,
      rider_count: quote.riderCount,
      reservation_code: reservationCode,
      kvkk_accepted_at: new Date().toISOString(),
    });

    const createdLead = insertedLeads[0];
    if (!createdLead) {
      return jsonResponse({ error: 'lead_creation_failed' }, 500);
    }

    const token = await signLeadToken(createdLead.id, shop.id);
    const estimatedTotal = maskPriceForShop(shop, quote.finalTotal);
    const lang = inferLangFromRequest(request);

    const whatsappUrl = buildWhatsAppBookingUrl({
      shopWhatsapp: shop.whatsapp_number,
      shopName: shop.name,
      lang,
      leadId: createdLead.id,
      customerName: input.customerName,
      items: resolvedItems.map((item) => ({
        title: pickLocalized(item.title, lang),
        size: item.size ?? undefined,
        quantity: item.quantity,
      })),
      days: input.days,
      estimatedTotal,
      riderCount: quote.riderCount,
      discountPercent: quote.discountPercent,
      discountAmount: shop.features.show_prices ? quote.discountAmount : 0,
      damageProtection,
      hotelDelivery: hotelDeliveryPayload
        ? {
            hotelName: hotelDeliveryPayload.hotelName,
            roomOrNote: hotelDeliveryPayload.roomOrNote,
            window: hotelDeliveryPayload.window,
          }
        : null,
      measurements: input.measurements ?? null,
      groupMembers: participantDetails.map((person) => ({
        heightCm: person.heightCm,
        equipmentType: person.equipmentType,
        size: person.size ?? undefined,
      })),
      refSource: locals.refSource ?? null,
    });

    const passSummary = {
      id: createdLead.id,
      token,
      reservationCode,
      createdAt: createdLead.created_at,
      days: input.days,
      riderCount: quote.riderCount,
      estimatedTotal,
      discountPercent: quote.discountPercent,
      appliedDiscountSource: quote.appliedDiscountSource,
      damageProtection,
      hotelDelivery: hotelDeliveryPayload
        ? {
            enabled: true,
            hotelName: hotelDeliveryPayload.hotelName,
            ...(hotelDeliveryPayload.roomOrNote ? { roomOrNote: hotelDeliveryPayload.roomOrNote } : {}),
            ...(hotelDeliveryPayload.window ? { window: hotelDeliveryPayload.window } : {}),
            fee: shop.features.show_prices ? hotelDeliveryPayload.fee : 0,
          }
        : null,
      items: resolvedItems.map((item) => ({
        title: pickLocalized(item.title, lang),
        size: item.size ?? null,
        quantity: item.quantity,
      })),
      whatsappUrl,
    };

    return jsonResponse(
      {
        id: createdLead.id,
        token,
        reservationCode,
        estimatedTotal,
        quote: shop.features.show_prices ? quote : null,
        whatsappUrl,
        passSummary,
      },
      201
    );
  } catch (err) {
    const status = err instanceof SupabaseError ? 502 : 500;
    console.error('[api/leads] Lead creation failed', { status });
    return jsonResponse({ error: 'internal_error' }, status);
  }
};
