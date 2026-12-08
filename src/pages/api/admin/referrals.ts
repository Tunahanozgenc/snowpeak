import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { getUserClient, SupabaseError } from '../../../lib/supabase.ts';
import type { LeadRentalRecord, RefSourceRecord, RefVisitRecord } from '../../../lib/types.ts';
import { referralCreateSchema } from '../../../lib/validation.ts';

export interface ReferralSourceWithStats extends RefSourceRecord {
  visits: number;
  leadsCount: number;
  activeOrReturnedCount: number;
  estimatedRevenue: number;
}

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
    const [sources, visits, leads] = await Promise.all([
      userClient.select<RefSourceRecord>('ref_sources', {
        eq: { shop_id: shop.id },
        order: 'created_at.desc',
      }),
      userClient.select<Pick<RefVisitRecord, 'id' | 'ref_code' | 'created_at'>>('ref_visits', {
        columns: 'id,ref_code,created_at',
        eq: { shop_id: shop.id },
        order: 'created_at.desc',
        limit: 5000,
      }),
      userClient.select<Pick<LeadRentalRecord, 'id' | 'ref_source' | 'status' | 'estimated_total'>>(
        'leads_rentals',
        {
          columns: 'id,ref_source,status,estimated_total',
          eq: { shop_id: shop.id },
          limit: 5000,
        }
      ),
    ]);

    const visitCountByCode = new Map<string, number>();
    for (const v of visits) {
      visitCountByCode.set(v.ref_code, (visitCountByCode.get(v.ref_code) ?? 0) + 1);
    }

    const leadStatsByCode = new Map<
      string,
      { leadsCount: number; activeOrReturnedCount: number; estimatedRevenue: number }
    >();
    let totalAttributedLeads = 0;

    for (const l of leads) {
      if (!l.ref_source) continue;
      totalAttributedLeads++;
      const cur = leadStatsByCode.get(l.ref_source) ?? {
        leadsCount: 0,
        activeOrReturnedCount: 0,
        estimatedRevenue: 0,
      };
      cur.leadsCount += 1;
      if (l.status === 'active' || l.status === 'returned') {
        cur.activeOrReturnedCount += 1;
      }
      if (l.status !== 'cancelled') {
        cur.estimatedRevenue += Number(l.estimated_total) || 0;
      }
      leadStatsByCode.set(l.ref_source, cur);
    }

    const enrichedSources: ReferralSourceWithStats[] = sources.map((src) => {
      const ls = leadStatsByCode.get(src.ref_code);
      return {
        ...src,
        visits: visitCountByCode.get(src.ref_code) ?? 0,
        leadsCount: ls?.leadsCount ?? 0,
        activeOrReturnedCount: ls?.activeOrReturnedCount ?? 0,
        estimatedRevenue: Math.round((ls?.estimatedRevenue ?? 0) * 100) / 100,
      };
    });

    return json(
      {
        sources: enrichedSources,
        summary: {
          totalSources: enrichedSources.length,
          totalVisits: visits.length,
          totalAttributedLeads,
        },
      },
      200,
      auth.session.setCookies
    );
  } catch {
    return json({ error: 'referrals_fetch_failed' }, 500, auth.session.setCookies);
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

  const parsed = referralCreateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const cleanLabel = sanitizeText(parsed.data.label).slice(0, 100);
  if (!cleanLabel) {
    return json({ error: 'invalid_label' }, 400, auth.session.setCookies);
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const created = await userClient.insert<RefSourceRecord>('ref_sources', {
      shop_id: shop.id,
      ref_code: parsed.data.refCode,
      kind: parsed.data.kind,
      label: cleanLabel,
    });

    if (!created[0]) {
      return json({ error: 'referral_create_failed' }, 500, auth.session.setCookies);
    }

    const source: ReferralSourceWithStats = {
      ...created[0],
      visits: 0,
      leadsCount: 0,
      activeOrReturnedCount: 0,
      estimatedRevenue: 0,
    };

    return json({ source }, 201, auth.session.setCookies);
  } catch (err) {
    if (err instanceof SupabaseError && (err.status === 409 || err.code === '23505')) {
      return json({ error: 'duplicate_ref_code' }, 409, auth.session.setCookies);
    }
    return json({ error: 'referral_create_failed' }, 500, auth.session.setCookies);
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
    const deleted = await userClient.delete<RefSourceRecord>('ref_sources', {
      eq: {
        id: idCheck.data,
        shop_id: shop.id,
      },
    });

    if (!deleted[0]) {
      return json({ error: 'referral_not_found' }, 404, auth.session.setCookies);
    }

    return json({ deleted: true, id: idCheck.data }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'referral_delete_failed' }, 500, auth.session.setCookies);
  }
};
