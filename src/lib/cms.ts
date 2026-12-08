import { getAnonClient } from './supabase.ts';
import type { LocalizedText } from './types.ts';

export interface ShopPackageRecord {
  id: string;
  shop_id: string;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  discipline: 'ski' | 'snowboard' | 'kids' | 'vip';
  price_1d: number;
  price_2d: number;
  price_3d: number;
  price_5d: number;
  price_7d: number;
  included_items: string[];
  image_url: string | null;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface PriceMatrixColumn {
  id: string;
  label: string;
  days: number;
}

export interface PriceMatrixRow {
  id: string;
  title: string;
  spec?: string;
  packageSlug?: string;
  featured?: boolean;
  prices: Record<string, number>;
}

export interface PriceMatrixSection {
  id: string;
  title: string;
  rows: PriceMatrixRow[];
}

export interface PriceMatrixConfig {
  columns: PriceMatrixColumn[];
  sections: PriceMatrixSection[];
}

export const DEFAULT_PACKAGES: ShopPackageRecord[] = [
  {
    id: 'pkg-economy-kayak',
    shop_id: 'default',
    slug: 'economy-kayak',
    title: {
      tr: 'Rossignol Experience 82 — Ekonomi Kayak',
      en: 'Rossignol Experience 82 — Economy Ski',
      ru: 'Rossignol Experience 82 — Эконом лыжи',
      ar: 'Rossignol Experience 82 — اقتصادي',
    },
    subtitle: {
      tr: 'Başlangıç & orta seviye · Flex 60–80',
      en: 'Beginner & intermediate · Flex 60–80',
      ru: 'Для начинающих · Flex 60–80',
      ar: 'للمبتدئين والمتوسطين · Flex 60–80',
    },
    discipline: 'ski',
    price_1d: 900,
    price_2d: 1700,
    price_3d: 2450,
    price_5d: 3800,
    price_7d: 4950,
    included_items: [
      'Rossignol Experience 82 Kayak (145–180 cm)',
      'Flex 60–80 Ozonlu Konfor Bot (EU/MP)',
      'Alüminyum Baton Seti',
    ],
    image_url: '/images/editorial/gear-skis.jpg',
    is_featured: false,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'pkg-performance-kayak',
    shop_id: 'default',
    slug: 'performance-kayak',
    title: {
      tr: 'Salomon S/Max 10 — Performans Carving',
      en: 'Salomon S/Max 10 — Performance Carving',
      ru: 'Salomon S/Max 10 — Перформанс',
      ar: 'Salomon S/Max 10 — أداء عالي',
    },
    subtitle: {
      tr: 'Titanyum çekirdek · Flex 90–105',
      en: 'Titanium core · Flex 90–105',
      ru: 'Титановый сердечник · Flex 90–105',
      ar: 'قلب تيتانيوم · Flex 90–105',
    },
    discipline: 'ski',
    price_1d: 1300,
    price_2d: 2450,
    price_3d: 3550,
    price_5d: 5500,
    price_7d: 7200,
    included_items: [
      'Salomon S/Max 10 Titanyum Kayak',
      'Flex 90–105 Termal Bot (EU/MP)',
      'Seramik Kenar & Sıcak Wax Hazırlığı',
    ],
    image_url: '/images/editorial/gear-skis.jpg',
    is_featured: true,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'pkg-pro-vip-head',
    shop_id: 'default',
    slug: 'pro-vip-head',
    title: {
      tr: 'Head Supershape e-Speed — Pro VIP',
      en: 'Head Supershape e-Speed — Pro VIP',
      ru: 'Head Supershape e-Speed — Pro VIP',
      ar: 'Head Supershape e-Speed — Pro VIP',
    },
    subtitle: {
      tr: 'Ejder 3.176m yarış geometrisi · Flex 110–130',
      en: 'Ejder 3,176m race geometry · Flex 110–130',
      ru: 'Геометрия Кубка мира · Flex 110–130',
      ar: 'أداء احترافي · Flex 110–130',
    },
    discipline: 'vip',
    price_1d: 1750,
    price_2d: 3300,
    price_3d: 4750,
    price_5d: 7400,
    price_7d: 9600,
    included_items: [
      'Head Supershape e-Speed / Atomic Redster Q7',
      'Flex 110–130 Custom Fit Bot (EU/MP)',
      'Smith Vantage MIPS Kask + S3 Gözlük',
    ],
    image_url: '/images/editorial/gear-skis.jpg',
    is_featured: false,
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'pkg-burton-snowboard',
    shop_id: 'default',
    slug: 'burton-snowboard',
    title: {
      tr: 'Burton Custom Camber — Snowboard',
      en: 'Burton Custom Camber — Snowboard',
      ru: 'Burton Custom Camber — Сноуборд',
      ar: 'Burton Custom Camber — سنوبورد',
    },
    subtitle: {
      tr: '44 EU+ için Wide seçeneği · Boa Bot',
      en: 'Wide option for EU 44+ · Boa Boots',
      ru: 'Wide для EU 44+ · Ботинки Boa',
      ar: 'خيار Wide لمقاس 44+',
    },
    discipline: 'snowboard',
    price_1d: 1350,
    price_2d: 2550,
    price_3d: 3650,
    price_5d: 5700,
    price_7d: 7400,
    included_items: [
      'Burton Custom Camber (138–165W cm)',
      'Salomon Dialogue Boa Çift Kilit Bot',
      'Sıcak Wax & Kenar Bakımı Dahil',
    ],
    image_url: '/images/editorial/gear-snowboard.jpg',
    is_featured: false,
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'pkg-cocuk-set',
    shop_id: 'default',
    slug: 'cocuk-set',
    title: {
      tr: 'Junior Pro — Çocuk Kayak & Kask Seti',
      en: 'Junior Pro — Kids Ski & Helmet Set',
      ru: 'Junior Pro — Детский комплект',
      ar: 'Junior Pro — طقم أطفال',
    },
    subtitle: {
      tr: '80–130 cm · XS (51–54 cm) kask dahil',
      en: '80–130 cm · XS (51–54 cm) helmet included',
      ru: '80–130 см · Шлем XS (51–54 см)',
      ar: '80–130 سم مع خوذة',
    },
    discipline: 'kids',
    price_1d: 650,
    price_2d: 1200,
    price_3d: 1750,
    price_5d: 2750,
    price_7d: 3600,
    included_items: [
      'Çocuk Kayak (80–130 cm)',
      '26–37 EU / 16.5–23.5 MP Ozonlu Bot',
      'XS (51–54 cm) Koruyucu Kask Dahil',
    ],
    image_url: '/images/editorial/gear-boots.jpg',
    is_featured: false,
    is_active: true,
    sort_order: 5,
  },
];

export const DEFAULT_PRICE_MATRIX: PriceMatrixConfig = {
  columns: [
    { id: 'd1', label: '1 Gün', days: 1 },
    { id: 'd2', label: '2 Gün', days: 2 },
    { id: 'd3', label: '3 Gün', days: 3 },
    { id: 'd5', label: '5 Gün', days: 5 },
    { id: 'd7', label: '7 Gün', days: 7 },
  ],
  sections: [
    {
      id: 'sets',
      title: 'Kayak & Snowboard Setleri',
      rows: [
        { id: 'r1', title: 'Rossignol Experience 82 — Ekonomi Kayak', spec: '145–180 cm · Flex 60–80', packageSlug: 'economy-kayak', prices: { d1: 900, d2: 1700, d3: 2450, d5: 3800, d7: 4950 } },
        { id: 'r2', title: 'Salomon S/Max 10 — Performans Carving', spec: 'Titanyum · Flex 90–105', packageSlug: 'performance-kayak', featured: true, prices: { d1: 1300, d2: 2450, d3: 3550, d5: 5500, d7: 7200 } },
        { id: 'r3', title: 'Head Supershape e-Speed — Pro VIP', spec: 'Flex 110–130 · Kask & Gözlük Dahil', packageSlug: 'pro-vip-head', prices: { d1: 1750, d2: 3300, d3: 4750, d5: 7400, d7: 9600 } },
        { id: 'r4', title: 'Burton Custom Camber — Snowboard', spec: '138–165W cm · Boa Bot', packageSlug: 'burton-snowboard', prices: { d1: 1350, d2: 2550, d3: 3650, d5: 5700, d7: 7400 } },
        { id: 'r5', title: 'Junior Pro — Çocuk Komple Set', spec: '80–130 cm · Kask Dahil', packageSlug: 'cocuk-set', prices: { d1: 650, d2: 1200, d3: 1750, d5: 2750, d7: 3600 } },
      ],
    },
    {
      id: 'gear',
      title: 'Kıyafet & Koruma Ekipmanları',
      rows: [
        { id: 'g1', title: 'Smith Vantage MIPS Kask', spec: 'XS (51–54) .. XL (61–63 cm)', prices: { d1: 220, d2: 420, d3: 600, d5: 950, d7: 1250 } },
        { id: 'g2', title: 'Oakley Flight Deck M / OTG Gözlük', spec: 'S1/S2 Sis & S3 Güneş · Anti-Fog', prices: { d1: 200, d2: 380, d3: 550, d5: 850, d7: 1100 } },
        { id: 'g3', title: '20K Su Geçirmez Mont & Pantolon', spec: 'XS–XXL · Nefes Alabilir Membran', prices: { d1: 550, d2: 1050, d3: 1500, d5: 2350, d7: 3100 } },
      ],
    },
    {
      id: 'workshop',
      title: 'Atölye Wax & Çelik Bakımı',
      rows: [
        { id: 'w1', title: 'İnfrared Sıcak Wax & Seramik Çelik Bileme', spec: '20 dk atölye işlemi', prices: { d1: 650, d2: 650, d3: 650, d5: 650, d7: 650 } },
        { id: 'w2', title: 'P-Tex Taban Dolgu & Tam Yarış Bakımı', spec: 'Derin çizik onarım + race wax', prices: { d1: 1100, d2: 1100, d3: 1100, d5: 1100, d7: 1100 } },
      ],
    },
  ],
};

export async function getShopPackages(shopId: string): Promise<ShopPackageRecord[]> {
  try {
    const anon = getAnonClient();
    const rows = await anon.select<ShopPackageRecord>('shop_packages', {
      eq: { shop_id: shopId, is_active: true },
      order: 'sort_order.asc,created_at.asc',
    });
    if (Array.isArray(rows) && rows.length > 0) {
      return rows;
    }
  } catch {
    // Graceful fallback before 007_commercial_cms.sql is applied
  }
  return DEFAULT_PACKAGES;
}

export function localizePriceMatrix(
  matrix: PriceMatrixConfig,
  lang: 'tr' | 'en' | 'ru' | 'ar'
): PriceMatrixConfig {
  if (lang === 'tr') return matrix;

  const dayUnit =
    lang === 'en' ? 'Day(s)' : lang === 'ru' ? 'Дн.' : 'يوم';

  const sectionTitleMap: Record<string, Record<'en' | 'ru' | 'ar', string>> = {
    'Kayak & Snowboard Setleri': {
      en: 'Ski & Snowboard Sets',
      ru: 'Комплекты лыж и сноубордов',
      ar: 'أطقم التزلج والسنوبورد',
    },
    'Kıyafet & Koruma Ekipmanları': {
      en: 'Outerwear & Safety Gear',
      ru: 'Одежда и защита',
      ar: 'الملابس ومعدات الحماية',
    },
    'Atölye Wax & Çelik Bakımı': {
      en: 'Workshop Wax & Edge Tuning',
      ru: 'Сервис: парафин и канты',
      ar: 'صيانة الشمع والحواف',
    },
  };

  const rowTitleMap: Record<string, Record<'en' | 'ru' | 'ar', string>> = {
    'Rossignol Experience 82 — Ekonomi Kayak': {
      en: 'Rossignol Experience 82 — Economy Ski',
      ru: 'Rossignol Experience 82 — Эконом лыжи',
      ar: 'Rossignol Experience 82 — تزلج اقتصادي',
    },
    'Salomon S/Max 10 — Performans Carving': {
      en: 'Salomon S/Max 10 — Performance Carving',
      ru: 'Salomon S/Max 10 — Перформанс карвинг',
      ar: 'Salomon S/Max 10 — أداء متقدم',
    },
    'Head Supershape e-Speed — Pro VIP': {
      en: 'Head Supershape e-Speed — Pro VIP',
      ru: 'Head Supershape e-Speed — Pro VIP',
      ar: 'Head Supershape e-Speed — Pro VIP',
    },
    'Burton Custom Camber — Snowboard': {
      en: 'Burton Custom Camber — Snowboard',
      ru: 'Burton Custom Camber — Сноуборд',
      ar: 'Burton Custom Camber — سنوبورد',
    },
    'Junior Pro — Çocuk Komple Set': {
      en: 'Junior Pro — Kids Complete Set',
      ru: 'Junior Pro — Детский комплект',
      ar: 'Junior Pro — طقم أطفال متكامل',
    },
    'Smith Vantage MIPS Kask': {
      en: 'Smith Vantage MIPS Helmet',
      ru: 'Шлем Smith Vantage MIPS',
      ar: 'خوذة Smith Vantage MIPS',
    },
    'Oakley Flight Deck M / OTG Gözlük': {
      en: 'Oakley Flight Deck M / OTG Goggles',
      ru: 'Маска Oakley Flight Deck M / OTG',
      ar: 'نظارة Oakley Flight Deck M / OTG',
    },
    '20K Su Geçirmez Mont & Pantolon': {
      en: '20K Waterproof Jacket & Pants',
      ru: 'Мембранная куртка и брюки 20K',
      ar: 'سترة وبنطال مقاوم للماء 20K',
    },
    'İnfrared Sıcak Wax & Seramik Çelik Bileme': {
      en: 'Infrared Hot Wax & Ceramic Edge Tune',
      ru: 'Горячий парафин и заточка кантов',
      ar: 'تشميع حراري وصقل الحواف',
    },
    'P-Tex Taban Dolgu & Tam Yarış Bakımı': {
      en: 'P-Tex Base Repair & Full Race Tune',
      ru: 'Ремонт скользяка P-Tex и гоночный сервис',
      ar: 'إصلاح القاعدة وصيانة السباق',
    },
  };

  const specTranslate = (spec: string | undefined): string | undefined => {
    if (!spec) return undefined;
    if (lang === 'en') {
      return spec
        .replace('Tek seferlik atölye işlemi (20 dk)', 'One-time workshop service (20 min)')
        .replace('20 dk atölye işlemi', '20 min workshop service')
        .replace('Tek seferlik', 'One-time')
        .replace('atölye işlemi', 'workshop service')
        .replace('Derin çizik onarım + race wax', 'Base fill + race wax')
        .replace('Titanyum', 'Titanium')
        .replace('Kask & Gözlük Dahil', 'Helmet & Goggles Included')
        .replace('Kask Dahil', 'Helmet Included')
        .replace('Sis &', 'Fog &')
        .replace('Güneş', 'Sun')
        .replace('Nefes Alabilir Membran', 'Breathable Membrane')
        .replace('Boa Bot', 'Boa Boots')
        .replace(/\bdk\b/g, 'min');
    }
    if (lang === 'ru') {
      return spec
        .replace('Tek seferlik atölye işlemi (20 dk)', 'Разовый сервис в мастерской (20 мин)')
        .replace('20 dk atölye işlemi', '20 мин сервис')
        .replace('Tek seferlik', 'Разовый')
        .replace('dk atölye işlemi', 'мин сервис')
        .replace('atölye işlemi', 'сервис')
        .replace('Derin çizik onarım + race wax', 'Ремонт базы + гоночный парафин')
        .replace('Titanyum', 'Титан')
        .replace('Kask & Gözlük Dahil', 'Шлем и маска включены')
        .replace('Kask Dahil', 'Шлем включён')
        .replace('Sis &', 'Туман и')
        .replace('Güneş', 'Солнце')
        .replace('Nefes Alabilir Membran', 'Дышащая мембрана')
        .replace('Boa Bot', 'Ботинки Boa')
        .replace(/\bdk\b/g, 'мин');
    }
    if (lang === 'ar') {
      return spec
        .replace('Tek seferlik atölye işlemi (20 dk)', 'خدمة صيانة لمرة واحدة (20 دقيقة)')
        .replace('20 dk atölye işlemi', '20 دقيقة صيانة')
        .replace('Tek seferlik', 'لمرة واحدة')
        .replace('dk atölye işlemi', 'دقيقة صيانة')
        .replace('atölye işlemi', 'خدمة صيانة')
        .replace('Derin çizik onarım + race wax', 'إصلاح الخدوش + تشميع السباق')
        .replace('Titanyum', 'تيتانيوم')
        .replace('Kask & Gözlük Dahil', 'تشمل الخوذة والنظارة')
        .replace('Kask Dahil', 'تشمل الخوذة')
        .replace('Sis &', 'ضباب و')
        .replace('Güneş', 'شمس')
        .replace('Nefes Alabilir Membran', 'غشاء مسامي')
        .replace('Boa Bot', 'أحذية Boa')
        .replace(/\bdk\b/g, 'دقيقة');
    }
    return spec;
  };

  return {
    columns: matrix.columns.map((c) => ({
      ...c,
      label: `${c.days} ${dayUnit}`,
    })),
    sections: matrix.sections.map((sec) => ({
      ...sec,
      title: sectionTitleMap[sec.title]?.[lang] ?? sec.title,
      rows: sec.rows.map((r) => ({
        ...r,
        title: rowTitleMap[r.title]?.[lang] ?? r.title,
        spec: specTranslate(r.spec),
      })),
    })),
  };
}

export async function getShopPriceMatrix(
  shopId: string,
  lang: 'tr' | 'en' | 'ru' | 'ar' = 'tr'
): Promise<PriceMatrixConfig> {
  try {
    const anon = getAnonClient();
    const row = await anon.selectSingle<{ columns: PriceMatrixColumn[]; sections: PriceMatrixSection[] }>(
      'shop_price_matrix',
      { eq: { shop_id: shopId } }
    );
    if (row && Array.isArray(row.columns) && row.columns.length > 0 && Array.isArray(row.sections)) {
      return localizePriceMatrix({ columns: row.columns, sections: row.sections }, lang);
    }
  } catch {
    // Graceful fallback before 007_commercial_cms.sql is applied
  }
  return localizePriceMatrix(DEFAULT_PRICE_MATRIX, lang);
}
