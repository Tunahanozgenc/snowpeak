import type { Lang, LocalizedText } from './types.ts';

export const SUPPORTED_LANGS = ['tr', 'en', 'ru', 'ar'] as const;

export function parseLang(raw: string | undefined): Lang | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'tr' || normalized === 'en' || normalized === 'ru' || normalized === 'ar') {
    return normalized;
  }
  return null;
}

export function getDir(lang: Lang): 'ltr' | 'rtl' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function sanitizeText(input: unknown): string {
  if (typeof input !== 'string') return '';
  let text = input
    // Remove ASCII control characters except standard space
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    // Strip HTML/XML tags (including unclosed tag starts)
    .replace(/<\/?[a-zA-Z!/?][^>]*>?/g, '')
    .replace(/<[^>]*>/g, '');

  // Strip dangerous URI schemes repeatedly to avoid nested bypasses
  let prev: string;
  do {
    prev = text;
    text = text.replace(/\b(?:javascript|vbscript|data)\s*:/gi, '');
  } while (text !== prev);

  return text.replace(/\s+/g, ' ').trim();
}

export function pickLocalized(
  jsonb: LocalizedText | string | null | undefined,
  lang: Lang,
  fallback = ''
): string {
  if (jsonb === null || jsonb === undefined) {
    return sanitizeText(fallback);
  }
  if (typeof jsonb === 'string') {
    const clean = sanitizeText(jsonb);
    return clean || sanitizeText(fallback);
  }

  const candidates: Array<string | undefined> = [
    jsonb[lang],
    jsonb.tr,
    jsonb.en,
    jsonb.ru,
    jsonb.ar,
    ...Object.values(jsonb),
  ];

  for (const candidate of candidates) {
    if (typeof candidate === 'string') {
      const clean = sanitizeText(candidate);
      if (clean.length > 0) return clean;
    }
  }

  return sanitizeText(fallback);
}

const TURKISH_CHAR_MAP: Record<string, string> = {
  ğ: 'g',
  Ğ: 'g',
  ü: 'u',
  Ü: 'u',
  ş: 's',
  Ş: 's',
  ı: 'i',
  I: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ç: 'c',
  Ç: 'c',
};

export function slugifyProduct(
  title: LocalizedText | string | null | undefined,
  id: string
): string {
  const rawTitle =
    typeof title === 'string'
      ? sanitizeText(title)
      : pickLocalized(title, 'tr', pickLocalized(title, 'en', ''));

  if (!rawTitle) return id;

  const mapped = rawTitle.replace(/[ğĞüÜşŞıIİöÖçÇ]/g, (ch) => TURKISH_CHAR_MAP[ch] ?? ch);
  const ascii = mapped
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return ascii.length > 0 ? ascii : id;
}

function getNumberLocale(lang: Lang): string {
  if (lang === 'ar') return 'ar-u-nu-latn';
  if (lang === 'ru') return 'ru-RU';
  if (lang === 'en') return 'en-US';
  return 'tr-TR';
}

export function formatNumber(value: number, lang: Lang): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat(getNumberLocale(lang), {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatAltitudeMeters(value: number, lang: Lang): string {
  const unit = lang === 'ru' ? 'м' : lang === 'ar' ? 'م' : 'm';
  return `${formatNumber(value, lang)} ${unit}`;
}

export function formatCurrencyTRY(value: number, lang: Lang): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat(getNumberLocale(lang), {
    minimumFractionDigits: safeValue % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safeValue);
  return lang === 'en' || lang === 'ru' ? `${formatted} TRY` : `${formatted} TL`;
}

export function formatDateTime(iso: string | Date, lang: Lang): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const locale =
    lang === 'ar'
      ? 'ar-u-nu-latn'
      : lang === 'ru'
        ? 'ru-RU'
        : lang === 'en'
          ? 'en-GB'
          : 'tr-TR';
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Istanbul',
  }).format(date);
}

export interface HreflangLink {
  lang: Lang | 'x-default';
  href: string;
}

export function getHreflangLinks(
  pathname: string,
  origin: string,
  arabicEnabled: boolean
): HreflangLink[] {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const stripped = normalizedPath.replace(/^\/(?:tr|en|ru|ar)(?=\/|$)/, '') || '/';
  const suffix = stripped === '/' ? '/' : stripped;

  const langs: Lang[] = arabicEnabled ? ['tr', 'en', 'ru', 'ar'] : ['tr', 'en', 'ru'];
  const links: HreflangLink[] = langs.map((lang) => ({
    lang,
    href: `${cleanOrigin}/${lang}${suffix === '/' ? '/' : suffix}`,
  }));

  links.push({
    lang: 'x-default',
    href: `${cleanOrigin}/tr${suffix === '/' ? '/' : suffix}`,
  });

  return links;
}

export interface UiDictionary {
  brandTagline: string;
  navHome: string;
  navCatalog: string;
  navWizard: string;
  navPriceList: string;
  navInstructors: string;
  navCoupons: string;
  navContact: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroSecondaryCta: string;
  weatherTitle: string;
  weatherPisteOpen: string;
  weatherPisteCaution: string;
  weatherTempLabel: string;
  weatherWindLabel: string;
  weatherUpdatedLabel: string;
  weatherFallbackNotice: string;
  categoriesTitle: string;
  categoryRental: string;
  categorySale: string;
  categoryAddon: string;
  categoryAll: string;
  featuredTitle: string;
  perDay: string;
  priceOnRequest: string;
  inStock: string;
  outOfStock: string;
  viewDetails: string;
  selectInWizard: string;
  trustNoPrepayment: string;
  trustSizeGuarantee: string;
  trustNearSlope: string;
  mapTitle: string;
  mapSubtitle: string;
  mapDirections: string;
  mapPending: string;
  whatsappButton: string;
  whatsappPending: string;
  whatsappSoon: string;
  demoDisclaimer: string;
  kvkkTitle: string;
  kvkkConsentLabel: string;
  marketingConsentLabel: string;
  noTcNote: string;
  wizardTitle: string;
  wizardSubtitle: string;
  wizardStep1: string;
  wizardStep2: string;
  wizardStep3: string;
  wizardNext: string;
  wizardBack: string;
  wizardSubmit: string;
  wizardSubmitting: string;
  wizardDaysLabel: string;
  wizardAddonsLabel: string;
  wizardMeasurementsLabel: string;
  wizardHeightLabel: string;
  wizardWeightLabel: string;
  wizardShoeLabel: string;
  wizardCouponLabel: string;
  wizardCouponPlaceholder: string;
  wizardNameLabel: string;
  wizardPhoneLabel: string;
  wizardStudentLabel: string;
  wizardSummaryTitle: string;
  wizardEstimatedTotal: string;
  couponPageTitle: string;
  couponPageSubtitle: string;
  couponSubmit: string;
  couponCodeLabel: string;
  couponDiscountLabel: string;
  couponValidUntilLabel: string;
  leadConfirmTitle: string;
  leadConfirmSubtitle: string;
  leadReferenceLabel: string;
  leadDaysLabel: string;
  leadItemsLabel: string;
  leadTotalLabel: string;
  leadStatusLabels: Record<'pending' | 'contacted' | 'active' | 'returned' | 'cancelled', string>;
  notFoundTitle: string;
  notFoundMessage: string;
  notFoundCta: string;
  errGeneric: string;
  errRateLimited: string;
  errTurnstile: string;
  errValidation: string;
  errKvkkRequired: string;
  errFeatureDisabled: string;
  errUnauthorized: string;
  adminTitle: string;
  adminLoginTitle: string;
  adminEmailLabel: string;
  adminPasswordLabel: string;
  adminLoginButton: string;
  adminLogoutButton: string;
  adminTabLeads: string;
  adminTabProducts: string;
  adminTabCampaigns: string;
  adminTabCoupons: string;
  adminTabPush: string;
  navPrivacy: string;
  privacyTitle: string;
  privacyBody: string;
  faqTitle: string;
  faqSubtitle: string;
  faqItems: ReadonlyArray<{ q: string; a: string }>;
  hygieneBadge: string;
  hygieneDetail: string;
  contactCallLabel: string;
  contactHoursLabel: string;
  contactGondolaBadge: string;
  saleBadge: string;
  rentalBadge: string;
  whatsappAsk: string;
  heroStatsPeak: string;
  heroStatsGondola: string;
  heroStatsStock: string;
  closingHeadline: string;
  closingSub: string;
  weatherVisibilityLabel: string;
  weatherForecast5dTitle: string;
  weatherEjderCamCta: string;
  weatherManualOverrideBadge: string;
  weatherSnowDepthLabel: string;
  techStiffnessLabel: string;
  techSpeedLabel: string;
  techPowderLabel: string;
  pisteMatcherBadge: string;
  pisteMatcherTitle: string;
  pisteMatcherSubtitle: string;
  pisteMatcherFlexLabel: string;
  pisteMatcherRecommendedLabel: string;
  pisteMatcherCta: string;
  wizardRidersLabel: string;
  wizardRidersUnit: string;
  wizardSavingsBadgePrefix: string;
  wizardGroupDiscountNote: string;
  wizardMultiDayDiscountNote: string;
  wizardTieredBadge: string;
  wizardProtectionLabel: string;
  wizardProtectionSub: string;
  wizardProtectionPerRider: string;
  wizardHotelToggleLabel: string;
  wizardHotelToggleSub: string;
  wizardHotelSelectLabel: string;
  wizardHotelCustomLabel: string;
  wizardHotelCustomPlaceholder: string;
  wizardHotelRoomLabel: string;
  wizardHotelRoomPlaceholder: string;
  wizardHotelWindowLabel: string;
  wizardHotelWindowMorning: string;
  wizardHotelWindowEvening: string;
  wizardHotelFreeBadge: string;
  wizardInstantWhatsapp: string;
  wizardDraftRestoredNote: string;
  peakModeDefaultBadge: string;
  reviewsBadge: string;
  reviewsTitle: string;
  reviewsCountSuffix: string;
  reviewsGoogleCta: string;
  reviewsItems: ReadonlyArray<{ name: string; origin: string; quote: string; rating: number }>;
  offlinePassTitle: string;
  offlinePassSubtitle: string;
  offlinePassEmptyTitle: string;
  offlinePassEmptyBody: string;
  offlinePassEmptyCta: string;
  offlinePassSavedBadge: string;
  offlinePassHotelLabel: string;
  offlinePassProtectionBadge: string;
  offlinePassClearLabel: string;
}

