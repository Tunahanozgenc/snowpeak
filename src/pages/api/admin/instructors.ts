import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText, slugifyProduct } from '../../../lib/i18n.ts';
import type { ShopInstructorRecord } from '../../../lib/instructors.ts';
import { sanitizeImageUrl } from '../../../lib/media.ts';
import { getUserClient } from '../../../lib/supabase.ts';

const createInstructorSchema = z.object({
  fullName: z.string().min(2).max(120),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  photoUrl: z.string().max(500).nullable().optional(),
  discipline: z.enum(['ski', 'snowboard', 'both', 'kids']).default('ski'),
  certification: z.string().max(120).nullable().optional(),
  experienceYears: z.number().int().min(0).max(60).default(0),
  languages: z.array(z.string().min(1).max(32)).max(12).default(['tr']),
  bioTr: z.string().max(600).nullable().optional(),
  bioEn: z.string().max(600).nullable().optional(),
  bioRu: z.string().max(600).nullable().optional(),
  bioAr: z.string().max(600).nullable().optional(),
  hourlyRateTry: z.number().min(0).max(100000).nullable().optional(),
  phone: z.string().max(32).nullable().optional(),
  whatsapp: z.string().max(32).nullable().optional(),
  instagram: z.string().max(64).nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(10),
});

const patchInstructorSchema = createInstructorSchema.partial().extend({
  id: z.uuid(),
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
    const rows = await userClient.select<ShopInstructorRecord>('shop_instructors', {
      eq: { shop_id: shop.id },
      order: 'sort_order.asc,created_at.asc',
    });
    return json({ instructors: rows }, 200, auth.session.setCookies);
  } catch {
    return json({ instructors: [] }, 200, auth.session.setCookies);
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

  const parsed = createInstructorSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'validation_error' }, 400, auth.session.setCookies);
  const d = parsed.data;

  const cleanName = sanitizeText(d.fullName);
  const baseSlug = d.slug || slugifyProduct(cleanName, 'egitmen');
  const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

  const userClient = getUserClient(auth.session.accessToken);
  try {
    const inserted = await userClient.insert<ShopInstructorRecord>('shop_instructors', {
      shop_id: shop.id,
      full_name: cleanName,
      slug: uniqueSlug,
      photo_url: d.photoUrl ? sanitizeImageUrl(d.photoUrl) : null,
      discipline: d.discipline,
      certification: d.certification ? sanitizeText(d.certification) : null,
      experience_years: d.experienceYears,
      languages: d.languages.map((x) => sanitizeText(x)).filter(Boolean),
      bio_tr: d.bioTr ? sanitizeText(d.bioTr) : null,
      bio_en: d.bioEn ? sanitizeText(d.bioEn) : null,
      bio_ru: d.bioRu ? sanitizeText(d.bioRu) : null,
      bio_ar: d.bioAr ? sanitizeText(d.bioAr) : null,
      hourly_rate_try: d.hourlyRateTry ?? null,
      phone: d.phone ? sanitizeText(d.phone) : null,
      whatsapp: d.whatsapp ? sanitizeText(d.whatsapp) : null,
      instagram: d.instagram ? sanitizeText(d.instagram).replace(/^@+/, '') : null,
      is_active: d.isActive,
      sort_order: d.sortOrder,
    });
    return json({ instructor: inserted[0] }, 201, auth.session.setCookies);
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

  const parsed = patchInstructorSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'validation_error' }, 400, auth.session.setCookies);
  const d = parsed.data;

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.fullName !== undefined) patch.full_name = sanitizeText(d.fullName);
  if (d.photoUrl !== undefined) patch.photo_url = d.photoUrl ? sanitizeImageUrl(d.photoUrl) : null;
  if (d.discipline !== undefined) patch.discipline = d.discipline;
  if (d.certification !== undefined) patch.certification = d.certification ? sanitizeText(d.certification) : null;
  if (d.experienceYears !== undefined) patch.experience_years = d.experienceYears;
  if (d.languages !== undefined) patch.languages = d.languages.map((x) => sanitizeText(x)).filter(Boolean);
  if (d.bioTr !== undefined) patch.bio_tr = d.bioTr ? sanitizeText(d.bioTr) : null;
  if (d.bioEn !== undefined) patch.bio_en = d.bioEn ? sanitizeText(d.bioEn) : null;
  if (d.bioRu !== undefined) patch.bio_ru = d.bioRu ? sanitizeText(d.bioRu) : null;
  if (d.bioAr !== undefined) patch.bio_ar = d.bioAr ? sanitizeText(d.bioAr) : null;
  if (d.hourlyRateTry !== undefined) patch.hourly_rate_try = d.hourlyRateTry;
  if (d.phone !== undefined) patch.phone = d.phone ? sanitizeText(d.phone) : null;
  if (d.whatsapp !== undefined) patch.whatsapp = d.whatsapp ? sanitizeText(d.whatsapp) : null;
  if (d.instagram !== undefined) patch.instagram = d.instagram ? sanitizeText(d.instagram).replace(/^@+/, '') : null;
  if (d.isActive !== undefined) patch.is_active = d.isActive;
  if (d.sortOrder !== undefined) patch.sort_order = d.sortOrder;

  const userClient = getUserClient(auth.session.accessToken);
  try {
    const updated = await userClient.update<ShopInstructorRecord>('shop_instructors', patch, {
      eq: { id: d.id, shop_id: shop.id },
    });
    if (!updated[0]) return json({ error: 'not_found' }, 404, auth.session.setCookies);
    return json({ instructor: updated[0] }, 200, auth.session.setCookies);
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
  if (!id || !z.uuid().safeParse(id).success) {
    return json({ error: 'invalid_id' }, 400, auth.session.setCookies);
  }

  const userClient = getUserClient(auth.session.accessToken);
  try {
    await userClient.delete('shop_instructors', { eq: { id, shop_id: shop.id } });
    return json({ ok: true }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'delete_failed' }, 500, auth.session.setCookies);
  }
};
