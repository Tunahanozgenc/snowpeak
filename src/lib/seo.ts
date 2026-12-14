import type { PriceMatrixConfig } from './cms.ts';
import { pickLocalized, sanitizeText, slugifyProduct } from './i18n.ts';
import type { Lang, ProductRecord, ProductVariantRecord, ShopPublic } from './types.ts';

function cleanOrigin(origin: string): string {
  return origin.replace(/\/+$/, '');
}

function resolveSafeUrl(url: string | null | undefined, origin: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/')) {
    return `${cleanOrigin(origin)}${trimmed}`;
  }
  return undefined;
}

export function buildSportsActivityLocationLd(params: {
  shop: ShopPublic;
  origin: string;
  canonicalUrl: string;
  ogImageUrl?: string;
}): Record<string, unknown> {
  const { shop, origin, canonicalUrl, ogImageUrl } = params;
  const baseOrigin = cleanOrigin(origin);
  const name = sanitizeText(shop.name) || 'SnowPeak Palandöken';
  const streetAddress =
    sanitizeText(shop.theme_config.address) || 'Palandöken Kayak Merkezi Yolu, Erzurum';
  const latitude =
    typeof shop.theme_config.latitude === 'number' && Number.isFinite(shop.theme_config.latitude)
      ? shop.theme_config.latitude
      : 39.8528;
  const longitude =
    typeof shop.theme_config.longitude === 'number' && Number.isFinite(shop.theme_config.longitude)
      ? shop.theme_config.longitude
      : 41.2836;

  const sameAs: string[] = [];
  if (shop.theme_config.instagramHandle) {
    const handle = sanitizeText(shop.theme_config.instagramHandle).replace(/^@+/, '');
    if (handle) sameAs.push(`https://instagram.com/${encodeURIComponent(handle)}`);
  }
  if (shop.google_maps_url && shop.google_maps_url.startsWith('https://')) {
    sameAs.push(shop.google_maps_url);
  }
  if (shop.google_review_url && shop.google_review_url.startsWith('https://')) {
    sameAs.push(shop.google_review_url);
  }

  const ratingValue =
    typeof shop.google_rating === 'number' && Number.isFinite(shop.google_rating) && shop.google_rating > 0
      ? Math.min(5, shop.google_rating)
      : null;
  const reviewCount =
    typeof shop.google_review_count === 'number' && Number.isFinite(shop.google_review_count) && shop.google_review_count > 0
      ? Math.trunc(shop.google_review_count)
      : null;

  const availableLanguage = shop.features.arabic ? ['tr', 'en', 'ru', 'ar'] : ['tr', 'en', 'ru'];

  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['SportsActivityLocation', 'LocalBusiness'],
    '@id': `${baseOrigin}/#organization`,
    name,
    url: canonicalUrl,
    image: resolveSafeUrl(ogImageUrl ?? shop.theme_config.heroImageUrl ?? '/images/editorial/hero-mountain.jpg', baseOrigin),
    telephone: shop.whatsapp_number ? sanitizeText(shop.whatsapp_number) : undefined,
    priceRange: 'TRY',
    address: {
      '@type': 'PostalAddress',
      streetAddress,
      addressLocality: 'Palandöken',
      addressRegion: 'Erzurum',
      postalCode: '25070',
      addressCountry: 'TR',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude,
      longitude,
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
        opens: '08:00',
        closes: '20:30',
      },
    ],
    areaServed: {
      '@type': 'Place',
      name: 'Palandöken Ski Resort, Erzurum',
    },
    availableLanguage,
  };

  if (ratingValue !== null && reviewCount !== null) {
    ld.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: ratingValue.toFixed(1),
      reviewCount: String(reviewCount),
      bestRating: '5',
      worstRating: '1',
    };
  }

  if (sameAs.length > 0) {
    ld.sameAs = sameAs;
  }

  return ld;
}

export function buildFaqPageLd(
  faqItems: ReadonlyArray<{ q: string; a: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqItems
      .map((item) => ({
        '@type': 'Question',
        name: sanitizeText(item.q),
        acceptedAnswer: {
          '@type': 'Answer',
          text: sanitizeText(item.a),
        },
      }))
      .filter((entry) => entry.name.length > 0),
  };
}

