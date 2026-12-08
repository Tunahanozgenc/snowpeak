import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFaqPageLd,
  buildPriceMatrixOfferCatalogLd,
  buildProductCatalogLd,
  buildSingleProductLd,
  buildSportsActivityLocationLd,
} from '../../src/lib/seo.ts';
import type { PriceMatrixConfig } from '../../src/lib/cms.ts';
import type { ProductRecord, ProductVariantRecord, ShopPublic } from '../../src/lib/types.ts';

function makeShop(overrides: Partial<ShopPublic> = {}): ShopPublic {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'snowpeak-palandoken',
    name: 'SnowPeak Palandöken',
    logo_url: null,
    theme_config: {
      latitude: 39.8528,
      longitude: 41.2836,
      address: 'Palandöken Kayak Merkezi Yolu, Erzurum',
      instagramHandle: '@snowpeakpalandoken',
      heroImageUrl: '/images/editorial/hero-mountain.jpg',
    },
    features: {
      arabic: true,
      wizard: true,
      coupons: true,
      weather: true,
      push: true,
      show_prices: true,
    },
    whatsapp_number: '+90 532 123 45 67',
    google_maps_url: 'https://maps.google.com/?q=Palandoken',
    google_review_url: 'https://g.page/r/snowpeak-review',
    google_rating: 4.9,
    google_review_count: 142,
    ...overrides,
  };
}