const TR_DICT: UiDictionary = {
  brandTagline: 'Palandöken Kayak & Snowboard Kiralama',
  navHome: 'Ana Sayfa',
  navCatalog: 'Kiralık & Satılık',
  navWizard: 'Kiralama & Paketler',
  navPriceList: 'Fiyat Listesi',
  navInstructors: 'Eğitmenler',
  navCoupons: 'İndirim & Kupon',
  navContact: 'Konum & İletişim',
  heroBadge: 'Palandöken · 3.176 m',
  heroTitle: 'Piste Çıkmaya Hazır Ekipman',
  heroSubtitle: 'Setini 30 saniyede ayırt, dükkanda 2 dakikada teslim al.',
  heroCta: 'Paketini Oluştur',
  heroSecondaryCta: 'Ekipmanları İncele',
  weatherTitle: 'Palandöken Pist Hava Durumu',
  weatherPisteOpen: 'Pist Açık',
  weatherPisteCaution: 'Rüzgar Uyarısı',
  weatherTempLabel: 'Sıcaklık',
  weatherWindLabel: 'Rüzgar',
  weatherUpdatedLabel: 'Güncelleme',
  weatherFallbackNotice: 'Anlık tahmin geçici olarak tahmini değer göstermektedir.',
  categoriesTitle: 'Kategoriler',
  categoryRental: 'Kiralık Setler',
  categorySale: 'Satış Ürünleri',
  categoryAddon: 'Ekstralar & Kask',
  categoryAll: 'Tümü',
  featuredTitle: 'Öne Çıkan Ekipmanlar',
  perDay: '/ gün',
  priceOnRequest: 'Fiyat bilgisi WhatsApp üzerinden paylaşılır',
  inStock: 'Stokta',
  outOfStock: 'Tükendi',
  viewDetails: 'Detayları Gör',
  selectInWizard: 'Pakete Ekle',
  trustNoPrepayment: 'Ön ödeme yok',
  trustSizeGuarantee: 'Beden değişim garantisi',
  trustNearSlope: 'Piste 7 dk mesafe',
  mapTitle: 'Konum & Ulaşım',
  mapSubtitle: 'Palandöken Kayak Merkezi yolu üzeri',
  mapDirections: 'Yol Tarifi Al',
  mapPending: 'Harita bağlantısı yakında eklenecektir.',
  whatsappButton: 'WhatsApp ile Rezervasyonu Tamamla',
  whatsappPending: 'WhatsApp hattı yakında aktif olacaktır. Talebiniz kaydedildi.',
  whatsappSoon: 'WhatsApp iletişim numarası henüz eklenmedi',
  demoDisclaimer: 'Bu vitrin demo verileriyle çalışmaktadır; gösterilen fiyatlar örnek amaçlıdır.',
  kvkkTitle: 'KVKK Aydınlatma ve İletişim',
  kvkkConsentLabel: 'KVKK Aydınlatma Metnini okudum; talebimin işlenmesi için ad ve telefon bilgilerimin kullanılmasını onaylıyorum.',
  marketingConsentLabel: 'Kampanya ve indirim duyurularını almak istiyorum (isteğe bağlı).',
  noTcNote: 'Güvenliğiniz için T.C. Kimlik Numarası kesinlikle istenmez.',
  wizardTitle: 'Kiralama Paketi Sihirbazı',
  wizardSubtitle: '3 adımda size uygun ekipmanı hazırlayalım.',
  wizardStep1: 'Ekipman Seçimi',
  wizardStep2: 'Süre, Ekstralar & Ölçüler',
  wizardStep3: 'İletişim & Onay',
  wizardNext: 'Devam Et',
  wizardBack: 'Geri',
  wizardSubmit: 'Talebi Oluştur',
  wizardSubmitting: 'Gönderiliyor...',
  wizardDaysLabel: 'Kiralama Süresi (Gün)',
  wizardAddonsLabel: 'Ek Ekipmanlar',
  wizardMeasurementsLabel: 'Hızlı Hazırlık Ölçüleri (İsteğe Bağlı)',
  wizardHeightLabel: 'Boy (cm)',
  wizardWeightLabel: 'Kilo (kg)',
  wizardShoeLabel: 'Ayak Numarası',
  wizardCouponLabel: 'Kupon Kodu (Varsa)',
  wizardCouponPlaceholder: 'SNOW-XXXXX',
  wizardNameLabel: 'Ad Soyad',
  wizardPhoneLabel: 'Telefon Numarası',
  wizardStudentLabel: 'Öğrenciyim (%20 öğrenci indirimi için)',
  wizardSummaryTitle: 'Özet',
  wizardEstimatedTotal: 'Tahmini Tutar',
  couponPageTitle: 'Özel İndirim Kuponu Al',
  couponPageSubtitle: 'Dükkanda veya paket sihirbazında kullanabileceğiniz anlık kupon kodu oluşturun.',
  couponSubmit: 'Kupon Oluştur',
  couponCodeLabel: 'Kupon Kodunuz',
  couponDiscountLabel: 'İndirim Oranı',
  couponValidUntilLabel: 'Geçerlilik',
  leadConfirmTitle: 'Talebiniz Alındı',
  leadConfirmSubtitle: 'Ekipmanlarınızı hazırlamamız için WhatsApp üzerinden tek tıkla onay verebilirsiniz.',
  leadReferenceLabel: 'Talep Kodu',
  leadDaysLabel: 'Gün Sayısı',
  leadItemsLabel: 'Seçilen Ekipmanlar',
  leadTotalLabel: 'Tahmini Tutar',
  leadStatusLabels: {
    pending: 'Bekliyor',
    contacted: 'İletişime Geçildi',
    active: 'Kirada',
    returned: 'İade Edildi',
    cancelled: 'İptal',
  },
  notFoundTitle: 'Sayfa Bulunamadı',
  notFoundMessage: 'Aradığınız sayfa veya mağaza bulunamadı.',
  notFoundCta: 'Ana Sayfaya Dön',
  errGeneric: 'İşlem sırasında bir hata oluştu. Lütfen tekrar deneyin.',
  errRateLimited: 'Çok fazla istek gönderildi. Lütfen birkaç dakika sonra tekrar deneyin.',
  errTurnstile: 'Güvenlik doğrulaması başarısız oldu. Lütfen tekrar deneyin.',
  errValidation: 'Lütfen girdiğiniz bilgileri kontrol edin.',
  errKvkkRequired: 'Devam etmek için KVKK aydınlatma onayı gereklidir.',
  errFeatureDisabled: 'Bu özellik şu anda bu mağazada aktif değildir.',
  errUnauthorized: 'Yetkisiz erişim. Lütfen giriş yapın.',
  adminTitle: 'Patron Paneli',
  adminLoginTitle: 'Mağaza Yönetim Girişi',
  adminEmailLabel: 'E-posta',
  adminPasswordLabel: 'Şifre',
  adminLoginButton: 'Giriş Yap',
  adminLogoutButton: 'Çıkış',
  adminTabLeads: 'Talepler',
  adminTabProducts: 'Ürünler',
  adminTabCampaigns: 'Kampanya',
  adminTabCoupons: 'Kuponlar',
  adminTabPush: 'Bildirim',
  navPrivacy: 'Gizlilik & KVKK',
  privacyTitle: 'Gizlilik ve KVKK Aydınlatma Metni',
  privacyBody: 'Rezervasyon ve indirim taleplerinizde yalnızca adınız ve telefon numaranız işlenir; T.C. Kimlik Numarası kesinlikle talep edilmez ve saklanmaz. Verileriniz üçüncü taraflarla paylaşılmaz.',
  faqTitle: 'Sıkça Sorulan Sorular & Hijyen Standardı',
  faqSubtitle: 'Palandöken’de sıfır bekleme ve üst düzey hijyenle piste çıkmanız için bilmeniz gerekenler.',
  faqItems: [
    { q: 'Ön ödeme veya kimlik depozitosu gerekiyor mu?', a: 'Hayır. Online ön ödeme alınmaz ve T.C. Kimlik kartı alıkonulmaz. Ödeme dükkanda teslimat sırasında yapılır.' },
    { q: 'Botlar ve kasklar nasıl dezenfekte ediliyor?', a: 'Her kiralama sonrasında tüm botlar ozonlu sıcak hava kabinlerinde kurutulur ve medikal düzeyde hijyen spreyiyle dezenfekte edilir.' },
    { q: 'Pistte beden uymazsa değişim yapabilir miyim?', a: 'Evet. Tüm kiralamalarda ücretsiz ve anında beden değişim garantisi sunuyoruz.' },
    { q: 'Gondola / teleferiğe ne kadar yakınsınız?', a: 'Atölyemiz Palandöken Gondola istasyonuna yalnızca 350 metre (yaklaşık 7 dakika yürüme) mesafededir.' },
    { q: 'Önceden rezervasyon yaptığımda sıra bekler miyim?', a: 'Boy, kilo ve ayak ölçünüze göre ekipmanınız önceden hazırlanır; dükkanda ortalama 2 dakikada teslim alıp piste çıkarsınız.' },
  ],
  hygieneBadge: 'OZON HİJYEN STANDARDI',
  hygieneDetail: 'Her kullanımdan sonra 45°C ozonlu kurutma, bakteri/koku giderme ve seramik kenar bakımı.',
  contactCallLabel: 'Hemen Ara',
  contactHoursLabel: 'Çalışma Saatleri',
  contactGondolaBadge: 'Gondola İstasyonu · 350m / 7 dk',
  saleBadge: 'Satılık',
  rentalBadge: 'Kiralık',
  whatsappAsk: 'WhatsApp ile Sor',
  heroStatsPeak: 'Zirve Rakımı',
  heroStatsGondola: 'Piste Mesafe',
  heroStatsStock: 'Hazır Stok',
  closingHeadline: 'İlk Teleferiğe Hazır mısın?',
  closingSub: 'Setini 30 saniyede ayırt, dükkanda 2 dakikada teslim al.',
  weatherVisibilityLabel: 'Görüş Mesafesi',
  weatherForecast5dTitle: '5 Günlük Zirve Tahmini',
  weatherEjderCamCta: 'Ejder 3200 Canlı Kameralar',
  weatherManualOverrideBadge: 'Saha Ölçümü',
  weatherSnowDepthLabel: 'Kar Kalınlığı',
  techStiffnessLabel: 'Sertlik',
  techSpeedLabel: 'Hız',
  techPowderLabel: 'Toz Kar',
  pisteMatcherBadge: 'PİST-EKİPMAN EŞLEŞTİRİCİ',
  pisteMatcherTitle: 'Hangi Pistte Kayacaksın?',
  pisteMatcherSubtitle: 'Palandöken pistini seç, sana en uygun sertlik ve set sınıfını hemen eşleştirelim.',
  pisteMatcherFlexLabel: 'Önerilen Flex',
  pisteMatcherRecommendedLabel: 'Önerilen Sınıf',
  pisteMatcherCta: 'Bu Piste Uygun Paketi Seç',
  wizardRidersLabel: 'Kişi Sayısı',
  wizardRidersUnit: 'kişi',
  wizardSavingsBadgePrefix: 'Toplam Kazanç',
  wizardGroupDiscountNote: '3+ kişi %10, 5+ kişi %15 grup indirimi',
  wizardMultiDayDiscountNote: '3+ gün %10, 5+ gün %15 uzun kiralama indirimi',
  wizardTieredBadge: 'Otomatik Grup / Çoklu Gün İndirimi',
  wizardProtectionLabel: 'Hasar Güvencesi & Sınırsız Beden Değişimi',
  wizardProtectionSub: 'Çizik/bağlama güvencesi + gün içinde sınırsız kayak/bot değişimi.',
  wizardProtectionPerRider: '/ kişi',
  wizardHotelToggleLabel: 'Otel Konsiyerj Teslimat & Alım',
  wizardHotelToggleSub: 'Palandöken otelinize sabah teslim veya akşam iade alımı.',
  wizardHotelSelectLabel: 'Palandöken Oteli Seçin',
  wizardHotelCustomLabel: 'Diğer Otel Adı',
  wizardHotelCustomPlaceholder: 'Otel adını yazın',
  wizardHotelRoomLabel: 'Oda No / Saat Notu (İsteğe Bağlı)',
  wizardHotelRoomPlaceholder: 'Örn. Oda 304 · 08:15 lobi',
  wizardHotelWindowLabel: 'Teslimat Penceresi',
  wizardHotelWindowMorning: 'Sabah Teslim (08:00–09:30)',
  wizardHotelWindowEvening: 'Akşam İade Alımı (17:00–19:00)',
  wizardHotelFreeBadge: 'Ücretsiz Konsiyerj',
  wizardInstantWhatsapp: 'WhatsApp ile Anında Gönder',
  wizardDraftRestoredNote: 'Önceki seçimleriniz cihazınızdan geri yüklendi.',
  peakModeDefaultBadge: 'Yoğun Dönem · Sınırlı Stok',
  reviewsBadge: 'DOĞRULANMIŞ MİSAFİR DENEYİMİ',
  reviewsTitle: 'Palandöken Misafirleri Ne Diyor?',
  reviewsCountSuffix: 'Google Yorumu',
  reviewsGoogleCta: 'Google Yorumlarını Gör',
  reviewsItems: [
    {
      name: 'Emre K.',
      origin: 'İstanbul',
      quote: 'Gondola yürüyerek 7 dakika. Ön rezervasyonla girdiğimiz gibi botlar ozonlanmış ve hazır bekliyordu.',
      rating: 5,
    },
    {
      name: 'Elena V.',
      origin: 'Moskova',
      quote: 'Burton Wide seçeneği ve sıcak wax hazırlığı Ejder 3200 inişinde muazzam fark yarattı.',
      rating: 5,
    },
    {
      name: 'Tariq A.',
      origin: 'Riyad',
      quote: 'Arapça destek ve otele teslim hizmeti ailemiz için çok rahattı. Tertemiz ve yeni ekipmanlar.',
      rating: 5,
    },
    {
      name: 'Daniel M.',
      origin: 'Londra',
      quote: 'Çelikler jilet gibiydi, kask ve gözlük dahil sıfır bekleme ile 2 dakikada piste çıktık.',
      rating: 5,
    },
  ],
  offlinePassTitle: 'Çevrimdışı Dağ QR Kartı',
  offlinePassSubtitle: 'Gondol altında internet çekmese bile kayıtlı rezervasyon QR kodunuzu buradan gösterebilirsiniz.',
  offlinePassEmptyTitle: 'Kayıtlı Dağ Kartı Bulunamadı',
  offlinePassEmptyBody: 'Paket sihirbazından rezervasyon oluşturduğunuzda çevrimdışı QR kartınız bu cihaza otomatik kaydedilir.',
  offlinePassEmptyCta: 'Paketini Oluştur',
  offlinePassSavedBadge: 'ÇEVRİMDIŞI HAZIR',
  offlinePassHotelLabel: 'Otel Teslimat',
  offlinePassProtectionBadge: 'Hasar Güvencesi Dahil',
  offlinePassClearLabel: 'Kartı Temizle',
};

