import type { APIRoute } from 'astro';

const PAGES = ['', '/urunler', '/paket', '/fiyatlar', '/kupon', '/gizlilik'];

export const GET: APIRoute = ({ url, locals }) => {
  const origin = url.origin.replace(/\/+$/, '');
  const arabicEnabled = locals.shop?.features.arabic ?? true;
  const langs = arabicEnabled ? ['tr', 'en', 'ru', 'ar'] : ['tr', 'en', 'ru'];

  const urls: string[] = [];
  for (const lang of langs) {
    for (const page of PAGES) {
      const loc = `${origin}/${lang}${page === '' ? '/' : page}`;
      urls.push(`<url><loc>${loc}</loc><changefreq>daily</changefreq></url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
