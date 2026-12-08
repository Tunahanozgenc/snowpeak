import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { sanitizeImageUrl } from '../../../lib/media.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { LocalizedText, ProductRecord, ProductVariantRecord } from '../../../lib/types.ts';
import { productCreateSchema, productPatchSchema } from '../../../lib/validation.ts';

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
}

function sanitizeLocalizedInput(
  raw: { tr?: string; en?: string; ar?: string } | null | undefined
): LocalizedText | null {
  if (!raw) return null;
  const out: LocalizedText = {};
  if (typeof raw.tr === 'string') {
    const clean = sanitizeText(raw.tr);
    if (clean) out.tr = clean;
  }
  if (typeof raw.en === 'string') {
    const clean = sanitizeText(raw.en);
    if (clean) out.en = clean;
  }
  if (typeof raw.ar === 'string') {
    const clean = sanitizeText(raw.ar);
    if (clean) out.ar = clean;
  }
  return Object.keys(out).length > 0 ? out : null;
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

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const [products, variants] = await Promise.all([
      userClient.select<ProductRecord>('products', {
        eq: { shop_id: shop.id },
        order: 'created_at.asc',
      }),
      userClient.select<ProductVariantRecord>('product_variants', {
        eq: { shop_id: shop.id },
        order: 'size_label.asc',
      }),
    ]);
    return json({ products, variants }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'products_fetch_failed' }, 500, auth.session.setCookies);
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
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

  const parsed = productCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const cleanTitle = sanitizeLocalizedInput(parsed.data.title);
  if (!cleanTitle || !cleanTitle.tr) {
    return json({ error: 'invalid_title' }, 400, auth.session.setCookies);
  }

  const cleanDesc = sanitizeLocalizedInput(parsed.data.description);
  const cleanImages = (parsed.data.images ?? [])
    .map((u) => sanitizeImageUrl(u))
    .filter((u): u is string => Boolean(u));

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const created = await userClient.insert<ProductRecord>('products', {
      shop_id: shop.id,
      category: parsed.data.category,
      title: cleanTitle,
      description: cleanDesc,
      price_daily: parsed.data.priceDaily,
      is_available: parsed.data.isAvailable,
      is_featured: parsed.data.isFeatured,
      ...(cleanImages.length > 0 ? { images: cleanImages } : {}),
    });

    if (!created[0]) {
      return json({ error: 'product_create_failed' }, 500, auth.session.setCookies);
    }

    return json({ product: created[0] }, 201, auth.session.setCookies);
  } catch {
    return json({ error: 'product_create_failed' }, 500, auth.session.setCookies);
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

  const parsed = productPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const existing = await userClient.selectSingle<ProductRecord>('products', {
      eq: {
        id: parsed.data.id,
        shop_id: shop.id,
      },
    });

    if (!existing) {
      return json({ error: 'product_not_found' }, 404, auth.session.setCookies);
    }

    let product = existing;
    const productUpdates: Record<string, unknown> = {};
    if (parsed.data.isAvailable !== undefined) {
      productUpdates.is_available = parsed.data.isAvailable;
    }
    if (parsed.data.priceDaily !== undefined) {
      productUpdates.price_daily = parsed.data.priceDaily;
    }
    if (parsed.data.isFeatured !== undefined) {
      productUpdates.is_featured = parsed.data.isFeatured;
    }
    if (parsed.data.images !== undefined) {
      productUpdates.images = parsed.data.images
        .map((u) => sanitizeImageUrl(u))
        .filter((u): u is string => Boolean(u));
    }

    if (Object.keys(productUpdates).length > 0) {
      productUpdates.updated_at = new Date().toISOString();
      const updatedRows = await userClient.update<ProductRecord>('products', productUpdates, {
        eq: {
          id: parsed.data.id,
          shop_id: shop.id,
        },
      });
      if (updatedRows[0]) {
        product = updatedRows[0];
      }
    }

    const updatedVariants: ProductVariantRecord[] = [];
    if (parsed.data.variantUpdates && parsed.data.variantUpdates.length > 0) {
      for (const variantUpdate of parsed.data.variantUpdates) {
        const rows = await userClient.update<ProductVariantRecord>(
          'product_variants',
          { stock_count: variantUpdate.stockCount },
          {
            eq: {
              id: variantUpdate.id,
              product_id: parsed.data.id,
              shop_id: shop.id,
            },
          }
        );
        if (rows[0]) {
          updatedVariants.push(rows[0]);
        }
      }
    }

    return json({ product, variants: updatedVariants }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'product_update_failed' }, 500, auth.session.setCookies);
  }
};
