import type { Lang, LocalizedText } from './types.ts';

export const SUPPORTED_LANGS = ['tr', 'en', 'ar'] as const;

export function parseLang(raw: string | undefined): Lang | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'tr' || normalized === 'en' || normalized === 'ar') {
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
  if (lang === 'en') return 'en-US';
  return 'tr-TR';
}

export function formatNumber(value: number, lang: Lang): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat(getNumberLocale(lang), {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCurrencyTRY(value: number, lang: Lang): string {
  const safeValue = Number.isFinite(value) ? value : 0;
  const formatted = new Intl.NumberFormat(getNumberLocale(lang), {
    minimumFractionDigits: safeValue % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safeValue);
  return lang === 'en' ? `${formatted} TRY` : `${formatted} TL`;
}

export function formatDateTime(iso: string | Date, lang: Lang): string {
  const date = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const locale = lang === 'ar' ? 'ar-u-nu-latn' : lang === 'en' ? 'en-GB' : 'tr-TR';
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
  const stripped = normalizedPath.replace(/^\/(?:tr|en|ar)(?=\/|$)/, '') || '/';
  const suffix = stripped === '/' ? '/' : stripped;

  const langs: Lang[] = arabicEnabled ? ['tr', 'en', 'ar'] : ['tr', 'en'];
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
  navCoupons: string;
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
}

const TR_DICT: UiDictionary = {
  brandTagline: 'Palandöken Kayak & Snowboard Kiralama',
  navHome: 'Ana Sayfa',
  navCatalog: 'Ekipmanlar',
  navWizard: 'Paket Oluştur',
  navCoupons: 'İndirim Kuponu',
  heroBadge: 'Palandöken · 3125m',
  heroTitle: 'Piste Çıkmaya Hazır Ekipman',
  heroSubtitle: 'Bakımlı kayak ve snowboard setlerini 60 saniyede seçin, dükkanda sıra beklemeden teslim alın.',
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
  whatsappSoon: 'WhatsApp hattı yakında aktif',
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
};

const EN_DICT: UiDictionary = {
  brandTagline: 'Palandöken Ski & Snowboard Rental',
  navHome: 'Home',
  navCatalog: 'Equipment',
  navWizard: 'Build Package',
  navCoupons: 'Coupons',
  heroBadge: 'Palandöken · 3125m',
  heroTitle: 'Slope-Ready Rental Gear',
  heroSubtitle: 'Configure your serviced ski or snowboard setup in 60 seconds and skip the queue at pickup.',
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
  whatsappSoon: 'WhatsApp line coming soon',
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
};

const AR_DICT: UiDictionary = {
  brandTagline: 'تأجير معدات التزلج والسنوبورد في بالاندوكن',
  navHome: 'الرئيسية',
  navCatalog: 'المعدات',
  navWizard: 'صمم باقتك',
  navCoupons: 'كوبونات الخصم',
  heroBadge: 'بالاندوكن · 3125م',
  heroTitle: 'معدات تزلج جاهزة للمنحدرات',
  heroSubtitle: 'اختر طقم التزلج أو السنوبورد خلال 60 ثانية واستلمه من المتجر دون انتظار.',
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
  whatsappSoon: 'خط واتساب قريباً',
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
};

export const UI_DICT: Record<Lang, UiDictionary> = {
  tr: TR_DICT,
  en: EN_DICT,
  ar: AR_DICT,
};

export function t(lang: Lang): UiDictionary {
  return UI_DICT[lang] ?? TR_DICT;
}
