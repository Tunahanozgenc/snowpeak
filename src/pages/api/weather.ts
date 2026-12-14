import type { APIRoute } from 'astro';
import { requireApiFeature } from '../../lib/flags';
import { applyShopWeatherOverrides, getPalandokenWeather } from '../../lib/weather';

export const GET: APIRoute = async ({ locals }) => {
  const shop = locals.shop;
  if (!shop) {
    return new Response(JSON.stringify({ error: 'shop_not_found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const featureBlocked = requireApiFeature(shop, 'weather');
  if (featureBlocked) return featureBlocked;

  const rawWeather = await getPalandokenWeather();
  const weather = applyShopWeatherOverrides(rawWeather, shop);
  return new Response(JSON.stringify(weather), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
      Expires: new Date(Date.now() + 60 * 60 * 1000).toUTCString(),
    },
  });
};
