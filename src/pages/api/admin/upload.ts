import type { APIRoute } from 'astro';
import { appendCookiesToResponse, requireAdminSession } from '../../../lib/auth.ts';
import { getPublicEnv } from '../../../lib/env.ts';
import { validateImageBuffer } from '../../../lib/uploadValidation.ts';

function json(data: unknown, status: number, cookies: string[] = []): Response {
  const res = new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(res, cookies);
}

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

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'invalid_multipart' }, 400, auth.session.setCookies);
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return json({ error: 'file_required' }, 400, auth.session.setCookies);
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const check = validateImageBuffer(file.type, bytes);
  if (!check.ok || !check.ext) {
    return json({ error: check.error ?? 'invalid_file' }, 400, auth.session.setCookies);
  }

  const supabaseUrl = getPublicEnv('PUBLIC_SUPABASE_URL');
  const anonKey = getPublicEnv('PUBLIC_SUPABASE_ANON_KEY');
  if (!supabaseUrl || !anonKey) {
    return json({ error: 'storage_unconfigured' }, 500, auth.session.setCookies);
  }

  const objectPath = `${shop.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${check.ext}`;
  const uploadUrl = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/shop-assets/${objectPath}`;

  try {
    const storageRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${auth.session.accessToken}`,
        'Content-Type': file.type,
        'x-upsert': 'true',
      },
      body: bytes,
    });

    if (!storageRes.ok) {
      return json({ error: 'storage_upload_failed' }, 502, auth.session.setCookies);
    }

    const publicUrl = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/shop-assets/${objectPath}`;
    return json({ url: publicUrl }, 200, auth.session.setCookies);
  } catch {
    return json({ error: 'storage_upload_failed' }, 502, auth.session.setCookies);
  }
};
