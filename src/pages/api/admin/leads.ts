import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { LeadRentalRecord, LeadStatus } from '../../../lib/types.ts';
import { leadStatusUpdateSchema } from '../../../lib/validation.ts';

const ALLOWED_STATUSES = new Set<LeadStatus>([
  'pending',
  'contacted',
  'active',
  'returned',
  'cancelled',
]);

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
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

  const url = new URL(request.url);
  const statusParam = url.searchParams.get('status')?.trim();
  const eq: Record<string, string> = { shop_id: shop.id };
  if (statusParam && statusParam !== 'all' && ALLOWED_STATUSES.has(statusParam as LeadStatus)) {
    eq.status = statusParam;
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const leads = await userClient.select<LeadRentalRecord>('leads_rentals', {
      eq,
      order: 'created_at.desc',
      limit: 100,
    });
    return json({ leads }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'leads_fetch_failed' }, 500, auth.session.setCookies);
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

  const parsed = leadStatusUpdateSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const existing = await userClient.selectSingle<Pick<LeadRentalRecord, 'id' | 'status' | 'contacted_at'>>(
      'leads_rentals',
      {
        columns: 'id,status,contacted_at',
        eq: {
          id: parsed.data.id,
          shop_id: shop.id,
        },
      }
    );

    if (!existing) {
      return json({ error: 'lead_not_found' }, 404, auth.session.setCookies);
    }

    const nowIso = new Date().toISOString();
    const updateValues: Record<string, unknown> = {
      status: parsed.data.status,
      updated_at: nowIso,
    };
    if (
      (parsed.data.status === 'contacted' || parsed.data.status === 'active') &&
      !existing.contacted_at
    ) {
      updateValues.contacted_at = nowIso;
    }

    const updated = await userClient.update<LeadRentalRecord>('leads_rentals', updateValues, {
      eq: {
        id: parsed.data.id,
        shop_id: shop.id,
      },
    });

    if (!updated[0]) {
      return json({ error: 'lead_not_found' }, 404, auth.session.setCookies);
    }

    return json({ lead: updated[0] }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'lead_update_failed' }, 500, auth.session.setCookies);
  }
};