const EN_DICT: UiDictionary = {
  brandTagline: 'Palandöken Ski & Snowboard Rental',
  navHome: 'Home',
  navCatalog: 'Rent & Buy',
  navWizard: 'Rentals & Packages',
  navPriceList: 'Price List',
  navInstructors: 'Instructors',
  navCoupons: 'Coupons',
  navContact: 'Location & Contact',
  heroBadge: 'Palandöken · 3,176 m',
  heroTitle: 'Slope-Ready Rental Gear',
  heroSubtitle: 'Reserve your set in 30 seconds and pick it up at the shop in 2 minutes.',
  heroCta: 'Build Your Package',
  heroSecondaryCta: 'Browse Equipment',
  weatherTitle: 'Palandöken Slope Weather',
  weatherPisteOpen: 'Slopes Open',
  weatherPisteCaution: 'High Wind Caution',
  weatherTempLabel: 'Temperature',
  weatherWindLabel: 'Wind',
  weatherUpdatedLabel: 'Updated',
  weatherFallbackNotice: 'Live forecast temporarily unavailable; showing fallback reading.',
  categoriesTitle: 'Categories',
  categoryRental: 'Rental Sets',
  categorySale: 'For Sale',
  categoryAddon: 'Add-ons & Helmets',
  categoryAll: 'All',
  featuredTitle: 'Featured Equipment',
  perDay: '/ day',
  priceOnRequest: 'Pricing shared via WhatsApp',
  inStock: 'In Stock',
  outOfStock: 'Out of Stock',
  viewDetails: 'View Details',
  selectInWizard: 'Add to Package',
  trustNoPrepayment: 'No prepayment required',
  trustSizeGuarantee: 'Free size exchange',
  trustNearSlope: '7 min to slopes',
  mapTitle: 'Location & Directions',
  mapSubtitle: 'On Palandöken Ski Resort Road',
  mapDirections: 'Get Directions',
  mapPending: 'Map link will be added soon.',
  whatsappButton: 'Complete Reservation on WhatsApp',
  whatsappPending: 'WhatsApp line will be active soon. Your request has been saved.',
  whatsappSoon: 'WhatsApp contact number has not been added',
  demoDisclaimer: 'This storefront uses demo data; displayed prices are for demonstration only.',
  kvkkTitle: 'Privacy Notice & Consent',
  kvkkConsentLabel: 'I have read the KVKK privacy notice and consent to processing my name and phone for my rental request.',
  marketingConsentLabel: 'I would like to receive campaign and discount updates (optional).',
  noTcNote: 'We never ask for or store national ID numbers.',
  wizardTitle: 'Rental Package Wizard',
  wizardSubtitle: 'Prepare your gear in 3 quick steps.',
  wizardStep1: 'Choose Gear',
  wizardStep2: 'Duration, Add-ons & Fit',
  wizardStep3: 'Contact & Confirm',
  wizardNext: 'Continue',
  wizardBack: 'Back',
  wizardSubmit: 'Submit Request',
  wizardSubmitting: 'Submitting...',
  wizardDaysLabel: 'Rental Days',
  wizardAddonsLabel: 'Extra Equipment',
  wizardMeasurementsLabel: 'Optional Fit Measurements',
  wizardHeightLabel: 'Height (cm)',
  wizardWeightLabel: 'Weight (kg)',
  wizardShoeLabel: 'Shoe Size (EU)',
  wizardCouponLabel: 'Coupon Code (Optional)',
  wizardCouponPlaceholder: 'SNOW-XXXXX',
  wizardNameLabel: 'Full Name',
  wizardPhoneLabel: 'Phone Number',
  wizardStudentLabel: 'I am a student (20% student discount)',
  wizardSummaryTitle: 'Summary',
  wizardEstimatedTotal: 'Estimated Total',
  couponPageTitle: 'Claim a Discount Coupon',
  couponPageSubtitle: 'Generate an instant coupon code valid in-shop or inside the package wizard.',
  couponSubmit: 'Generate Coupon',
  couponCodeLabel: 'Your Coupon Code',
  couponDiscountLabel: 'Discount',
  couponValidUntilLabel: 'Valid Until',
  leadConfirmTitle: 'Request Received',
  leadConfirmSubtitle: 'Confirm directly via WhatsApp with one tap so we can prepare your gear.',
  leadReferenceLabel: 'Reference ID',
  leadDaysLabel: 'Days',
  leadItemsLabel: 'Selected Gear',
  leadTotalLabel: 'Estimated Total',
  leadStatusLabels: {
    pending: 'Pending',
    contacted: 'Contacted',
    active: 'Active',
    returned: 'Returned',
    cancelled: 'Cancelled',
  },
  notFoundTitle: 'Page Not Found',
  notFoundMessage: 'The requested page or shop could not be found.',
  notFoundCta: 'Return Home',
  errGeneric: 'Something went wrong. Please try again.',
  errRateLimited: 'Too many requests. Please wait a few minutes and try again.',
  errTurnstile: 'Security verification failed. Please try again.',
  errValidation: 'Please check the submitted fields.',
  errKvkkRequired: 'Privacy consent is required to continue.',
  errFeatureDisabled: 'This feature is currently disabled for this shop.',
  errUnauthorized: 'Unauthorized. Please sign in.',
  adminTitle: 'Owner Panel',
  adminLoginTitle: 'Shop Admin Sign In',
  adminEmailLabel: 'Email',
  adminPasswordLabel: 'Password',
  adminLoginButton: 'Sign In',
  adminLogoutButton: 'Sign Out',
  adminTabLeads: 'Leads',
  adminTabProducts: 'Products',
  adminTabCampaigns: 'Campaigns',
  adminTabCoupons: 'Coupons',
  adminTabPush: 'Push',
  navPrivacy: 'Privacy & GDPR',
  privacyTitle: 'Privacy & Data Protection Notice',
  privacyBody: 'Only your name and phone number are used to process your ski rental or coupon request. National ID numbers are never requested or stored.',
  faqTitle: 'Frequently Asked Questions & Hygiene Standard',
  faqSubtitle: 'Everything you need to know for zero-queue fitting and sanitized alpine gear in Palandöken.',
  faqItems: [
    { q: 'Is online prepayment or an ID deposit required?', a: 'No. We never charge upfront online and never hold your passport or ID card. You pay at the shop upon pickup.' },
    { q: 'How are ski boots and helmets sanitized?', a: 'Every boot liner and helmet goes through medical-grade ozone warm-air drying and sanitization after each rental.' },
    { q: 'Can I swap sizes on the mountain if needed?', a: 'Yes. Free instant size swaps are included with every rental package.' },
    { q: 'How close are you to the Gondola lift?', a: 'Our fitting studio is 350 meters (about a 7-minute walk) from the Palandöken Gondola station.' },
    { q: 'Do I have to wait in line if I reserve ahead?', a: 'No. We pre-tune your skis and boots to your exact height, weight, and EU shoe size for 2-minute pickup.' },
  ],
  hygieneBadge: 'OZONE HYGIENE STANDARD',
  hygieneDetail: '45°C ozone boot drying, antimicrobial sanitization, and ceramic edge tuning after every session.',
  contactCallLabel: 'Call Shop',
  contactHoursLabel: 'Opening Hours',
  contactGondolaBadge: 'Gondola Lift · 350m / 7 min',
  saleBadge: 'For Sale',
  rentalBadge: 'Rental',
  whatsappAsk: 'Ask on WhatsApp',
  heroStatsPeak: 'Peak Elevation',
  heroStatsGondola: 'To Gondola',
  heroStatsStock: 'Ready in Stock',
  closingHeadline: 'Ready for First Chair?',
  closingSub: 'Reserve your set in 30 seconds and pick it up at the shop in 2 minutes.',
  weatherVisibilityLabel: 'Visibility',
  weatherForecast5dTitle: '5-Day Summit Forecast',
  weatherEjderCamCta: 'Ejder 3200 Live Cams',
  weatherManualOverrideBadge: 'Field Verified',
  weatherSnowDepthLabel: 'Snow Depth',
  techStiffnessLabel: 'Stiffness',
  techSpeedLabel: 'Speed',
  techPowderLabel: 'Powder',
  pisteMatcherBadge: 'PISTE-TO-GEAR MATCHER',
  pisteMatcherTitle: 'Which Run Are You Riding?',
  pisteMatcherSubtitle: 'Pick your Palandöken slope to match the ideal flex range and ski class in one click.',
  pisteMatcherFlexLabel: 'Target Flex',
  pisteMatcherRecommendedLabel: 'Matched Class',
  pisteMatcherCta: 'Select Matched Package',
  wizardRidersLabel: 'Number of Riders',
  wizardRidersUnit: 'riders',
  wizardSavingsBadgePrefix: 'You Save',
  wizardGroupDiscountNote: '3+ riders: 10% off · 5+ riders: 15% off',
  wizardMultiDayDiscountNote: '3+ days: 10% off · 5+ days: 15% off',
  wizardTieredBadge: 'Automatic Group / Multi-Day Savings',
  wizardProtectionLabel: 'Damage Protection & Unlimited Size Swap',
  wizardProtectionSub: 'Covers base/binding wear plus unlimited same-day size swaps at the shop.',
  wizardProtectionPerRider: '/ rider',
  wizardHotelToggleLabel: 'Hotel Concierge Delivery & Pickup',
  wizardHotelToggleSub: 'Morning drop-off or evening pickup at your Palandöken hotel.',
  wizardHotelSelectLabel: 'Select Palandöken Hotel',
  wizardHotelCustomLabel: 'Other Hotel Name',
  wizardHotelCustomPlaceholder: 'Enter hotel name',
  wizardHotelRoomLabel: 'Room No / Time Note (Optional)',
  wizardHotelRoomPlaceholder: 'e.g. Room 304 · 08:15 lobby',
  wizardHotelWindowLabel: 'Delivery Window',
  wizardHotelWindowMorning: 'Morning Drop-Off (08:00–09:30)',
  wizardHotelWindowEvening: 'Evening Pickup (17:00–19:00)',
  wizardHotelFreeBadge: 'Complimentary',
  wizardInstantWhatsapp: 'Send Instantly via WhatsApp',
  wizardDraftRestoredNote: 'Your previous selections were restored from this device.',
  peakModeDefaultBadge: 'Peak Season · Limited Stock',
  reviewsBadge: 'VERIFIED GUEST RATING',
  reviewsTitle: 'Trusted by Palandöken Skiers',
  reviewsCountSuffix: 'Google Reviews',
  reviewsGoogleCta: 'Read Google Reviews',
  reviewsItems: [
    {
      name: 'Emre K.',
      origin: 'Istanbul',
      quote: '7-minute walk to the Gondola. Our pre-booked boots were ozone-warmed and waiting when we arrived.',
      rating: 5,
    },
    {
      name: 'Elena V.',
      origin: 'Moscow',
      quote: 'Having Burton Wide decks and fresh hot wax made a huge difference down the Ejder 3200 summit.',
      rating: 5,
    },
    {
      name: 'Tariq A.',
      origin: 'Riyadh',
      quote: 'Hotel delivery and Arabic-friendly team made our family trip effortless. Spotless, modern gear.',
      rating: 5,
    },
    {
      name: 'Daniel M.',
      origin: 'London',
      quote: 'Razor-sharp edges, zero queue, and out on the lift within 2 minutes of stepping inside.',
      rating: 5,
    },
  ],
  offlinePassTitle: 'Offline Mountain QR Pass',
  offlinePassSubtitle: 'Access your saved reservation QR pass anytime, even with zero signal under the gondola.',
  offlinePassEmptyTitle: 'No Saved Mountain Pass Yet',
  offlinePassEmptyBody: 'Once you submit a reservation in the package wizard, your offline QR pass is saved automatically on this device.',
  offlinePassEmptyCta: 'Build Your Package',
  offlinePassSavedBadge: 'OFFLINE READY',
  offlinePassHotelLabel: 'Hotel Delivery',
  offlinePassProtectionBadge: 'Damage Protection Included',
  offlinePassClearLabel: 'Clear Pass',
};

