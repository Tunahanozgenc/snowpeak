import type { ShopFeatures, ShopPublic } from './types.ts';

export type FeatureFlag = keyof ShopFeatures;

export function isFeatureEnabled(shop: ShopPublic, flag: FeatureFlag): boolean {
  return Boolean(shop.features?.[flag]);
}

export function requirePageFeature(shop: ShopPublic, flag: FeatureFlag): Response | null {
  if (isFeatureEnabled(shop, flag)) {
    return null;
  }
  return new Response('Not Found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

export function requireApiFeature(shop: ShopPublic, flag: FeatureFlag): Response | null {
  if (isFeatureEnabled(shop, flag)) {
    return null;
  }
  return new Response(
    JSON.stringify({
      error: 'feature_disabled',
      feature: flag,
    }),
    {
      status: 403,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    }
  );
}

export function maskPriceForShop(shop: ShopPublic, price: number): number | null {
  if (!shop.features.show_prices) {
    return null;
  }
  return price;
}
