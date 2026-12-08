import type { ProductCategory, ProductRecord } from './types.ts';
import { pickLocalized } from './i18n.ts';

export const EDITORIAL_IMAGES = {
  heroRidge: '/images/editorial/hero-ridge.jpg',
  storyPowder: '/images/editorial/story-powder.jpg',
  gearSkis: '/images/editorial/gear-skis.jpg',
  gearSnowboard: '/images/editorial/gear-snowboard.jpg',
  gearBoots: '/images/editorial/gear-boots.jpg',
  loungeAtelier: '/images/editorial/lounge-atelier.jpg',
  actionCarving: '/images/editorial/action-carving.jpg',
  nightSkiing: '/images/editorial/night-skiing.jpg',
  gearHelmetGoggles: '/images/editorial/gear-helmet-goggles.jpg',
  gearOuterwear: '/images/editorial/gear-outerwear.jpg',
  waxAtelier: '/images/editorial/lounge-atelier.jpg',
  palandokenGondola: '/images/editorial/palandoken-gondola.jpg',
} as const;

export const DEFAULT_HERO_IMAGE = EDITORIAL_IMAGES.heroRidge;

export function sanitizeImageUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' ? parsed.toString() : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function getDefaultProductImage(input: {
  category: ProductCategory;
  titleTr?: string;
}): string {
  const title = (input.titleTr ?? '').toLowerCase();
  if (
    input.category === 'addon' ||
    title.includes('kask') ||
    title.includes('gözlük') ||
    title.includes('helmet') ||
    title.includes('goggle')
  ) {
    return EDITORIAL_IMAGES.gearHelmetGoggles;
  }
  if (title.includes('mont') || title.includes('pantolon') || title.includes('jacket')) {
    return EDITORIAL_IMAGES.gearOuterwear;
  }
  if (title.includes('bot') || title.includes('boot')) {
    return EDITORIAL_IMAGES.gearBoots;
  }
  if (title.includes('snowboard') || title.includes('board')) {
    return EDITORIAL_IMAGES.gearSnowboard;
  }
  if (input.category === 'sale') {
    return EDITORIAL_IMAGES.gearBoots;
  }
  return EDITORIAL_IMAGES.gearSkis;
}

export function resolveProductImages(product: Pick<ProductRecord, 'category' | 'title' | 'images'>): {
  images: string[];
  isCustomPhoto: boolean;
} {
  const custom = (product.images ?? [])
    .map((url) => sanitizeImageUrl(url))
    .filter((url): url is string => Boolean(url));

  if (custom.length > 0) {
    return { images: custom, isCustomPhoto: true };
  }

  const titleTr = pickLocalized(product.title, 'tr');
  return {
    images: [getDefaultProductImage({ category: product.category, titleTr })],
    isCustomPhoto: false,
  };
}
