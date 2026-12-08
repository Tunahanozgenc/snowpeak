import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { sanitizeImageUrl } from '../../../lib/media.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { ShopThemeConfig } from '../../../lib/types.ts';

const storefrontPatchSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  address: z.string().max(240).optional(),
  instagramHandle: z.string().max(64).optional(),
  workingHours: z.string().max(64).optional(),
  whatsappNumber: z.string().max(32).nullable().optional(),
  heroImageUrl: z.string().max(500).nullable().optional(),
  atelierImageUrl: z.string().max(500).nullable().optional(),
  announcementEnabled: z.boolean().optional(),
  announcementText: z.string().max(180).optional(),
  outOfStockSizes: z.array(z.string().max(40)).max(40).optional(),
  pisteStatuses: z
    .record(z.string().max(40), z.enum(['open', 'windy', 'maintenance', 'night']))
    .optional(),
});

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
  if (d.announcementText !== undefined) {
    nextTheme.announcementText = sanitizeText(d.announcementText).slice(0, 180);
  }
  if (d.outOfStockSizes !== undefined) {
    nextTheme.outOfStockSizes = d.outOfStockSizes.map((s) => sanitizeText(s)).filter(Boolean);
  }
  if (d.pisteStatuses !== undefined) {
    nextTheme.pisteStatuses = d.pisteStatuses;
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

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const updated = await userClient.update<{
      id: string;
      theme_config: ShopThemeConfig;
      whatsapp_number: string | null;
      google_maps_url: string | null;
    }>('shops', patchRow, { eq: { id: shop.id } });

    if (!updated[0]) {
      return json({ error: 'shop_update_failed' }, 500, auth.session.setCookies);
    }

    return json(
      {
        theme_config: updated[0].theme_config,
        whatsapp_number: updated[0].whatsapp_number,
        google_maps_url: updated[0].google_maps_url,
      },
      200,
      auth.session.setCookies
    );
  } catch {
    return json({ error: 'shop_update_failed' }, 500, auth.session.setCookies);
  }
};
