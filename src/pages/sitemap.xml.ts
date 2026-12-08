import type { APIRoute } from 'astro';
import { getHreflangLinks } from '../lib/i18n';

const PAGES = ['', '/urunler', '/paket', '/fiyatlar', '/egitmenler', '/kupon', '/gizlilik', '/go'];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = ({ url, locals }) => {
  const origin = url.origin.replace(/\/+$/, '');
  const arabicEnabled = locals.shop?.features.arabic ?? true;
  const langs = arabicEnabled ? ['tr', 'en', 'ru', 'ar'] : ['tr', 'en', 'ru'];

  const urls: string[] = [];
  for (const lang of langs) {
    for (const page of PAGES) {
      const pathSuffix = page === '' ? '/' : page;
      const loc = `${origin}/${lang}${pathSuffix}`;
      const alternates = getHreflangLinks(`/${lang}${pathSuffix}`, origin, arabicEnabled)
        .map(
          (alt) =>
            `<xhtml:link rel="alternate" hreflang="${escapeXml(alt.lang)}" href="${escapeXml(alt.href)}" />`
        )
        .join('');
      urls.push(`<url><loc>${escapeXml(loc)}</loc>${alternates}<changefreq>daily</changefreq></url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>`;
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
