import type { APIRoute } from 'astro';
import { appendCookiesToResponse, buildClearAuthCookies } from '../../../lib/auth.ts';

export const POST: APIRoute = async () => {
  const response = new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
  return appendCookiesToResponse(response, buildClearAuthCookies());
};
