import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { getServerEnv } from '../../../lib/env.ts';
import { requireApiFeature } from '../../../lib/flags.ts';
import { sendTicklePushNotifications } from '../../../lib/push.ts';
import { getServiceClient } from '../../../lib/supabase.ts';
import type { PushDeviceType, PushSubscriptionRecord } from '../../../lib/types.ts';
import { adminPushSendSchema } from '../../../lib/validation.ts';

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
}

function isVapidConfigured(): boolean {
  return Boolean(
    getServerEnv('VAPID_PUBLIC_KEY') &&
      getServerEnv('VAPID_PRIVATE_KEY') &&
      getServerEnv('VAPID_SUBJECT')
  );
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

  const featureErr = requireApiFeature(shop, 'push');
  if (featureErr) {
    return appendCookiesToResponse(featureErr, auth.session.setCookies);
  }

  try {
    const service = getServiceClient();
    const subs = await service.select<Pick<PushSubscriptionRecord, 'id' | 'device_type'>>(
      'push_subscriptions',
      {
        columns: 'id,device_type',
        eq: { shop_id: shop.id },
      }
    );

    const byDevice: Record<PushDeviceType, number> = {
      ios: 0,
      android: 0,
      desktop: 0,
    };
    for (const sub of subs) {
      if (sub.device_type in byDevice) {
        byDevice[sub.device_type] += 1;
      }
    }

    return json(
      {
        count: subs.length,
        byDevice,
        vapidConfigured: isVapidConfigured(),
      },
      200,
      auth.session.setCookies
    );
  } catch {
    return json({ error: 'push_stats_failed' }, 500, auth.session.setCookies);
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

  const featureErr = requireApiFeature(shop, 'push');
  if (featureErr) {
    return appendCookiesToResponse(featureErr, auth.session.setCookies);
  }

  let rawBody: unknown = {};
  const textBody = await request.text();
  if (textBody.trim().length > 0) {
    try {
      rawBody = JSON.parse(textBody);
    } catch {
      return json({ error: 'invalid_json' }, 400, auth.session.setCookies);
    }
  }

  const parsed = adminPushSendSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json(
      { error: 'validation_error', issues: parsed.error.issues },
      400,
      auth.session.setCookies
    );
  }

  try {
    const service = getServiceClient();
    const subs = await service.select<Pick<PushSubscriptionRecord, 'id' | 'endpoint'>>(
      'push_subscriptions',
      {
        columns: 'id,endpoint',
        eq: { shop_id: shop.id },
      }
    );

    const dispatch = await sendTicklePushNotifications(subs);

    if (dispatch.expiredEndpoints.length > 0) {
      await service.delete<PushSubscriptionRecord>('push_subscriptions', {
        eq: { shop_id: shop.id },
        in: { endpoint: dispatch.expiredEndpoints },
      });
    }

    return json(
      {
        configured: dispatch.configured,
        total: subs.length,
        sent: dispatch.sent,
        failed: dispatch.failed,
        skipped: dispatch.skipped,
        cleanedExpired: dispatch.expiredEndpoints.length,
      },
      200,
      auth.session.setCookies
    );
  } catch {
    return json({ error: 'push_dispatch_failed' }, 500, auth.session.setCookies);
  }
};
