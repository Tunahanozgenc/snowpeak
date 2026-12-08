export type Lang = 'tr' | 'en' | 'ru' | 'ar';
export type ShopRole = 'owner' | 'staff';

export interface ShopFeatures {
  arabic: boolean;
  wizard: boolean;
  coupons: boolean;
  weather: boolean;
  push: boolean;
  show_prices: boolean;
}

export type PisteStatusCode = 'open' | 'windy' | 'maintenance' | 'night';

export interface ShopThemeConfig {
  bg?: string;
  surface?: string;
  accent?: string;
  cta?: string;
  text?: string;
  muted?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  instagramHandle?: string;
  workingHours?: string;
  heroImageUrl?: string;
  atelierImageUrl?: string;
  announcementEnabled?: boolean;
  announcementText?: string;
  outOfStockSizes?: string[];
  pisteStatuses?: Record<string, PisteStatusCode>;
}

export interface ShopPublic {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  theme_config: ShopThemeConfig;
  features: ShopFeatures;
  whatsapp_number: string | null;
  google_maps_url: string | null;
}

export interface ShopPrivate extends ShopPublic {
  domain: string | null;
  google_review_url: string | null;
  created_at: string;
  updated_at: string;
}

export type LocalizedText = Partial<Record<Lang, string>> & Record<string, string | undefined>;

export type ProductCategory = 'rental' | 'sale' | 'addon';

export interface ProductRecord {
  id: string;
  shop_id: string;
  category: ProductCategory;
  title: LocalizedText;
  description: LocalizedText | null;
  price_daily: number;
  is_available: boolean;
  images: string[];
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductVariantRecord {
  id: string;
  product_id: string;
  shop_id: string;
  size_label: string;
  stock_count: number;
}

export interface CampaignRecord {
  id: string;
  shop_id: string;
  title: LocalizedText;
  discount_percent: number;
  is_members_only: boolean;
  is_active: boolean;
  valid_until: string | null;
}

export interface MemberRecord {
  id: string;
  shop_id: string;
  full_name: string;
  phone: string;
  is_student: boolean;
  marketing_consent: boolean;
  kvkk_consent_at: string;
  created_at: string;
}

export type CouponStatus = 'active' | 'used' | 'expired';

export interface CouponRecord {
  id: string;
  shop_id: string;
  member_id: string | null;
  code: string;
  discount_percent: number;
  status: CouponStatus;
  valid_until: string | null;
  created_at: string;
}

export type LeadStatus = 'pending' | 'contacted' | 'active' | 'returned' | 'cancelled';

export interface LeadSelectedItem {
  productId: string;
  variantId?: string | null;
  title: LocalizedText | string;
  size?: string | null;
  quantity: number;
  unitPriceDaily: number;
}

export interface LeadSelectedItemsPayload {
  items: LeadSelectedItem[];
  discountPercent?: number;
  appliedDiscountSource?: 'coupon' | 'campaign' | 'none';
  couponCode?: string | null;
}

export interface LeadMeasurements {
  heightCm?: number;
  weightKg?: number;
  shoeSize?: number;
}

export interface LeadRentalRecord {
  id: string;
  shop_id: string;
  member_id: string | null;
  customer_name: string;
  customer_phone: string;
  selected_items: LeadSelectedItem[] | LeadSelectedItemsPayload;
  days: number;
  estimated_total: number;
  measurements: LeadMeasurements | null;
  ref_source: string | null;
  status: LeadStatus;
  contacted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CouponRedemptionRecord {
  id: string;
  shop_id: string;
  coupon_id: string;
  used_at: string;
  lead_id: string | null;
}

export type RefSourceKind = 'hotel' | 'instagram' | 'other';

export interface RefSourceRecord {
  id: string;
  shop_id: string;
  ref_code: string;
  kind: RefSourceKind;
  label: string | null;
  created_at: string;
}

export interface RefVisitRecord {
  id: string;
  shop_id: string;
  ref_code: string;
  created_at: string;
}

export type PushDeviceType = 'ios' | 'android' | 'desktop';

export interface PushSubscriptionRecord {
  id: string;
  shop_id: string;
  member_id: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  device_type: PushDeviceType;
  created_at: string;
}

export interface WeatherForecastDay {
  date: string;
  minC: number;
  maxC: number;
  snowCm: number;
  weatherCode: number;
}

export interface WeatherData {
  tempC: number;
  summitTempC?: number;
  baseTempC?: number;
  snowDepthCm?: number;
  freshSnow24hCm?: number;
  windKmh: number;
  symbolCode: string;
  weatherCode?: number;
  pisteStatus: 'open' | 'caution';
  forecast3d?: WeatherForecastDay[];
  updatedAt: string;
  source: 'open-meteo' | 'yr.no' | 'fallback';
}
