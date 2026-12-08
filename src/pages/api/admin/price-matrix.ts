import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { DEFAULT_PRICE_MATRIX, type PriceMatrixConfig } from '../../../lib/cms.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { getUserClient } from '../../../lib/supabase.ts';

const matrixSchema = z.object({
  columns: z
    .array(
      z.object({
        id: z.string().min(1).max(20),
        label: z.string().min(1).max(40),
        days: z.number().int().min(1).max(60),
      })
    )
    .min(1)
    .max(10),
  sections: z
    .array(
      z.object({
        id: z.string().min(1).max(40),
        title: z.string().min(1).max(80),
        rows: z
          .array(
            z.object({
              id: z.string().min(1).max(40),
              title: z.string().min(1).max(120),
              spec: z.string().max(120).optional(),
              packageSlug: z.string().max(80).optional(),
              featured: z.boolean().optional(),
              prices: z.record(z.string(), z.number().min(0).max(500000)),
            })
          )
          .max(40),
      })
    )
    .min(1)
    .max(12),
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
    const row = await userClient.selectSingle<PriceMatrixConfig>('shop_price_matrix', {
      eq: { shop_id: shop.id },
    });
    return json({ matrix: row ?? DEFAULT_PRICE_MATRIX }, 200, auth.session.setCookies);
  } catch {
    return json({ matrix: DEFAULT_PRICE_MATRIX }, 200, auth.session.setCookies);
  }
};

export const PUT: APIRoute = async ({ request, locals }) => {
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

  const parsed = matrixSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'validation_error' }, 400, auth.session.setCookies);

  const cleanCols = parsed.data.columns.map((c) => ({
    id: sanitizeText(c.id),
    label: sanitizeText(c.label),
    days: c.days,
  }));
  const cleanSections = parsed.data.sections.map((s) => ({
    id: sanitizeText(s.id),
    title: sanitizeText(s.title),
    rows: s.rows.map((r) => ({
      id: sanitizeText(r.id),
      title: sanitizeText(r.title),
      ...(r.spec ? { spec: sanitizeText(r.spec) } : {}),
      ...(r.packageSlug ? { packageSlug: sanitizeText(r.packageSlug) } : {}),
      ...(r.featured ? { featured: true } : {}),
      prices: r.prices,
    })),
  }));

  const userClient = getUserClient(auth.session.accessToken);
  try {
    const upserted = await userClient.upsert<PriceMatrixConfig>(
      'shop_price_matrix',
      {
        shop_id: shop.id,
        columns: cleanCols,
        sections: cleanSections,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'shop_id' }
    );
    return json({ matrix: upserted[0] ?? { columns: cleanCols, sections: cleanSections } }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'save_failed' }, 500, auth.session.setCookies);
  }
};
