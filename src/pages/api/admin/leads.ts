import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { sanitizeText } from '../../../lib/i18n.ts';
import { getUserClient } from '../../../lib/supabase.ts';
import type { LeadRentalRecord, LeadStatus } from '../../../lib/types.ts';
import { leadOperationsPatchSchema } from '../../../lib/validation.ts';

const ALLOWED_STATUSES = new Set<LeadStatus>([
  'pending',
  'contacted',
  'active',
  'returned',
  'cancelled',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_CODE_REGEX = /^[a-zA-Z0-9-]{2,20}$/;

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
    allowedRoles: ['owner', 'staff'],
  });
  if (!auth.session) {
    return json({ error: auth.status === 401 ? 'unauthorized' : 'forbidden' }, auth.status);
  }

  const url = new URL(request.url);
  const statusParam = url.searchParams.get('status')?.trim();
  const codeParam = url.searchParams.get('code')?.trim().replace(/^#/, '');

  const eq: Record<string, string> = { shop_id: shop.id };
  if (statusParam && statusParam !== 'all' && ALLOWED_STATUSES.has(statusParam as LeadStatus)) {
    eq.status = statusParam;
  }

  let orFilter: string | undefined;
  if (codeParam) {
    if (UUID_REGEX.test(codeParam)) {
      eq.id = codeParam.toLowerCase();
    } else if (SAFE_CODE_REGEX.test(codeParam)) {
      const upper = codeParam.toUpperCase();
      const prefixed = upper.startsWith('SP-') ? upper : `SP-${upper}`;
      orFilter = `(reservation_code.ilike.${prefixed}*,reservation_code.ilike.${upper}*)`;
    } else {
      return json({ leads: [] }, 200, auth.session.setCookies);
    }
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const leads = await userClient.select<LeadRentalRecord>('leads_rentals', {
      eq,
      ...(orFilter ? { or: orFilter } : {}),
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

  const parsed = leadOperationsPatchSchema.safeParse(rawBody);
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
      updated_at: nowIso,
    };

    if (parsed.data.status !== undefined) {
      updateValues.status = parsed.data.status;
      if (
        (parsed.data.status === 'contacted' || parsed.data.status === 'active') &&
        !existing.contacted_at
      ) {
        updateValues.contacted_at = nowIso;
      }
    }

    if (parsed.data.equipmentSerialNo !== undefined) {
      const cleanSerial =
        parsed.data.equipmentSerialNo === null
          ? null
          : sanitizeText(parsed.data.equipmentSerialNo).slice(0, 120);
      updateValues.equipment_serial_no = cleanSerial ? cleanSerial : null;
    }

    if (parsed.data.depositNote !== undefined) {
      const cleanNote =
        parsed.data.depositNote === null
          ? null
          : sanitizeText(parsed.data.depositNote).slice(0, 240);
      updateValues.deposit_note = cleanNote ? cleanNote : null;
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