const AR_DICT: UiDictionary = {
  brandTagline: 'تأجير معدات التزلج والسنوبورد في بالاندوكن',
  navHome: 'الرئيسية',
  navCatalog: 'تأجير وشراء',
  navWizard: 'الباقات والتأجير',
  navPriceList: 'قائمة الأسعار',
  navInstructors: 'المدربون',
  navCoupons: 'قسيمة الخصم',
  navContact: 'الموقع والتواصل',
  heroBadge: 'بالاندوكن · 3,176 م',
  heroTitle: 'معدات تزلج جاهزة للمنحدرات',
  heroSubtitle: 'احجز طقمك خلال 30 ثانية واستلمه من المتجر خلال دقيقتين.',
  heroCta: 'صمم باقتك الآن',
  heroSecondaryCta: 'تصفح المعدات',
  weatherTitle: 'طقس منحدرات بالاندوكن',
  weatherPisteOpen: 'المنحدرات مفتوحة',
  weatherPisteCaution: 'تنبيه رياح قوية',
  weatherTempLabel: 'الحرارة',
  weatherWindLabel: 'الرياح',
  weatherUpdatedLabel: 'آخر تحديث',
  weatherFallbackNotice: 'التوقعات الحية غير متوفرة مؤقتاً؛ يتم عرض قيمة احتياطية.',
  categoriesTitle: 'الفئات',
  categoryRental: 'أطقم للإيجار',
  categorySale: 'للبيع',
  categoryAddon: 'إضافات وخوذات',
  categoryAll: 'الكل',
  featuredTitle: 'معدات مميزة',
  perDay: '/ يوم',
  priceOnRequest: 'يتم مشاركة السعر عبر واتساب',
  inStock: 'متوفر',
  outOfStock: 'غير متوفر',
  viewDetails: 'عرض التفاصيل',
  selectInWizard: 'أضف للباقة',
  trustNoPrepayment: 'بدون دفع مسبق',
  trustSizeGuarantee: 'ضمان تبديل المقاس مجاناً',
  trustNearSlope: '7 دقائق إلى المنحدر',
  mapTitle: 'الموقع والوصول',
  mapSubtitle: 'على طريق مركز بالاندوكن للتزلج',
  mapDirections: 'الاتجاهات على الخريطة',
  mapPending: 'سيتم إضافة رابط الخريطة قريباً.',
  whatsappButton: 'إتمام الحجز عبر واتساب',
  whatsappPending: 'سيتم تفعيل رقم واتساب قريباً. تم حفظ طلبك بنجاح.',
  whatsappSoon: 'لم يُضَف رقم واتساب بعد',
  demoDisclaimer: 'هذه الواجهة تعمل ببيانات تجريبية؛ الأسعار المعروضة للتوضيح فقط.',
  kvkkTitle: 'إشعار الخصوصية والموافقة',
  kvkkConsentLabel: 'قرأت إشعار الخصوصية وأوافق على استخدام الاسم ورقم الهاتف لمعالجة طلب التأجير.',
  marketingConsentLabel: 'أرغب في استلام عروض الحملات والخصومات (اختياري).',
  noTcNote: 'لا نطلب ولا نخزن رقم الهوية الوطنية مطلقاً.',
  wizardTitle: 'معالج باقة التأجير',
  wizardSubtitle: 'جهز معداتك في 3 خطوات بسيطة.',
  wizardStep1: 'اختيار المعدات',
  wizardStep2: 'المدة والإضافات والمقاس',
  wizardStep3: 'التواصل والتأكيد',
  wizardNext: 'متابعة',
  wizardBack: 'رجوع',
  wizardSubmit: 'إرسال الطلب',
  wizardSubmitting: 'جارٍ الإرسال...',
  wizardDaysLabel: 'عدد أيام التأجير',
  wizardAddonsLabel: 'معدات إضافية',
  wizardMeasurementsLabel: 'مقاسات التجهيز السريع (اختياري)',
  wizardHeightLabel: 'الطول (سم)',
  wizardWeightLabel: 'الوزن (كجم)',
  wizardShoeLabel: 'مقاس الحذاء',
  wizardCouponLabel: 'رمز الكوبون (إن وجد)',
  wizardCouponPlaceholder: 'SNOW-XXXXX',
  wizardNameLabel: 'الاسم الكامل',
  wizardPhoneLabel: 'رقم الهاتف',
  wizardStudentLabel: 'أنا طالب (خصم طلاب 20%)',
  wizardSummaryTitle: 'الملخص',
  wizardEstimatedTotal: 'الإجمالي التقديري',
  couponPageTitle: 'احصل على كوبون خصم',
  couponPageSubtitle: 'أنشئ رمز خصم فوري للاستخدام في المتجر أو داخل معالج الباقة.',
  couponSubmit: 'إنشاء الكوبون',
  couponCodeLabel: 'رمز الكوبون الخاص بك',
  couponDiscountLabel: 'نسبة الخصم',
  couponValidUntilLabel: 'صالح حتى',
  leadConfirmTitle: 'تم استلام طلبك',
  leadConfirmSubtitle: 'أكد الحجز بضغطة واحدة عبر واتساب لنجهز معداتك.',
  leadReferenceLabel: 'رمز الطلب',
  leadDaysLabel: 'الأيام',
  leadItemsLabel: 'المعدات المختارة',
  leadTotalLabel: 'الإجمالي التقديري',
  leadStatusLabels: {
    pending: 'قيد الانتظار',
    contacted: 'تم التواصل',
    active: 'قيد التأجير',
    returned: 'تم الإرجاع',
    cancelled: 'ملغي',
  },
  notFoundTitle: 'الصفحة غير موجودة',
  notFoundMessage: 'تعذر العثور على الصفحة أو المتجر المطلوب.',
  notFoundCta: 'العودة للرئيسية',
  errGeneric: 'حدث خطأ أثناء التنفيذ. يرجى المحاولة مرة أخرى.',
  errRateLimited: 'تم إرسال طلبات كثيرة. يرجى الانتظار بضع دقائق والمحاولة مجدداً.',
  errTurnstile: 'فشل التحقق الأمني. يرجى المحاولة مرة أخرى.',
  errValidation: 'يرجى التحقق من البيانات المدخلة.',
  errKvkkRequired: 'الموافقة على إشعار الخصوصية مطلوبة للمتابعة.',
  errFeatureDisabled: 'هذه الميزة غير مفعلة حالياً لهذا المتجر.',
  errUnauthorized: 'غير مصرح. يرجى تسجيل الدخول.',
  adminTitle: 'لوحة الإدارة',
  adminLoginTitle: 'تسجيل دخول الإدارة',
  adminEmailLabel: 'البريد الإلكتروني',
  adminPasswordLabel: 'كلمة المرور',
  adminLoginButton: 'دخول',
  adminLogoutButton: 'تسجيل خروج',
  adminTabLeads: 'الطلبات',
  adminTabProducts: 'المنتجات',
  adminTabCampaigns: 'الحملات',
  adminTabCoupons: 'الكوبونات',
  adminTabPush: 'الإشعارات',
  navPrivacy: 'الخصوصية وحماية البيانات',
  privacyTitle: 'إشعار الخصوصية وحماية البيانات',
  privacyBody: 'نستخدم الاسم ورقم الهاتف فقط لمعالجة طلبك. لا نطلب ولا نحتفظ بأرقام الهوية أو جواز السفر إطلاقاً.',
  faqTitle: 'الأسئلة الشائعة ومعايير التعقيم',
  faqSubtitle: 'كل ما تحتاج معرفته لاستلام سريع ومعدات معقمة بالكامل في بالاندوكن.',
  faqItems: [
    { q: 'هل يلزم الدفع المسبق أو ترك الهوية كضمان؟', a: 'لا، لا يوجد دفع مسبق عبر الإنترنت ولا نحتجز الهوية أو جواز السفر. يتم الدفع عند الاستلام في المتجر.' },
    { q: 'كيف يتم تعقيم الأحذية والخوذات؟', a: 'يتم تجفيف وتعقيم جميع الأحذية والخوذات بتقنية الأوزون الحراري بعد كل استخدام.' },
    { q: 'هل يمكنني تغيير المقاس مجاناً إذا لم يناسبني؟', a: 'نعم، نضمن لك تبديل المقاس مجاناً وفوراً في المتجر.' },
    { q: 'كم يبعد المتجر عن التلفريك؟', a: 'يبعد المتجر 350 متراً فقط (حوالي 7 دقائق سيراً) عن محطة تلفريك بالاندوكن.' },
    { q: 'هل سأنتظر في الطابور عند الحجز المسبق؟', a: 'لا، نجهز معداتك مسبقاً حسب طولك ووزنك لتستلمها خلال دقيقتين فقط.' },
  ],
  hygieneBadge: 'معيار التعقيم بالأوزون',
  hygieneDetail: 'تجفيف وتعقيم بالأوزون بدرجة 45 مئوية وصقل حواف الزلاجات بعد كل استخدام.',
  contactCallLabel: 'اتصل بنا',
  contactHoursLabel: 'ساعات العمل',
  contactGondolaBadge: 'محطة التلفريك · 350م / 7 دقائق',
  saleBadge: 'للبيع',
  rentalBadge: 'للإيجار',
  whatsappAsk: 'اسأل عبر واتساب',
  heroStatsPeak: 'ارتفاع القمة',
  heroStatsGondola: 'إلى التلفريك',
  heroStatsStock: 'معدات جاهزة',
  closingHeadline: 'هل أنت مستعد لأول جولة؟',
  closingSub: 'احجز طقمك خلال 30 ثانية واستلمه من المتجر خلال دقيقتين.',
  weatherVisibilityLabel: 'مدى الرؤية',
  weatherForecast5dTitle: 'توقعات القمة لـ 5 أيام',
  weatherEjderCamCta: 'كاميرات إيجدر 3200 المباشرة',
  weatherManualOverrideBadge: 'قياس ميداني',
  weatherSnowDepthLabel: 'عمق الثلج',
  techStiffnessLabel: 'الصلابة',
  techSpeedLabel: 'السرعة',
  techPowderLabel: 'الثلج الطازج',
  pisteMatcherBadge: 'مطابق المسار والمعدات',
  pisteMatcherTitle: 'أي مسار ستتزلج عليه؟',
  pisteMatcherSubtitle: 'اختر مسار بالاندوكن لنطابق لك درجة المرونة والفئة المثالية بضغطة واحدة.',
  pisteMatcherFlexLabel: 'المرونة المقترحة',
  pisteMatcherRecommendedLabel: 'الفئة المناسبة',
  pisteMatcherCta: 'اختر الباقة المناسبة',
  wizardRidersLabel: 'عدد المتزلجين',
  wizardRidersUnit: 'أشخاص',
  wizardSavingsBadgePrefix: 'توفيرك',
  wizardGroupDiscountNote: '3+ أشخاص خصم 10% · 5+ أشخاص خصم 15%',
  wizardMultiDayDiscountNote: '3+ أيام خصم 10% · 5+ أيام خصم 15%',
  wizardTieredBadge: 'خصم المجموعات والأيام المتعددة التلقائي',
  wizardProtectionLabel: 'حماية من الأضرار وتبديل مقاس غير محدود',
  wizardProtectionSub: 'يغطي الخدوش والروابط مع تبديل فوري غير محدود للمقاس في نفس اليوم.',
  wizardProtectionPerRider: '/ شخص',
  wizardHotelToggleLabel: 'خدمة التوصيل والاستلام من الفندق',
  wizardHotelToggleSub: 'توصيل صباحي أو استلام مسائي من فندقك في بالاندوكن.',
  wizardHotelSelectLabel: 'اختر فندق بالاندوكن',
  wizardHotelCustomLabel: 'اسم فندق آخر',
  wizardHotelCustomPlaceholder: 'اكتب اسم الفندق',
  wizardHotelRoomLabel: 'رقم الغرفة أو ملاحظة الوقت (اختياري)',
  wizardHotelRoomPlaceholder: 'مثال: غرفة 304 · 08:15 اللوبي',
  wizardHotelWindowLabel: 'فترة التوصيل',
  wizardHotelWindowMorning: 'توصيل صباحي (08:00–09:30)',
  wizardHotelWindowEvening: 'استلام مسائي (17:00–19:00)',
  wizardHotelFreeBadge: 'خدمة مجانية',
  wizardInstantWhatsapp: 'أرسل فوراً عبر واتساب',
  wizardDraftRestoredNote: 'تمت استعادة اختياراتك السابقة من هذا الجهاز.',
  peakModeDefaultBadge: 'موسم الذروة · مخزون محدود',
  reviewsBadge: 'تقييم موثق من الضيوف',
  reviewsTitle: 'آراء متزلجي بالاندوكن',
  reviewsCountSuffix: 'تقييم على Google',
  reviewsGoogleCta: 'عرض تقييمات Google',
  reviewsItems: [
    {
      name: 'Emre K.',
      origin: 'إسطنبول',
      quote: '7 دقائق سيراً إلى التلفريك. كانت الأحذية معقمة بالأوزون وجاهزة فور وصولنا دون أي انتظار.',
      rating: 5,
    },
    {
      name: 'Elena V.',
      origin: 'موسكو',
      quote: 'توفر ألواح Burton Wide والتشميع الحراري أحدث فرقاً كبيراً على قمة إيجدر 3200.',
      rating: 5,
    },
    {
      name: 'Tariq A.',
      origin: 'الرياض',
      quote: 'التوصيل للفندق والدعم بالعربية جعلا رحلة عائلتنا مريحة للغاية. معدات نظيفة وحديثة.',
      rating: 5,
    },
    {
      name: 'Daniel M.',
      origin: 'لندن',
      quote: 'حواف حادة للغاية واستلام خلال دقيقتين فقط للانطلاق مباشرة نحو المصعد.',
      rating: 5,
    },
  ],
  offlinePassTitle: 'بطاقة QR الجبلية دون إنترنت',
  offlinePassSubtitle: 'اعرض رمز QR المحفوظ لحجزك في أي وقت حتى عند انقطاع الشبكة تحت التلفريك.',
  offlinePassEmptyTitle: 'لا توجد بطاقة محفوظة بعد',
  offlinePassEmptyBody: 'عند إنشاء حجز من معالج الباقات سيتم حفظ بطاقة QR تلقائياً على جهازك للعمل دون اتصال.',
  offlinePassEmptyCta: 'صمم باقتك الآن',
  offlinePassSavedBadge: 'جاهز دون اتصال',
  offlinePassHotelLabel: 'التوصيل للفندق',
  offlinePassProtectionBadge: 'شامل حماية الأضرار',
  offlinePassClearLabel: 'مسح البطاقة',
};

