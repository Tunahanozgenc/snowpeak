import type { APIRoute } from 'astro';
import { getAdminPath } from '../lib/env';
import { createAdminManifest } from '../lib/pwa';

export const GET: APIRoute = () => {
  return new Response(JSON.stringify(createAdminManifest(getAdminPath())), {
    status: 200,
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
};
