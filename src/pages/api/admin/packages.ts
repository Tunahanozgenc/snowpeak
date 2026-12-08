import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { sanitizeImageUrl } from '../../../lib/media.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { ShopPackageRecord } from '../../../lib/cms.ts';

const createPkgSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  titleTr: z.string().min(2).max(120),
  titleEn: z.string().max(120).optional(),
  titleRu: z.string().max(120).optional(),
  titleAr: z.string().max(120).optional(),
  subtitleTr: z.string().max(160).optional(),
  discipline: z.enum(['ski', 'snowboard', 'kids', 'vip']).default('ski'),
  price1d: z.number().min(0).max(100000),
  price2d: z.number().min(0).max(200000),
  price3d: z.number().min(0).max(300000),
  price5d: z.number().min(0).max(500000),
  price7d: z.number().min(0).max(700000),
  includedItems: z.array(z.string().max(120)).max(15).default([]),
  imageUrl: z.string().max(500).nullable().optional(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(10),
});

const patchPkgSchema = createPkgSchema.partial().extend({
  id: z.string().uuid(),
});

function json(data: unknown, status: number, cookies: string[] = []): Response {
  return appendCookiesToResponse(
    new Response(JSON.stringify(data), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    }),
    cookies
  );
}

export const GET: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);
  const auth = await requireAdminSession(request, shop.id);
  if (!auth.session) return json({ error: 'unauthorized' }, auth.status);

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const rows = await userClient.select<ShopPackageRecord>('shop_packages', {
      eq: { shop_id: shop.id },
      order: 'sort_order.asc,created_at.asc',
    });
    return json({ packages: rows }, 200, auth.session.setCookies);
  } catch {
    return json({ packages: [] }, 200, auth.session.setCookies);
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);
  const auth = await requireAdminSession(request, shop.id, { allowedRoles: ['owner'] });
  if (!auth.session) return json({ error: 'forbidden' }, auth.status);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400, auth.session.setCookies);
  }

  const parsed = createPkgSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'validation_error' }, 400, auth.session.setCookies);
  const d = parsed.data;

  const userClient = getUserClient(auth.session.accessToken);
  try {
    const inserted = await userClient.insert<ShopPackageRecord>('shop_packages', {
      shop_id: shop.id,
      slug: d.slug,
      title: {
        tr: sanitizeText(d.titleTr),
        ...(d.titleEn ? { en: sanitizeText(d.titleEn) } : {}),
        ...(d.titleRu ? { ru: sanitizeText(d.titleRu) } : {}),
        ...(d.titleAr ? { ar: sanitizeText(d.titleAr) } : {}),
      },
      subtitle: d.subtitleTr ? { tr: sanitizeText(d.subtitleTr) } : {},
      discipline: d.discipline,
      price_1d: d.price1d,
      price_2d: d.price2d,
      price_3d: d.price3d,
      price_5d: d.price5d,
      price_7d: d.price7d,
      included_items: d.includedItems.map((x) => sanitizeText(x)).filter(Boolean),
      image_url: d.imageUrl ? sanitizeImageUrl(d.imageUrl) : null,
      is_featured: d.isFeatured,
      is_active: d.isActive,
      sort_order: d.sortOrder,
    });
    return json({ package: inserted[0] }, 201, auth.session.setCookies);
  } catch {
    return json({ error: 'insert_failed' }, 500, auth.session.setCookies);
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);
  const auth = await requireAdminSession(request, shop.id, { allowedRoles: ['owner'] });
  if (!auth.session) return json({ error: 'forbidden' }, auth.status);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_json' }, 400, auth.session.setCookies);
  }

  const parsed = patchPkgSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'validation_error' }, 400, auth.session.setCookies);
  const d = parsed.data;

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.titleTr !== undefined) {
    patch.title = {
      tr: sanitizeText(d.titleTr),
      ...(d.titleEn ? { en: sanitizeText(d.titleEn) } : {}),
      ...(d.titleRu ? { ru: sanitizeText(d.titleRu) } : {}),
      ...(d.titleAr ? { ar: sanitizeText(d.titleAr) } : {}),
    };
  }
  if (d.subtitleTr !== undefined) patch.subtitle = { tr: sanitizeText(d.subtitleTr) };
  if (d.discipline !== undefined) patch.discipline = d.discipline;
  if (d.price1d !== undefined) patch.price_1d = d.price1d;
  if (d.price2d !== undefined) patch.price_2d = d.price2d;
  if (d.price3d !== undefined) patch.price_3d = d.price3d;
  if (d.price5d !== undefined) patch.price_5d = d.price5d;
  if (d.price7d !== undefined) patch.price_7d = d.price7d;
  if (d.includedItems !== undefined) {
    patch.included_items = d.includedItems.map((x) => sanitizeText(x)).filter(Boolean);
  }
  if (d.imageUrl !== undefined) {
    patch.image_url = d.imageUrl ? sanitizeImageUrl(d.imageUrl) : null;
  }
  if (d.isFeatured !== undefined) patch.is_featured = d.isFeatured;
  if (d.isActive !== undefined) patch.is_active = d.isActive;
  if (d.sortOrder !== undefined) patch.sort_order = d.sortOrder;

  const userClient = getUserClient(auth.session.accessToken);
  try {
    const updated = await userClient.update<ShopPackageRecord>('shop_packages', patch, {
      eq: { id: d.id, shop_id: shop.id },
    });
    if (!updated[0]) return json({ error: 'not_found' }, 404, auth.session.setCookies);
    return json({ package: updated[0] }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'update_failed' }, 500, auth.session.setCookies);
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);
  const auth = await requireAdminSession(request, shop.id, { allowedRoles: ['owner'] });
  if (!auth.session) return json({ error: 'forbidden' }, auth.status);

  const id = new URL(request.url).searchParams.get('id')?.trim();
  if (!id || !z.string().uuid().safeParse(id).success) {
    return json({ error: 'invalid_id' }, 400, auth.session.setCookies);
  }

  const userClient = getUserClient(auth.session.accessToken);
  try {
    await userClient.delete('shop_packages', { eq: { id, shop_id: shop.id } });
    return json({ ok: true }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'delete_failed' }, 500, auth.session.setCookies);
  }
};
