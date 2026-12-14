import type { APIRoute } from 'astro';
import { z } from 'zod';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { pickLocalized, sanitizeText } from '../../../lib/i18n.ts';
import { getUserClient, SupabaseError } from '../../../lib/supabase.ts';
import type {
  LeadRentalRecord,
  LeadSelectedItem,
  ProductRecord,
  ProductVariantRecord,
  RentalAllocationRecord,
} from '../../../lib/types.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

const allocationInputSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid(),
  quantity: z.number().int().min(1).max(20).default(1),
  serialNo: z.string().trim().max(80).nullable().optional(),
});

const postActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('walk_in'),
    customerName: z.string().trim().min(2).max(80),
    customerPhone: z.string().trim().min(7).max(32),
    source: z.enum(['walk_in', 'whatsapp', 'instagram', 'web']).default('walk_in'),
    days: z.number().int().min(1).max(60).default(1),
    expectedReturnAt: z.string().trim().max(64).nullable().optional(),
    heightCm: z.number().int().min(60).max(240).optional(),
    weightKg: z.number().int().min(12).max(200).optional(),
    shoeSize: z.number().int().min(20).max(52).optional(),
    depositNote: z.string().trim().max(240).nullable().optional(),
    customerNotes: z.string().trim().max(500).nullable().optional(),
    estimatedTotal: z.number().min(0).max(500000).default(0),
    paidAmountTry: z.number().min(0).max(500000).default(0),
    checkoutNow: z.boolean().default(true),
    allocations: z.array(allocationInputSchema).min(1).max(20),
  }),
  z.object({
    action: z.literal('assign_allocations'),
    leadId: z.string().uuid(),
    checkoutNow: z.boolean().default(false),
    expectedReturnAt: z.string().trim().max(64).nullable().optional(),
    paidAmountTry: z.number().min(0).max(500000).optional(),
    remainingAmountTry: z.number().min(0).max(500000).optional(),
    allocations: z.array(allocationInputSchema).min(1).max(20),
  }),
  z.object({
    action: z.literal('checkout'),
    leadId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('return'),
    leadId: z.string().uuid(),
  }),
]);

const patchSchema = z.union([
  z.object({
    variantId: z.string().uuid(),
    totalStock: z.number().int().min(0).max(999).optional(),
    availableStock: z.number().int().min(0).max(999).optional(),
    shelfLocation: z.string().trim().max(80).nullable().optional(),
    skuCode: z.string().trim().max(64).nullable().optional(),
  }),
  z.object({
    leadId: z.string().uuid(),
    paidAmountTry: z.number().min(0).max(500000).optional(),
    remainingAmountTry: z.number().min(0).max(500000).optional(),
    customerNotes: z.string().trim().max(500).nullable().optional(),
    expectedReturnAt: z.string().trim().max(64).nullable().optional(),
    depositNote: z.string().trim().max(240).nullable().optional(),
  }),
]);

function generateReservationCode(): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `SP-${hex}`;
}

