import type { ShopPublic } from './types.ts';

export interface ShopMapLinks {
  googleMapsUrl: string;
  yandexMapsUrl: string;
  latitude: number;
  longitude: number;
}

const DEFAULT_LAT = 39.8528;
const DEFAULT_LNG = 41.2836;

export function buildShopMapLinks(shop?: Pick<ShopPublic, 'theme_config' | 'google_maps_url'> | null): ShopMapLinks {
  const lat =
    typeof shop?.theme_config?.latitude === 'number' && Number.isFinite(shop.theme_config.latitude)
      ? shop.theme_config.latitude
      : DEFAULT_LAT;
  const lng =
    typeof shop?.theme_config?.longitude === 'number' && Number.isFinite(shop.theme_config.longitude)
      ? shop.theme_config.longitude
      : DEFAULT_LNG;

  const rawGoogle = shop?.google_maps_url?.trim() ?? '';
  const googleMapsUrl =
    rawGoogle.startsWith('https://') || rawGoogle.startsWith('http://')
      ? rawGoogle
      : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  const yandexMapsUrl = `https://yandex.com/maps/?pt=${lng},${lat}&z=16&l=map`;

  return {
    googleMapsUrl,
    yandexMapsUrl,
    latitude: lat,
    longitude: lng,
  };
}