const RU_DICT: UiDictionary = {
  brandTagline: 'Прокат лыж и сноубордов в Паландокене',
  navHome: 'Главная',
  navCatalog: 'Прокат и магазин',
  navWizard: 'Аренда и пакеты',
  navPriceList: 'Прайс-лист',
  navInstructors: 'Инструкторы',
  navCoupons: 'Скидки и купоны',
  navContact: 'Адрес и контакты',
  heroBadge: 'Паландокен · 3 176 м',
  heroTitle: 'Снаряжение, готовое к склонам',
  heroSubtitle: 'Забронируйте комплект за 30 секунд и получите его в прокате за 2 минуты.',
  heroCta: 'Собрать пакет',
  heroSecondaryCta: 'Смотреть каталог',
  weatherTitle: 'Погода на трассах Паландокена',
  weatherPisteOpen: 'Трассы открыты',
  weatherPisteCaution: 'Ветреная погода',
  weatherTempLabel: 'Температура',
  weatherWindLabel: 'Ветер',
  weatherUpdatedLabel: 'Обновлено',
  weatherFallbackNotice: 'Временные ориентировочные данные погоды.',
  categoriesTitle: 'Категории',
  categoryRental: 'Аренда комплектов',
  categorySale: 'В продаже (Pro Shop)',
  categoryAddon: 'Аксессуары и шлемы',
  categoryAll: 'Все',
  featuredTitle: 'Популярное снаряжение',
  perDay: '/ день',
  priceOnRequest: 'Цена уточняется в WhatsApp',
  inStock: 'В наличии',
  outOfStock: 'Нет в наличии',
  viewDetails: 'Подробнее',
  selectInWizard: 'В пакет',
  trustNoPrepayment: 'Без предоплаты',
  trustSizeGuarantee: 'Гарантия замены размера',
  trustNearSlope: '7 мин до подъёмника',
  mapTitle: 'Локация и контакты',
  mapSubtitle: 'На дороге к горнолыжному центру Паландокен',
  mapDirections: 'Маршрут в Google Картах',
  mapPending: 'Ссылка на карту скоро появится.',
  whatsappButton: 'Подтвердить в WhatsApp',
  whatsappPending: 'Линия WhatsApp скоро заработает. Заявка сохранена.',
  whatsappSoon: 'Номер WhatsApp пока не указан',
  demoDisclaimer: 'Демонстрационные цены и наличие; итоговый расчёт подтверждается в магазине.',
  kvkkTitle: 'Согласие на обработку данных',
  kvkkConsentLabel: 'Я согласен(на) на использование имени и телефона для обработки заявки.',
  marketingConsentLabel: 'Хочу получать акции и спецпредложения (необязательно).',
  noTcNote: 'Для вашей безопасности паспортные данные и ИНН не запрашиваются.',
  wizardTitle: 'Конструктор аренды',
  wizardSubtitle: 'Подберите идеальный комплект за 3 шага.',
  wizardStep1: 'Выбор снаряжения',
  wizardStep2: 'Срок, опции и параметры',
  wizardStep3: 'Контакты и подтверждение',
  wizardNext: 'Далее',
  wizardBack: 'Назад',
  wizardSubmit: 'Оформить заявку',
  wizardSubmitting: 'Отправка...',
  wizardDaysLabel: 'Срок аренды (дней)',
  wizardAddonsLabel: 'Дополнительное снаряжение',
  wizardMeasurementsLabel: 'Параметры для подбора (по желанию)',
  wizardHeightLabel: 'Рост (см)',
  wizardWeightLabel: 'Вес (кг)',
  wizardShoeLabel: 'Размер обуви (EU)',
  wizardCouponLabel: 'Промокод (если есть)',
  wizardCouponPlaceholder: 'SNOW-XXXXX',
  wizardNameLabel: 'Имя и фамилия',
  wizardPhoneLabel: 'Телефон',
  wizardStudentLabel: 'Я студент (скидка 20%)',
  wizardSummaryTitle: 'Итого',
  wizardEstimatedTotal: 'Ориентировочная сумма',
  couponPageTitle: 'Получить купон на скидку',
  couponPageSubtitle: 'Создайте персональный код для проката или магазина за пару секунд.',
  couponSubmit: 'Создать купон',
  couponCodeLabel: 'Ваш купон',
  couponDiscountLabel: 'Скидка',
  couponValidUntilLabel: 'Действителен до',
  leadConfirmTitle: 'Заявка принята',
  leadConfirmSubtitle: 'Подтвердите бронь в один клик через WhatsApp для быстрой подготовки комплекта.',
  leadReferenceLabel: 'Код заявки',
  leadDaysLabel: 'Дней',
  leadItemsLabel: 'Выбранное снаряжение',
  leadTotalLabel: 'Ориентировочная сумма',
  leadStatusLabels: {
    pending: 'Ожидает',
    contacted: 'Связались',
    active: 'В прокате',
    returned: 'Возвращено',
    cancelled: 'Отменено',
  },
  notFoundTitle: 'Страница не найдена',
  notFoundMessage: 'Запрошенная страница или магазин не найдены.',
  notFoundCta: 'На главную',
  errGeneric: 'Произошла ошибка. Попробуйте ещё раз.',
  errRateLimited: 'Слишком много запросов. Подождите несколько минут.',
  errTurnstile: 'Ошибка проверки безопасности. Попробуйте снова.',
  errValidation: 'Проверьте введённые данные.',
  errKvkkRequired: 'Для продолжения необходимо согласие на обработку данных.',
  errFeatureDisabled: 'Эта функция отключена для данного магазина.',
  errUnauthorized: 'Нет доступа. Войдите в систему.',
  adminTitle: 'Панель владельца',
  adminLoginTitle: 'Вход в панель',
  adminEmailLabel: 'Email',
  adminPasswordLabel: 'Пароль',
  adminLoginButton: 'Войти',
  adminLogoutButton: 'Выйти',
  adminTabLeads: 'Заявки',
  adminTabProducts: 'Товары',
  adminTabCampaigns: 'Акции',
  adminTabCoupons: 'Купоны',
  adminTabPush: 'Уведомления',
  navPrivacy: 'Конфиденциальность',
  privacyTitle: 'Политика конфиденциальности и защита данных',
  privacyBody: 'Для обработки заявки используются только ваше имя и номер телефона. Паспортные данные и ИНН никогда не запрашиваются и не хранятся.',
  faqTitle: 'Частые вопросы и стандарт гигиены',
  faqSubtitle: 'Всё, что нужно знать для быстрой выдачи и идеальной подготовки снаряжения в Паландокене.',
  faqItems: [
    { q: 'Нужна ли предоплата или паспорт в залог?', a: 'Нет. Онлайн-предоплата не требуется, и мы не берём паспорт в залог. Оплата производится на месте при получении.' },
    { q: 'Как проходит дезинфекция ботинок и шлемов?', a: 'После каждого проката вся обувь проходит озоновую сушку при 45°C и антибактериальную обработку.' },
    { q: 'Можно ли бесплатно поменять размер на склоне?', a: 'Да, бесплатная и мгновенная замена размера включена в любой тариф проката.' },
    { q: 'Насколько далеко вы от подъёмника (гондолы)?', a: 'Наша студия находится всего в 350 метрах (около 7 минут пешком) от главной гондольной станции Паландокена.' },
    { q: 'Придётся ли стоять в очереди при онлайн-бронировании?', a: 'Нет. Мы заранее настраиваем крепления и длину под ваш рост и вес — выдача занимает около 2 минут.' },
  ],
  hygieneBadge: 'СТАНДАРТ ОЗОНОВОЙ ГИГИЕНЫ',
  hygieneDetail: 'Озоновая сушка при 45°C, антибактериальная обработка и заточка кантов после каждого клиента.',
  contactCallLabel: 'Позвонить',
  contactHoursLabel: 'Часы работы',
  contactGondolaBadge: 'До гондолы · 350м / 7 мин',
  saleBadge: 'Продажа',
  rentalBadge: 'Прокат',
  whatsappAsk: 'Спросить в WhatsApp',
  heroStatsPeak: 'Высота пика',
  heroStatsGondola: 'До подъёмника',
  heroStatsStock: 'В наличии',
  closingHeadline: 'Готовы к первому подъёму?',
  closingSub: 'Забронируйте комплект за 30 секунд и получите его в прокате за 2 минуты.',
  weatherVisibilityLabel: 'Видимость',
  weatherForecast5dTitle: 'Прогноз на 5 дней (пик)',
  weatherEjderCamCta: 'Камеры Эдждер 3200 онлайн',
  weatherManualOverrideBadge: 'Замер на трассе',
  weatherSnowDepthLabel: 'Снежный покров',
  techStiffnessLabel: 'Жёсткость',
  techSpeedLabel: 'Скорость',
  techPowderLabel: 'Пухляк',
  pisteMatcherBadge: 'ПОДБОР ПОД ТРАССУ',
  pisteMatcherTitle: 'Где вы планируете кататься?',
  pisteMatcherSubtitle: 'Выберите трассу Паландокена, чтобы подобрать оптимальную жёсткость и класс снаряжения.',
  pisteMatcherFlexLabel: 'Рекомендуемый Flex',
  pisteMatcherRecommendedLabel: 'Класс комплекта',
  pisteMatcherCta: 'Выбрать этот комплект',
  wizardRidersLabel: 'Количество человек',
  wizardRidersUnit: 'чел.',
  wizardSavingsBadgePrefix: 'Ваша экономия',
  wizardGroupDiscountNote: '3+ чел.: скидка 10% · 5+ чел.: скидка 15%',
  wizardMultiDayDiscountNote: '3+ дней: скидка 10% · 5+ дней: скидка 15%',
  wizardTieredBadge: 'Авто-скидка за группу и длительность',
  wizardProtectionLabel: 'Защита от повреждений и безлимитная замена',
  wizardProtectionSub: 'Покрытие скользяка и креплений + неограниченная смена размера в течение дня.',
  wizardProtectionPerRider: '/ чел.',
  wizardHotelToggleLabel: 'Доставка и забор из отеля',
  wizardHotelToggleSub: 'Утренняя доставка или вечерний забор в вашем отеле в Паландокене.',
  wizardHotelSelectLabel: 'Выберите отель в Паландокене',
  wizardHotelCustomLabel: 'Другой отель',
  wizardHotelCustomPlaceholder: 'Введите название отеля',
  wizardHotelRoomLabel: 'Номер комнаты / время (по желанию)',
  wizardHotelRoomPlaceholder: 'Напр. номер 304 · 08:15 лобби',
  wizardHotelWindowLabel: 'Окно доставки',
  wizardHotelWindowMorning: 'Утром в отель (08:00–09:30)',
  wizardHotelWindowEvening: 'Вечерний забор (17:00–19:00)',
  wizardHotelFreeBadge: 'Бесплатно',
  wizardInstantWhatsapp: 'Отправить сразу в WhatsApp',
  wizardDraftRestoredNote: 'Ваши предыдущие настройки восстановлены с этого устройства.',
  peakModeDefaultBadge: 'Высокий сезон · Ограниченный остаток',
  reviewsBadge: 'ПРОВЕРЕННЫЕ ОТЗЫВЫ',
  reviewsTitle: 'Отзывы гостей Паландокена',
  reviewsCountSuffix: 'отзывов в Google',
  reviewsGoogleCta: 'Читать отзывы в Google',
  reviewsItems: [
    {
      name: 'Emre K.',
      origin: 'Стамбул',
      quote: '7 минут пешком до гондолы. По предзаказу ботинки после озоновой сушки уже ждали нас готовыми.',
      rating: 5,
    },
    {
      name: 'Elena V.',
      origin: 'Москва',
      quote: 'Наличие досок Burton Wide и свежий горячий парафин дали отличный накат на спуске с Эдждер 3200.',
      rating: 5,
    },
    {
      name: 'Tariq A.',
      origin: 'Эр-Рияд',
      quote: 'Доставка в отель и внимательный сервис сделали семейный отдых максимально комфортным. Снаряжение как новое.',
      rating: 5,
    },
    {
      name: 'Daniel M.',
      origin: 'Лондон',
      quote: 'Идеально заточенные канты, никакой очереди — уже через 2 минуты вышли к подъёмнику.',
      rating: 5,
    },
  ],
  offlinePassTitle: 'Офлайн QR-пропуск на гору',
  offlinePassSubtitle: 'Показывайте сохранённый QR-код брони даже при отсутствии мобильной связи под гондолой.',
  offlinePassEmptyTitle: 'Нет сохранённого пропуска',
  offlinePassEmptyBody: 'После оформления заявки в конструкторе ваш QR-пропуск автоматически сохранится на этом устройстве.',
  offlinePassEmptyCta: 'Собрать пакет',
  offlinePassSavedBadge: 'ДОСТУПЕН ОФЛАЙН',
  offlinePassHotelLabel: 'Доставка в отель',
  offlinePassProtectionBadge: 'Защита от повреждений включена',
  offlinePassClearLabel: 'Очистить пропуск',
};

export const UI_DICT: Record<Lang, UiDictionary> = {
  tr: TR_DICT,
  en: EN_DICT,
  ru: RU_DICT,
  ar: AR_DICT,
};

export function t(lang: Lang): UiDictionary {
  return UI_DICT[lang] ?? TR_DICT;
}
