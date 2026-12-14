import type { APIRoute } from 'astro';
import { requireAdminSession } from '../../../lib/auth';
import { isDemoMode } from '../../../lib/env';
import { getServiceClient } from '../../../lib/supabase';

interface AnalyticsEventRow {
  event_type: string;
  lang: string;
  source: string;
  meta: Record<string, unknown> | null;
  visitor_hash: string;
  created_at: string;
}

function localDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return {
    year: Number(parts.find((part) => part.type === 'year')?.value),
    month: Number(parts.find((part) => part.type === 'month')?.value),
    day: Number(parts.find((part) => part.type === 'day')?.value),
  };
}

function dayStart(daysAgo: number, now: Date): string {
  const parts = localDateParts(now);
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day - daysAgo, -3));
  return utc.toISOString();
}

function uniqueVisitors(rows: AnalyticsEventRow[]): number {
  return new Set(rows.map((row) => row.visitor_hash)).size;
}

export const GET: APIRoute = async ({ request, locals }) => {
  const shop = locals.shop;
  if (!shop) return new Response('Not Found', { status: 404 });

  const auth = await requireAdminSession(request, shop.id, { allowedRoles: ['owner'] });
  if (!auth.session) return new Response('Unauthorized', { status: 401 });

  try {
    const service = getServiceClient();
    const rows: AnalyticsEventRow[] = [];
    for (let offset = 0; offset < 10_000; offset += 1000) {
      const page = await service.select<AnalyticsEventRow>('analytics_events', {
        columns: 'event_type,lang,source,meta,visitor_hash,created_at',
        eq: { shop_id: shop.id },
        gte: { created_at: dayStart(30, new Date()) },
        order: 'created_at.desc',
        limit: 1000,
        offset,
      });
      rows.push(...page);
      if (page.length < 1000) break;
    }

    const now = new Date();
    const todayStart = dayStart(0, now);
    const weekStart = dayStart(6, now);
    const monthStart = dayStart(29, now);
    const todayRows = rows.filter((row) => row.created_at >= todayStart);
    const weekRows = rows.filter((row) => row.created_at >= weekStart);
    const pageViews = rows.filter((row) => row.event_type === 'page_view');
    const languageCounts: Record<string, number> = { tr: 0, en: 0, ru: 0, ar: 0 };
    for (const row of pageViews) {
      if (row.lang in languageCounts) languageCounts[row.lang] = (languageCounts[row.lang] ?? 0) + 1;
    }

    const sizeCounts = new Map<string, number>();
    for (const row of rows) {
      if (row.event_type !== 'calculator_used') continue;
      const size = row.meta?.size;
      if (typeof size === 'string' && size.trim()) {
        sizeCounts.set(size, (sizeCounts.get(size) ?? 0) + 1);
      }
    }

    return new Response(JSON.stringify({
      hasEvents: rows.length > 0,
      demo: isDemoMode(),
      visitors: {
        today: uniqueVisitors(todayRows),
        last7Days: uniqueVisitors(weekRows),
        last30Days: uniqueVisitors(rows),
      },
      googleMapsVisitors: uniqueVisitors(rows.filter(
        (row) => row.event_type === 'page_view' && row.source === 'google_maps'
      )),
      whatsappOrders: rows.filter((row) => row.event_type === 'whatsapp_order_click').length,
      languageCounts,
      topSizes: Array.from(sizeCounts, ([size, count]) => ({ size, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
      windowStart: monthStart,
    }), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'analytics_unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
};