export async function loadInventorySnapshot(
  accessToken: string,
  shopId: string
) {
  const userClient = getUserClient(accessToken);
  const [products, variants, allocations, leads] = await Promise.all([
    userClient.select<ProductRecord>('products', {
      eq: { shop_id: shopId },
      order: 'created_at.asc',
    }),
    userClient.select<ProductVariantRecord>('product_variants', {
      eq: { shop_id: shopId },
      order: 'size_label.asc',
    }),
    userClient.select<RentalAllocationRecord>('rental_allocations', {
      eq: { shop_id: shopId },
      order: 'created_at.desc',
      limit: 500,
    }),
    userClient.select<LeadRentalRecord>('leads_rentals', {
      eq: { shop_id: shopId },
      order: 'created_at.desc',
      limit: 150,
    }),
  ]);

  const productMap = new Map(products.map((p) => [p.id, p]));
  const leadMap = new Map(leads.map((l) => [l.id, l]));
  const variantMap = new Map(variants.map((v) => [v.id, v]));

  const checkedOutByVariant = new Map<
    string,
    Array<{
      leadId: string;
      customerName: string;
      customerPhone: string;
      quantity: number;
      serialNo: string | null;
      expectedReturnAt: string | null;
    }>
  >();

  const allocationsByLead = new Map<string, RentalAllocationRecord[]>();
  for (const alloc of allocations) {
    const arr = allocationsByLead.get(alloc.lead_id) ?? [];
    arr.push(alloc);
    allocationsByLead.set(alloc.lead_id, arr);

    if (alloc.status === 'checked_out') {
      const lead = leadMap.get(alloc.lead_id);
      if (lead) {
        const list = checkedOutByVariant.get(alloc.variant_id) ?? [];
        list.push({
          leadId: lead.id,
          customerName: lead.customer_name,
          customerPhone: lead.customer_phone,
          quantity: alloc.quantity,
          serialNo: alloc.serial_no,
          expectedReturnAt: lead.expected_return_at ?? null,
        });
        checkedOutByVariant.set(alloc.variant_id, list);
      }
    }
  }

  const enrichedVariants = variants.map((v) => {
    const prod = productMap.get(v.product_id);
    const totalStock = Number(v.total_stock ?? v.stock_count ?? 0);
    const availableStock = Number(v.available_stock ?? v.stock_count ?? 0);
    return {
      ...v,
      productTitle: prod ? pickLocalized(prod.title, 'tr') : 'Ürün',
      productCategory: prod?.category ?? 'rental',
      totalStock,
      availableStock,
      rentedOut: Math.max(0, totalStock - availableStock),
      activeRenters: checkedOutByVariant.get(v.id) ?? [],
    };
  });

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const todayEnd = todayStart + 24 * 60 * 60 * 1000 - 1;

  const activeCustody = leads
    .filter((l) => {
      const leadAllocs = allocationsByLead.get(l.id) ?? [];
      return l.status === 'active' || leadAllocs.some((a) => a.status === 'checked_out');
    })
    .map((l) => {
      const leadAllocs = (allocationsByLead.get(l.id) ?? []).filter((a) => a.status === 'checked_out');
      const items = leadAllocs.map((a) => {
        const prod = productMap.get(a.product_id);
        const variant = variantMap.get(a.variant_id);
        return {
          allocationId: a.id,
          productId: a.product_id,
          variantId: a.variant_id,
          productTitle: prod ? pickLocalized(prod.title, 'tr') : 'Ekipman',
          sizeLabel: variant?.size_label ?? 'Standart',
          quantity: a.quantity,
          serialNo: a.serial_no,
        };
      });
      const dueMs = l.expected_return_at ? new Date(l.expected_return_at).getTime() : null;
      const returnState: 'overdue' | 'today' | 'ontime' =
        dueMs !== null && Number.isFinite(dueMs)
          ? dueMs < now.getTime()
            ? 'overdue'
            : dueMs <= todayEnd
              ? 'today'
              : 'ontime'
          : 'ontime';
      return {
        ...l,
        custodyItems: items,
        returnState,
      };
    });

  let collectedTry = 0;
  let remainingTry = 0;
  let dueTodayCount = 0;
  let overdueCount = 0;
  for (const c of activeCustody) {
    if (c.returnState === 'overdue') overdueCount += 1;
    else if (c.returnState === 'today') dueTodayCount += 1;
  }
  for (const l of leads) {
    const createdMs = new Date(l.created_at).getTime();
    if (createdMs >= todayStart && createdMs <= todayEnd) {
      collectedTry += Number(l.paid_amount_try ?? 0);
    }
    if (l.status !== 'cancelled' && l.status !== 'returned') {
      remainingTry += Number(l.remaining_amount_try ?? 0);
    }
  }

  return {
    products: products.map((p) => ({
      id: p.id,
      category: p.category,
      title: pickLocalized(p.title, 'tr'),
      priceDaily: Number(p.price_daily),
      isAvailable: p.is_available,
    })),
    variants: enrichedVariants,
    activeCustody,
    allocations,
    leads,
    kpis: {
      activeSetsCount: activeCustody.length,
      dueTodayCount,
      overdueCount,
      pendingLeadsCount: leads.filter((l) => l.status === 'pending').length,
      collectedTry: Math.round(collectedTry),
      remainingTry: Math.round(remainingTry),
    },
  };
}

