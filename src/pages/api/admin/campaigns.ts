import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { CampaignRecord, LocalizedText } from '../../../lib/types.ts';
import { campaignInputSchema, campaignPatchSchema } from '../../../lib/validation.ts';

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
}

function sanitizeCampaignTitle(raw: { tr?: string; en?: string; ar?: string }): LocalizedText {
  const clean: LocalizedText = {};
  if (typeof raw.tr === 'string') {
    const val = sanitizeText(raw.tr);
    if (val) clean.tr = val;
  }
  if (typeof raw.en === 'string') {
    const val = sanitizeText(raw.en);
    if (val) clean.en = val;
  }
  if (typeof raw.ar === 'string') {
    const val = sanitizeText(raw.ar);
    if (val) clean.ar = val;
  }
  return clean;
}

export const GET: APIRoute = async ({ request, locals }) => {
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

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const campaigns = await userClient.select<CampaignRecord>('campaigns', {
      eq: { shop_id: shop.id },
      order: 'id.desc',
    });
    return json({ campaigns }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'campaigns_fetch_failed' }, 500, auth.session.setCookies);
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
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

  const parsed = campaignInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const cleanTitle = sanitizeCampaignTitle(parsed.data.title);
  if (!cleanTitle.tr) {
    return json({ error: 'invalid_title' }, 400, auth.session.setCookies);
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const created = await userClient.insert<CampaignRecord>('campaigns', {
      shop_id: shop.id,
      title: cleanTitle,
      discount_percent: parsed.data.discountPercent,
      is_members_only: parsed.data.isMembersOnly,
      is_active: parsed.data.isActive,
      valid_until: parsed.data.validUntil ?? null,
    });

    if (!created[0]) {
      return json({ error: 'campaign_create_failed' }, 500, auth.session.setCookies);
    }

    return json({ campaign: created[0] }, 201, auth.session.setCookies);
  } catch {
    return json({ error: 'campaign_create_failed' }, 500, auth.session.setCookies);
  }
};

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

  const parsed = campaignPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const updateValues: Record<string, unknown> = {};
  if (parsed.data.title !== undefined) {
    const cleanTitle = sanitizeCampaignTitle(parsed.data.title);
    if (!cleanTitle.tr) {
      return json({ error: 'invalid_title' }, 400, auth.session.setCookies);
    }
    updateValues.title = cleanTitle;
  }
  if (parsed.data.discountPercent !== undefined) {
    updateValues.discount_percent = parsed.data.discountPercent;
  }
  if (parsed.data.isMembersOnly !== undefined) {
    updateValues.is_members_only = parsed.data.isMembersOnly;
  }
  if (parsed.data.isActive !== undefined) {
    updateValues.is_active = parsed.data.isActive;
  }
  if (parsed.data.validUntil !== undefined) {
    updateValues.valid_until = parsed.data.validUntil;
  }

  if (Object.keys(updateValues).length === 0) {
    return json({ error: 'empty_patch' }, 400, auth.session.setCookies);
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const updated = await userClient.update<CampaignRecord>('campaigns', updateValues, {
      eq: {
        id: parsed.data.id,
        shop_id: shop.id,
      },
    });

    if (!updated[0]) {
      return json({ error: 'campaign_not_found' }, 404, auth.session.setCookies);
    }

    return json({ campaign: updated[0] }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'campaign_update_failed' }, 500, auth.session.setCookies);
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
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

  const url = new URL(request.url);
  let rawId: unknown = url.searchParams.get('id');
  if (!rawId) {
    try {
      const body = (await request.json()) as { id?: unknown };
      rawId = body?.id;
    } catch {
      rawId = null;
    }
  }

  const idCheck = z.uuid().safeParse(rawId);
  if (!idCheck.success) {
    return json({ error: 'validation_error' }, 400, auth.session.setCookies);
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const deleted = await userClient.delete<CampaignRecord>('campaigns', {
      eq: {
        id: idCheck.data,
        shop_id: shop.id,
      },
    });

    if (!deleted[0]) {
      return json({ error: 'campaign_not_found' }, 404, auth.session.setCookies);
    }

    return json({ deleted: true, id: idCheck.data }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'campaign_delete_failed' }, 500, auth.session.setCookies);
  }
};