export function buildSingleProductLd(params: {
  product: ProductRecord;
  variants: ProductVariantRecord[];
  lang: Lang;
  origin: string;
  canonicalUrl: string;
  imageUrl?: string;
  showPrices: boolean;
}): Record<string, unknown> {
  const { product, variants, lang, origin, canonicalUrl, imageUrl, showPrices } = params;
  const baseOrigin = cleanOrigin(origin);
  const title = pickLocalized(product.title, lang);
  const description = pickLocalized(product.description, lang) || title;
  const hasStock =
    product.is_available &&
    (variants.length === 0 || variants.some((v) => v.stock_count > 0));

  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    url: canonicalUrl,
    priceCurrency: 'TRY',
    availability: hasStock
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock',
    itemCondition:
      product.category === 'sale'
        ? 'https://schema.org/NewCondition'
        : 'https://schema.org/UsedCondition',
  };

  if (showPrices && Number.isFinite(Number(product.price_daily))) {
    offer.price = String(Number(product.price_daily));
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: title,
    description,
    sku: product.id,
    image: resolveSafeUrl(imageUrl ?? product.images[0] ?? '/images/editorial/gear-skis.jpg', baseOrigin),
    brand: {
      '@type': 'Brand',
      name: 'SnowPeak Palandöken',
    },
    offers: offer,
  };
}

export function buildProductCatalogLd(params: {
  products: ProductRecord[];
  variants: ProductVariantRecord[];
  lang: Lang;
  origin: string;
  showPrices: boolean;
}): Record<string, unknown> {
  const { products, variants, lang, origin, showPrices } = params;
  const baseOrigin = cleanOrigin(origin);
  const variantsByProduct = new Map<string, ProductVariantRecord[]>();
  for (const v of variants) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push(v);
    variantsByProduct.set(v.product_id, arr);
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: products.map((product, index) => {
      const slug = slugifyProduct(product.title, product.id);
      const canonicalUrl = `${baseOrigin}/${lang}/urunler/${slug}`;
      const productLd = buildSingleProductLd({
        product,
        variants: variantsByProduct.get(product.id) ?? [],
        lang,
        origin: baseOrigin,
        canonicalUrl,
        imageUrl: product.images[0],
        showPrices,
      });
      // Omit duplicate nested @context inside ItemList items
      const { ['@context']: _ctx, ...rest } = productLd;
      return {
        '@type': 'ListItem',
        position: index + 1,
        url: canonicalUrl,
        item: rest,
      };
    }),
  };
}

export function buildPriceMatrixOfferCatalogLd(params: {
  matrix: PriceMatrixConfig;
  lang: Lang;
  origin: string;
  showPrices: boolean;
}): Record<string, unknown> {
  const { matrix, lang, origin, showPrices } = params;
  const baseOrigin = cleanOrigin(origin);
  const items: Array<Record<string, unknown>> = [];

  for (const sec of matrix.sections) {
    for (const row of sec.rows) {
      const firstColId = matrix.columns[0]?.id ?? 'd1';
      const basePrice = row.prices[firstColId];
      const offer: Record<string, unknown> = {
        '@type': 'Offer',
        priceCurrency: 'TRY',
        availability: 'https://schema.org/InStock',
        url: row.packageSlug
          ? `${baseOrigin}/${lang}/paket?package=${encodeURIComponent(row.packageSlug)}`
          : `${baseOrigin}/${lang}/paket`,
      };
      if (showPrices && typeof basePrice === 'number' && Number.isFinite(basePrice)) {
        offer.price = String(basePrice);
      }

      items.push({
        '@type': 'Product',
        name: sanitizeText(row.title),
        description: sanitizeText(row.spec ?? sec.title),
        category: sanitizeText(sec.title),
        offers: offer,
      });
    }
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'OfferCatalog',
    name: 'SnowPeak Palandöken Price Matrix',
    url: `${baseOrigin}/${lang}/fiyatlar`,
    itemListElement: items.map((item) => ({
      '@type': 'Offer',
      itemOffered: item,
      priceCurrency: 'TRY',
      ...(showPrices &&
      typeof (item.offers as Record<string, unknown>)?.price === 'string'
        ? { price: (item.offers as Record<string, unknown>).price }
        : {}),
    })),
  };
}
