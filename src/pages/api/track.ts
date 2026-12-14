import type { APIRoute } from 'astro';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '../../lib/rate-limit';
import { getServiceClient } from '../../lib/supabase';

const requestSchema = z.object({
  eventType: z.enum([
    'page_view',
    'calculator_used',
    'whatsapp_order_click',
    'maps_directions_click',
  ]),
  lang: z.enum(['tr', 'en', 'ru', 'ar']),
  utmSource: z.string().trim().max(80).optional().nullable(),
  meta: z.record(z.string(), z.unknown()).optional(),
}).strict();

const BOT_USER_AGENT =
  /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|uptime|monitoring|preview|facebookexternalhit|whatsapp/i;

function classifySource(raw: string | null | undefined): 'google_maps' | 'instagram' | 'direct' {
  const value = raw?.trim().toLowerCase();
  if (value === 'google_maps') return 'google_maps';
  if (value === 'instagram') return 'instagram';
  return 'direct';
}

function sanitizeEventMeta(
  eventType: z.infer<typeof requestSchema>['eventType'],
  raw: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!raw) return {};
  if (eventType === 'calculator_used') {
    const equipmentType = z.enum(['ski', 'snowboard', 'kids']).safeParse(raw.equipmentType);
    const size = typeof raw.size === 'string' ? raw.size.trim().slice(0, 32) : '';
    const height = typeof raw.height === 'number' && Number.isInteger(raw.height)
      ? Math.min(230, Math.max(80, raw.height))
      : undefined;
    return {
      ...(equipmentType.success ? { equipmentType: equipmentType.data } : {}),
      ...(size ? { size } : {}),
      ...(height ? { height } : {}),
    };
  }
  if (eventType === 'whatsapp_order_click') {
    const amount =
      typeof raw.estimatedTotal === 'number' && Number.isFinite(raw.estimatedTotal)
        ? Math.min(10_000_000, Math.max(0, Math.round(raw.estimatedTotal)))
        : undefined;
    return amount === undefined ? {} : { estimatedTotal: amount };
  }
  return {};
}

async function hashVisitor(ip: string, userAgent: string, shopId: string): Promise<string> {
  const input = new TextEncoder().encode(`${shopId}|${ip}|${userAgent}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest).slice(0, 16))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export const POST: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return new Response(null, { status: 404 });

  const userAgent = (request.headers.get('user-agent') ?? '').slice(0, 512);
  if (BOT_USER_AGENT.test(userAgent)) return new Response(null, { status: 204 });

  const ip = getClientIp(request);
  const rate = checkRateLimit(`track:${shop.id}:${ip}`, 60, 60_000);
  if (!rate.allowed) return new Response(null, { status: 429 });

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = requestSchema.safeParse(rawBody);
  if (!parsed.success) return new Response(null, { status: 400 });

  try {
    const visitorHash = await hashVisitor(ip, userAgent, shop.id);
    const service = getServiceClient();
    await service.insert('analytics_events', {
      shop_id: shop.id,
      event_type: parsed.data.eventType,
      lang: parsed.data.lang,
      source: classifySource(parsed.data.utmSource),
      meta: sanitizeEventMeta(parsed.data.eventType, parsed.data.meta),
      visitor_hash: visitorHash,
    }, { returning: false });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
};