function makeProduct(overrides: Partial<ProductRecord> = {}): ProductRecord {
  return {
    id: '22222222-2222-4222-8222-222222222201',
    shop_id: '11111111-1111-4111-8111-111111111111',
    category: 'rental',
    title: {
      tr: 'Salomon S/Max 10',
      en: 'Salomon S/Max 10',
      ru: 'Salomon S/Max 10',
      ar: 'Salomon S/Max 10',
    },
    description: {
      tr: 'Performans kayak seti',
      en: 'Performance carving ski set',
      ru: 'Карвинговые лыжи',
      ar: 'طقم تزلج عالي الأداء',
    },
    price_daily: 1300,
    is_available: true,
    images: ['/images/editorial/gear-skis.jpg'],
    is_featured: true,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

test('buildSportsActivityLocationLd: outputs valid schema.org location, coordinates, aggregateRating, and languages', () => {
  const shop = makeShop();
  const ld = buildSportsActivityLocationLd({
    shop,
    origin: 'https://snowpeak.example.com/',
    canonicalUrl: 'https://snowpeak.example.com/tr/',
  }) as Record<string, any>;

  assert.equal(ld['@context'], 'https://schema.org');
  assert.deepEqual(ld['@type'], ['SportsActivityLocation', 'LocalBusiness']);
  assert.equal(ld['@id'], 'https://snowpeak.example.com/#organization');
  assert.equal(ld.name, 'SnowPeak Palandöken');
  assert.equal(ld.url, 'https://snowpeak.example.com/tr/');
  assert.equal(ld.image, 'https://snowpeak.example.com/images/editorial/hero-mountain.jpg');
  assert.equal(ld.geo['@type'], 'GeoCoordinates');
  assert.equal(ld.geo.latitude, 39.8528);
  assert.equal(ld.geo.longitude, 41.2836);
  assert.deepEqual(ld.availableLanguage, ['tr', 'en', 'ru', 'ar']);
  assert.deepEqual(ld.aggregateRating, {
    '@type': 'AggregateRating',
    ratingValue: '4.9',
    reviewCount: '142',
    bestRating: '5',
    worstRating: '1',
  });
  assert.deepEqual(ld.sameAs, [
    'https://instagram.com/snowpeakpalandoken',
    'https://maps.google.com/?q=Palandoken',
    'https://g.page/r/snowpeak-review',
  ]);

  // When arabic feature is disabled and rating/coords are omitted, defaults apply cleanly
  const minimalLd = buildSportsActivityLocationLd({
    shop: makeShop({
      features: { arabic: false, wizard: true, coupons: true, weather: true, push: true, show_prices: true },
      theme_config: {},
      google_maps_url: 'http://insecure.example.com',
      google_review_url: null,
      google_rating: undefined,
      google_review_count: undefined,
    }),
    origin: 'https://snowpeak.example.com',
    canonicalUrl: 'https://snowpeak.example.com/en/',
  }) as Record<string, any>;

  assert.deepEqual(minimalLd.availableLanguage, ['tr', 'en', 'ru']);
  assert.equal(minimalLd.geo.latitude, 39.8528);
  assert.equal(minimalLd.geo.longitude, 41.2836);
  assert.equal(minimalLd.aggregateRating.ratingValue, '4.9');
  assert.equal(minimalLd.aggregateRating.reviewCount, '128');
  assert.equal(minimalLd.sameAs, undefined);
});

test('buildSportsActivityLocationLd & buildFaqPageLd: sanitizes XSS payloads', () => {
  const ld = buildSportsActivityLocationLd({
    shop: makeShop({
      name: '<script>alert(1)</script>SnowPeak <b>Pro</b>',
      theme_config: {
        address: 'Palandöken <img src=x onerror=alert(1)> Road',
      },
    }),
    origin: 'https://snowpeak.example.com',
    canonicalUrl: 'https://snowpeak.example.com/tr/',
  }) as Record<string, any>;

  assert.equal(ld.name, 'alert(1)SnowPeak Pro');
  assert.equal(String(ld.address.streetAddress).includes('<'), false);
  assert.equal(String(ld.address.streetAddress).includes('>'), false);

  const faqLd = buildFaqPageLd([
    { q: '<script>xss()</script>Ön ödeme var mı?', a: 'Hayır, javascript:alert(1) ödeme dükkanda.' },
    { q: '   ', a: 'ignored empty question' },
  ]) as Record<string, any>;

  assert.equal(faqLd['@context'], 'https://schema.org');
  assert.equal(faqLd['@type'], 'FAQPage');
  assert.equal(faqLd.mainEntity.length, 1);
  assert.equal(faqLd.mainEntity[0]['@type'], 'Question');
  assert.equal(faqLd.mainEntity[0].name.includes('<script>'), false);
  assert.equal(faqLd.mainEntity[0].acceptedAnswer.text.includes('javascript:'), false);
});

test('buildSingleProductLd & buildProductCatalogLd: enforces showPrices Offer gating, availability, and sanitization', () => {
  const rentalProduct = makeProduct();
  const saleProduct = makeProduct({
    id: '22222222-2222-4222-8222-222222222202',
    category: 'sale',
    title: { en: '<script>bad</script>Smith Helmet' },
    price_daily: 4500,
    is_available: true,
  });

  const variants: ProductVariantRecord[] = [
    {
      id: 'v1',
      product_id: rentalProduct.id,
      shop_id: rentalProduct.shop_id,
      size_label: '165 cm',
      stock_count: 3,
    },
    {
      id: 'v2',
      product_id: saleProduct.id,
      shop_id: saleProduct.shop_id,
      size_label: 'M',
      stock_count: 0,
    },
  ];

  const pricedSingle = buildSingleProductLd({
    product: rentalProduct,
    variants: [variants[0]!],
    lang: 'en',
    origin: 'https://snowpeak.example.com',
    canonicalUrl: 'https://snowpeak.example.com/en/urunler/salomon-s-max-10',
    showPrices: true,
  }) as Record<string, any>;

  assert.equal(pricedSingle['@context'], 'https://schema.org');
  assert.equal(pricedSingle['@type'], 'Product');
  assert.equal(pricedSingle.offers['@type'], 'Offer');
  assert.equal(pricedSingle.offers.priceCurrency, 'TRY');
  assert.equal(pricedSingle.offers.price, '1300');
  assert.equal(pricedSingle.offers.availability, 'https://schema.org/InStock');
  assert.equal(pricedSingle.offers.itemCondition, 'https://schema.org/UsedCondition');

  const hiddenPriceSingle = buildSingleProductLd({
    product: saleProduct,
    variants: [variants[1]!],
    lang: 'en',
    origin: 'https://snowpeak.example.com',
    canonicalUrl: 'https://snowpeak.example.com/en/urunler/smith-helmet',
    showPrices: false,
  }) as Record<string, any>;

  assert.equal(hiddenPriceSingle.name.includes('<script>'), false);
  assert.equal('price' in hiddenPriceSingle.offers, false);
  assert.equal(hiddenPriceSingle.offers.availability, 'https://schema.org/OutOfStock');
  assert.equal(hiddenPriceSingle.offers.itemCondition, 'https://schema.org/NewCondition');

  const catalogLd = buildProductCatalogLd({
    products: [rentalProduct, saleProduct],
    variants,
    lang: 'en',
    origin: 'https://snowpeak.example.com',
    showPrices: false,
  }) as Record<string, any>;

  assert.equal(catalogLd['@context'], 'https://schema.org');
  assert.equal(catalogLd['@type'], 'ItemList');
  assert.equal(catalogLd.itemListElement.length, 2);
  assert.equal(catalogLd.itemListElement[0].position, 1);
  assert.equal('@context' in catalogLd.itemListElement[0].item, false);
  assert.equal('price' in catalogLd.itemListElement[0].item.offers, false);
});

test('buildPriceMatrixOfferCatalogLd: gates Offer price on showPrices and sanitizes matrix rows', () => {
  const matrix: PriceMatrixConfig = {
    columns: [
      { id: 'd1', label: '1 Day(s)', days: 1 },
      { id: 'd3', label: '3 Day(s)', days: 3 },
    ],
    sections: [
      {
        id: 'sets',
        title: 'Ski & Snowboard Sets',
        rows: [
          {
            id: 'r1',
            title: '<b>Economy</b> Ski',
            spec: '145-180 cm <script>alert(1)</script>',
            packageSlug: 'economy-kayak',
            prices: { d1: 900, d3: 2450 },
          },
        ],
      },
    ],
  };

  const withPrices = buildPriceMatrixOfferCatalogLd({
    matrix,
    lang: 'en',
    origin: 'https://snowpeak.example.com/',
    showPrices: true,
  }) as Record<string, any>;

  assert.equal(withPrices['@context'], 'https://schema.org');
  assert.equal(withPrices['@type'], 'OfferCatalog');
  assert.equal(withPrices.url, 'https://snowpeak.example.com/en/fiyatlar');
  assert.equal(withPrices.itemListElement.length, 1);
  assert.equal(withPrices.itemListElement[0]['@type'], 'Offer');
  assert.equal(withPrices.itemListElement[0].price, '900');
  assert.equal(withPrices.itemListElement[0].itemOffered.offers.price, '900');
  assert.equal(
    withPrices.itemListElement[0].itemOffered.offers.url,
    'https://snowpeak.example.com/en/paket?package=economy-kayak'
  );
  assert.equal(String(withPrices.itemListElement[0].itemOffered.name).includes('<b>'), false);
  assert.equal(String(withPrices.itemListElement[0].itemOffered.description).includes('<script>'), false);

  const withoutPrices = buildPriceMatrixOfferCatalogLd({
    matrix,
    lang: 'en',
    origin: 'https://snowpeak.example.com',
    showPrices: false,
  }) as Record<string, any>;

  assert.equal('price' in withoutPrices.itemListElement[0], false);
  assert.equal('price' in withoutPrices.itemListElement[0].itemOffered.offers, false);
});