export const GET: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);

  const auth = await requireAdminSession(request, shop.id, {
    allowedRoles: ['owner', 'staff'],
  });
  if (!auth.session) {
    return json({ error: auth.status === 401 ? 'unauthorized' : 'forbidden' }, auth.status);
  }

  try {
    const snapshot = await loadInventorySnapshot(auth.session.accessToken, shop.id);
    return json(snapshot, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'inventory_fetch_failed' }, 500, auth.session.setCookies);
  }
};

export const POST: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);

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

  const parsed = postActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  const userClient = getUserClient(auth.session.accessToken);
  const d = parsed.data;

  try {
    if (d.action === 'checkout') {
      const rpcRes = await userClient.rpc<Record<string, unknown>>('checkout_lead_allocations', {
        p_shop_id: shop.id,
        p_lead_id: d.leadId,
      });
      return json({ ok: true, rpc: rpcRes }, 200, auth.session.setCookies);
    }

    if (d.action === 'return') {
      const rpcRes = await userClient.rpc<Record<string, unknown>>('return_lead_allocations', {
        p_shop_id: shop.id,
        p_lead_id: d.leadId,
      });
      return json({ ok: true, rpc: rpcRes }, 200, auth.session.setCookies);
    }

    if (d.action === 'assign_allocations') {
      await userClient.delete('rental_allocations', {
        eq: { shop_id: shop.id, lead_id: d.leadId, status: 'reserved' },
      });

      const allocRows = d.allocations.map((a) => ({
        shop_id: shop.id,
        lead_id: d.leadId,
        product_id: a.productId,
        variant_id: a.variantId,
        quantity: a.quantity,
        serial_no: a.serialNo ? sanitizeText(a.serialNo) : null,
        status: 'reserved',
      }));
      await userClient.insert('rental_allocations', allocRows, { returning: false });

      if (
        d.expectedReturnAt !== undefined ||
        d.paidAmountTry !== undefined ||
        d.remainingAmountTry !== undefined
      ) {
        const patchLead: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (d.expectedReturnAt !== undefined) {
          patchLead.expected_return_at = d.expectedReturnAt ? new Date(d.expectedReturnAt).toISOString() : null;
        }
        if (d.paidAmountTry !== undefined) patchLead.paid_amount_try = d.paidAmountTry;
        if (d.remainingAmountTry !== undefined) patchLead.remaining_amount_try = d.remainingAmountTry;
        await userClient.update('leads_rentals', patchLead, {
          eq: { id: d.leadId, shop_id: shop.id },
        });
      }

      if (d.checkoutNow) {
        const rpcRes = await userClient.rpc<Record<string, unknown>>('checkout_lead_allocations', {
          p_shop_id: shop.id,
          p_lead_id: d.leadId,
        });
        return json({ ok: true, rpc: rpcRes }, 200, auth.session.setCookies);
      }

      return json({ ok: true }, 200, auth.session.setCookies);
    }

    // walk_in
    const variantIds = Array.from(new Set(d.allocations.map((a) => a.variantId)));
    const variants = await userClient.select<ProductVariantRecord>('product_variants', {
      eq: { shop_id: shop.id },
      in: { id: variantIds },
    });
    const products = await userClient.select<ProductRecord>('products', {
      eq: { shop_id: shop.id },
      in: { id: Array.from(new Set(d.allocations.map((a) => a.productId))) },
    });
    const variantMap = new Map(variants.map((v) => [v.id, v]));
    const productMap = new Map(products.map((p) => [p.id, p]));

    const selectedItems: LeadSelectedItem[] = d.allocations.map((a) => {
      const prod = productMap.get(a.productId);
      const variant = variantMap.get(a.variantId);
      return {
        productId: a.productId,
        variantId: a.variantId,
        title: prod ? pickLocalized(prod.title, 'tr') : 'Ekipman',
        size: variant?.size_label ?? 'Standart',
        quantity: a.quantity,
        unitPriceDaily: prod ? Number(prod.price_daily) : 0,
      };
    });

    const totalNum = Math.max(0, Number(d.estimatedTotal) || 0);
    const paidNum = Math.max(0, Math.min(totalNum || Number(d.paidAmountTry), Number(d.paidAmountTry) || 0));
    const remainingNum = Math.max(0, Number((totalNum - paidNum).toFixed(2)));
    const defaultReturn = new Date(Date.now() + d.days * 24 * 60 * 60 * 1000).toISOString();
    const expectedReturnIso = d.expectedReturnAt
      ? new Date(d.expectedReturnAt).toISOString()
      : defaultReturn;

    const insertedLeads = await userClient.insert<LeadRentalRecord>('leads_rentals', {
      shop_id: shop.id,
      customer_name: sanitizeText(d.customerName),
      customer_phone: sanitizeText(d.customerPhone),
      selected_items: selectedItems,
      days: d.days,
      estimated_total: totalNum,
      measurements:
        d.heightCm || d.weightKg || d.shoeSize
          ? { heightCm: d.heightCm, weightKg: d.weightKg, shoeSize: d.shoeSize }
          : null,
      status: 'pending',
      source: d.source,
      reservation_code: generateReservationCode(),
      expected_return_at: expectedReturnIso,
      paid_amount_try: paidNum,
      remaining_amount_try: remainingNum,
      deposit_note: d.depositNote ? sanitizeText(d.depositNote) : null,
      customer_notes: d.customerNotes ? sanitizeText(d.customerNotes) : null,
      kvkk_accepted_at: new Date().toISOString(),
    });

    const createdLead = insertedLeads[0];
    if (!createdLead) {
      return json({ error: 'lead_create_failed' }, 500, auth.session.setCookies);
    }

    const allocRows = d.allocations.map((a) => ({
      shop_id: shop.id,
      lead_id: createdLead.id,
      product_id: a.productId,
      variant_id: a.variantId,
      quantity: a.quantity,
      serial_no: a.serialNo ? sanitizeText(a.serialNo) : null,
      status: 'reserved',
    }));
    await userClient.insert('rental_allocations', allocRows, { returning: false });

    if (d.checkoutNow) {
      try {
        const rpcRes = await userClient.rpc<Record<string, unknown>>('checkout_lead_allocations', {
          p_shop_id: shop.id,
          p_lead_id: createdLead.id,
        });
        return json({ ok: true, lead: createdLead, rpc: rpcRes }, 201, auth.session.setCookies);
      } catch (rpcErr) {
        // Roll back reserved lead if stock is insufficient
        await userClient.delete('leads_rentals', { eq: { id: createdLead.id, shop_id: shop.id } }).catch(() => {});
        throw rpcErr;
      }
    }

    return json({ ok: true, lead: createdLead }, 201, auth.session.setCookies);
  } catch (err) {
    if (err instanceof SupabaseError && err.message.includes('insufficient_stock')) {
      return json(
        { error: 'insufficient_stock', detail: err.message },
        409,
        auth.session.setCookies
      );
    }
    return json({ error: 'inventory_action_failed' }, 500, auth.session.setCookies);
  }
};

