import type { ProductCategory, ProductRecord } from './types.ts';
import { pickLocalized } from './i18n.ts';

export const DEFAULT_HERO_IMAGE = '/images/hero-palandoken.svg';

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
  if (input.category === 'addon' || title.includes('kask') || title.includes('gözlük')) {
    return '/images/helmet-goggles.svg';
  }
  if (title.includes('snowboard') || title.includes('board')) {
    return '/images/snowboard-set.svg';
  }
  if (input.category === 'sale') {
    return '/images/helmet-goggles.svg';
  }
  return '/images/ski-set.svg';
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
