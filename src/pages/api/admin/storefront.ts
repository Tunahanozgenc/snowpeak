import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { sanitizeImageUrl } from '../../../lib/media.ts';
import { PALANDOKEN_PISTES } from '../../../lib/pistes.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { PisteStatusCode, ShopThemeConfig } from '../../../lib/types.ts';

const VALID_PISTE_IDS = new Set(PALANDOKEN_PISTES.map((p) => p.id));

const storefrontPatchSchema = z
  .object({
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    address: z.string().max(240).optional(),
    instagramHandle: z.string().max(64).optional(),
    workingHours: z.string().max(64).optional(),
    whatsappNumber: z.string().max(32).nullable().optional(),
    heroImageUrl: z.string().max(500).nullable().optional(),
    atelierImageUrl: z.string().max(500).nullable().optional(),
    announcementEnabled: z.boolean().optional(),
    announcementBadge: z.string().max(40).nullable().optional(),
    announcementText: z.string().max(180).optional(),
    announcementLink: z.string().max(240).nullable().optional(),
    announcementMessages: z
      .array(
        z.object({
          tr: z.string().min(1).max(180),
          en: z.string().max(180).optional(),
          ru: z.string().max(180).optional(),
          ar: z.string().max(180).optional(),
        })
      )
      .max(8)
      .optional(),
    outOfStockSizes: z.array(z.string().max(40)).max(40).optional(),
    pisteStatuses: z
      .record(z.string().max(40), z.enum(['open', 'windy', 'maintenance', 'night', 'closed', 'unknown']))
      .optional(),
    manualSnowDepthCm: z.number().int().min(0).max(1000).nullable().optional(),
    groupDiscountPercent: z.number().int().min(0).max(50).optional(),
    peakModeEnabled: z.boolean().optional(),
    peakMultiplierPercent: z.number().int().min(0).max(100).optional(),
    peakModeNote: z.string().trim().max(180).nullable().optional(),
    hotelDeliveryEnabled: z.boolean().optional(),
    hotelDeliveryFee: z.number().min(0).max(10000).optional(),
    damageProtectionFee: z.number().min(0).max(10000).optional(),
    googleReviewUrl: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? null : val),
      z
        .url()
        .max(500)
        .refine((v) => v.startsWith('https://'), 'Must use https://')
        .nullable()
        .optional()
    ),
    googleRating: z.number().min(1).max(5).optional(),
    googleReviewCount: z.number().int().min(0).max(100000).optional(),
    depositEnabled: z.boolean().optional(),
    depositBankName: z.string().trim().max(80).nullable().optional(),
    depositAccountHolder: z.string().trim().max(120).nullable().optional(),
    depositIban: z.string().trim().max(42).nullable().optional(),
    depositNote: z.string().trim().max(240).nullable().optional(),
  })
  .strict();

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store',
    },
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

  const parsed = storefrontPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const d = parsed.data;
  const nextTheme: ShopThemeConfig = { ...shop.theme_config };

  if (typeof d.latitude === 'number') nextTheme.latitude = Number(d.latitude.toFixed(6));
  if (typeof d.longitude === 'number') nextTheme.longitude = Number(d.longitude.toFixed(6));
  if (d.address !== undefined) nextTheme.address = sanitizeText(d.address);
  if (d.instagramHandle !== undefined) {
    nextTheme.instagramHandle = sanitizeText(d.instagramHandle).replace(/^@+/, '');
  }
  if (d.workingHours !== undefined) nextTheme.workingHours = sanitizeText(d.workingHours);

  if (d.heroImageUrl === null || d.heroImageUrl === '') {
    delete nextTheme.heroImageUrl;
  } else if (d.heroImageUrl !== undefined) {
    const safeHero = sanitizeImageUrl(d.heroImageUrl);
    if (!safeHero) return json({ error: 'invalid_hero_url' }, 400, auth.session.setCookies);
    nextTheme.heroImageUrl = safeHero;
  }

  if (d.atelierImageUrl === null || d.atelierImageUrl === '') {
    delete nextTheme.atelierImageUrl;
  } else if (d.atelierImageUrl !== undefined) {
    const safeAtelier = sanitizeImageUrl(d.atelierImageUrl);
    if (!safeAtelier) return json({ error: 'invalid_atelier_url' }, 400, auth.session.setCookies);
    nextTheme.atelierImageUrl = safeAtelier;
  }

  if (typeof d.announcementEnabled === 'boolean') {
    nextTheme.announcementEnabled = d.announcementEnabled;
  }
  if (d.announcementBadge !== undefined) {
    const cleanBadge = d.announcementBadge ? sanitizeText(d.announcementBadge).slice(0, 40) : '';
    if (cleanBadge) nextTheme.announcementBadge = cleanBadge;
    else delete nextTheme.announcementBadge;
  }
  if (d.announcementLink !== undefined) {
    const rawLink = (d.announcementLink ?? '').trim();
    if (!rawLink) {
      delete nextTheme.announcementLink;
    } else if (rawLink.startsWith('/') || rawLink.startsWith('https://')) {
      nextTheme.announcementLink = rawLink.slice(0, 240);
    }
  }
  if (d.announcementMessages !== undefined) {
    nextTheme.announcementMessages = d.announcementMessages
      .map((m) => ({
        tr: sanitizeText(m.tr).slice(0, 180),
        ...(m.en ? { en: sanitizeText(m.en).slice(0, 180) } : {}),
        ...(m.ru ? { ru: sanitizeText(m.ru).slice(0, 180) } : {}),
        ...(m.ar ? { ar: sanitizeText(m.ar).slice(0, 180) } : {}),
      }))
      .filter((m) => m.tr.length > 0);
  }
  if (d.announcementText !== undefined) {
    nextTheme.announcementText = sanitizeText(d.announcementText).slice(0, 180);
  }
  if (d.outOfStockSizes !== undefined) {
    nextTheme.outOfStockSizes = d.outOfStockSizes.map((s) => sanitizeText(s)).filter(Boolean);
  }
  if (d.pisteStatuses !== undefined) {
    const cleanedPistes: Record<string, PisteStatusCode> = {};
    for (const [k, v] of Object.entries(d.pisteStatuses)) {
      const cleanKey = sanitizeText(k).slice(0, 40);
      if (VALID_PISTE_IDS.has(cleanKey)) {
        cleanedPistes[cleanKey] = v;
      }
      if (d.groupDiscountPercent !== undefined) {
        nextTheme.groupDiscountPercent = d.groupDiscountPercent;
      }
    }
    nextTheme.pisteStatuses = cleanedPistes;
    nextTheme.pisteStatusesUpdatedAt = new Date().toISOString();
  }

  const patchRow: Record<string, unknown> = {
    theme_config: nextTheme,
    updated_at: new Date().toISOString(),
  };

  if (typeof nextTheme.latitude === 'number' && typeof nextTheme.longitude === 'number') {
    patchRow.google_maps_url = `https://www.google.com/maps/search/?api=1&query=${nextTheme.latitude},${nextTheme.longitude}`;
  }

  if (d.whatsappNumber !== undefined) {
    patchRow.whatsapp_number = d.whatsappNumber ? sanitizeText(d.whatsappNumber) : null;
  }
  if (d.manualSnowDepthCm !== undefined) {
    patchRow.manual_snow_depth_cm = d.manualSnowDepthCm;
  }
  if (d.peakModeEnabled !== undefined) {
    patchRow.peak_mode_enabled = d.peakModeEnabled;
  }
  if (d.peakMultiplierPercent !== undefined) {
    patchRow.peak_multiplier_percent = d.peakMultiplierPercent;
  }
  if (d.peakModeNote !== undefined) {
    const cleanNote = d.peakModeNote === null ? null : sanitizeText(d.peakModeNote).slice(0, 180);
    patchRow.peak_mode_note = cleanNote ? cleanNote : null;
  }
  if (d.hotelDeliveryEnabled !== undefined) {
    patchRow.hotel_delivery_enabled = d.hotelDeliveryEnabled;
  }
  if (d.hotelDeliveryFee !== undefined) {
    patchRow.hotel_delivery_fee = Number(d.hotelDeliveryFee.toFixed(2));
  }
  if (d.damageProtectionFee !== undefined) {
    patchRow.damage_protection_fee = Number(d.damageProtectionFee.toFixed(2));
  }
  if (d.googleReviewUrl !== undefined) {
    patchRow.google_review_url = d.googleReviewUrl;
  }
  if (d.googleRating !== undefined) {
    patchRow.google_rating = Number(d.googleRating.toFixed(1));
  }
  if (d.googleReviewCount !== undefined) {
    patchRow.google_review_count = d.googleReviewCount;
  }
  if (d.depositEnabled !== undefined) {
    patchRow.deposit_enabled = d.depositEnabled;
  }
  if (d.depositBankName !== undefined) {
    const cleanBank = d.depositBankName ? sanitizeText(d.depositBankName).slice(0, 80) : null;
    patchRow.deposit_bank_name = cleanBank || null;
  }
  if (d.depositAccountHolder !== undefined) {
    const cleanHolder = d.depositAccountHolder ? sanitizeText(d.depositAccountHolder).slice(0, 120) : null;
    patchRow.deposit_account_holder = cleanHolder || null;
  }
  if (d.depositIban !== undefined) {
    const cleanIban = d.depositIban ? sanitizeText(d.depositIban).replace(/\s+/g, '').toUpperCase().slice(0, 42) : null;
    patchRow.deposit_iban = cleanIban || null;
  }
  if (d.depositNote !== undefined) {
    const cleanNote = d.depositNote ? sanitizeText(d.depositNote).slice(0, 240) : null;
    patchRow.deposit_note = cleanNote || null;
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const updated = await userClient.update<{
      id: string;
      theme_config: ShopThemeConfig;
      whatsapp_number: string | null;
      google_maps_url: string | null;
      google_review_url: string | null;
      manual_snow_depth_cm: number | null;
      peak_mode_enabled: boolean;
      peak_multiplier_percent: number;
      peak_mode_note: string | null;
      hotel_delivery_enabled: boolean;
      hotel_delivery_fee: number;
      damage_protection_fee: number;
      google_rating: number;
      google_review_count: number;
    }>('shops', patchRow, { eq: { id: shop.id } });

    if (!updated[0]) {
      return json({ error: 'shop_update_failed' }, 500, auth.session.setCookies);
    }

    return json(
      {
        theme_config: updated[0].theme_config,
        whatsapp_number: updated[0].whatsapp_number,
        google_maps_url: updated[0].google_maps_url,
        google_review_url: updated[0].google_review_url,
        manual_snow_depth_cm: updated[0].manual_snow_depth_cm,
        peak_mode_enabled: updated[0].peak_mode_enabled,
        peak_multiplier_percent: updated[0].peak_multiplier_percent,
        peak_mode_note: updated[0].peak_mode_note,
        hotel_delivery_enabled: updated[0].hotel_delivery_enabled,
        hotel_delivery_fee: updated[0].hotel_delivery_fee,
        damage_protection_fee: updated[0].damage_protection_fee,
        google_rating: updated[0].google_rating,
        google_review_count: updated[0].google_review_count,
      },
      200,
      auth.session.setCookies
    );
  } catch {
    return json({ error: 'shop_update_failed' }, 500, auth.session.setCookies);
  }
};