export const PATCH: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);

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

  const parsed = patchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json({ error: 'validation_error' }, 400, auth.session.setCookies);
  }

  const userClient = getUserClient(auth.session.accessToken);
  const d = parsed.data;

  try {
    if ('variantId' in d) {
      if (auth.session.role !== 'owner') {
        return json({ error: 'forbidden' }, 403, auth.session.setCookies);
      }
      const existing = await userClient.selectSingle<ProductVariantRecord>('product_variants', {
        eq: { id: d.variantId, shop_id: shop.id },
      });
      if (!existing) {
        return json({ error: 'variant_not_found' }, 404, auth.session.setCookies);
      }
      const nextTotal = d.totalStock ?? Number(existing.total_stock ?? existing.stock_count ?? 0);
      const currentAvail = Number(existing.available_stock ?? existing.stock_count ?? 0);
      const deltaTotal = nextTotal - Number(existing.total_stock ?? existing.stock_count ?? 0);
      const computedAvail =
        d.availableStock !== undefined
          ? Math.max(0, Math.min(nextTotal, d.availableStock))
          : Math.max(0, Math.min(nextTotal, currentAvail + deltaTotal));

      const updateValues: Record<string, unknown> = {
        total_stock: nextTotal,
        available_stock: computedAvail,
        stock_count: computedAvail,
      };
      if (d.shelfLocation !== undefined) {
        updateValues.shelf_location = d.shelfLocation ? sanitizeText(d.shelfLocation) : null;
      }
      if (d.skuCode !== undefined) {
        updateValues.sku_code = d.skuCode ? sanitizeText(d.skuCode) : null;
      }

      const updated = await userClient.update<ProductVariantRecord>(
        'product_variants',
        updateValues,
        { eq: { id: d.variantId, shop_id: shop.id } }
      );
      if (!updated[0]) {
        return json({ error: 'variant_not_found' }, 404, auth.session.setCookies);
      }
      return json({ variant: updated[0] }, 200, auth.session.setCookies);
    }

    const leadUpdate: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (d.paidAmountTry !== undefined) leadUpdate.paid_amount_try = d.paidAmountTry;
    if (d.remainingAmountTry !== undefined) leadUpdate.remaining_amount_try = d.remainingAmountTry;
    if (d.customerNotes !== undefined) {
      leadUpdate.customer_notes = d.customerNotes ? sanitizeText(d.customerNotes) : null;
    }
    if (d.depositNote !== undefined) {
      leadUpdate.deposit_note = d.depositNote ? sanitizeText(d.depositNote) : null;
    }
    if (d.expectedReturnAt !== undefined) {
      leadUpdate.expected_return_at = d.expectedReturnAt ? new Date(d.expectedReturnAt).toISOString() : null;
    }

    const updated = await userClient.update<LeadRentalRecord>('leads_rentals', leadUpdate, {
      eq: { id: d.leadId, shop_id: shop.id },
    });
    return json({ lead: updated[0] ?? null }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'inventory_update_failed' }, 500, auth.session.setCookies);
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return json({ error: 'shop_not_found' }, 404);

  const auth = await requireAdminSession(request, shop.id, {
    allowedRoles: ['owner'],
  });
  if (!auth.session) {
    return json({ error: auth.status === 401 ? 'unauthorized' : 'forbidden' }, auth.status);
  }

  const leadId = new URL(request.url).searchParams.get('leadId')?.trim() ?? '';
  if (!UUID_REGEX.test(leadId)) {
    return json({ error: 'invalid_lead_id' }, 400, auth.session.setCookies);
  }

  try {
    const userClient = getUserClient(auth.session.accessToken);
    const activeAllocs = await userClient.select<RentalAllocationRecord>('rental_allocations', {
      eq: { shop_id: shop.id, lead_id: leadId, status: 'checked_out' },
      limit: 1,
    });
    if (activeAllocs.length > 0) {
      return json(
        {
          error: 'active_custody_exists',
          message: 'Müşteri üzerinde teslim edilmemiş ekipman varken kayıt silinemez.',
        },
        409,
        auth.session.setCookies
      );
    }

    await userClient.delete('leads_rentals', {
      eq: { id: leadId, shop_id: shop.id },
    });
    return json({ deleted: true, leadId }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'kvkk_delete_failed' }, 500, auth.session.setCookies);
  }
};
