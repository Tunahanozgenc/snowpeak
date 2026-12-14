export type Lang = 'tr' | 'en' | 'ru' | 'ar';
export type ShopRole = 'owner' | 'staff';

export type ShopPlanTier = 'starter' | 'standard' | 'pro';
export type LeadSource = 'web' | 'walk_in' | 'whatsapp' | 'instagram';
export type AllocationStatus = 'reserved' | 'checked_out' | 'returned';

export interface ShopFeatures {
  arabic: boolean;
  wizard: boolean;
  coupons: boolean;
  weather: boolean;
  push: boolean;
  show_prices: boolean;
  multiLanguage?: boolean;
  instructors?: boolean;
  liveShelfInventory?: boolean;
  qrScanner?: boolean;
  snowPhysics?: boolean;
  referrals?: boolean;
  hotelDelivery?: boolean;
  pisteBoard?: boolean;
}

export type PisteStatusCode = 'open' | 'windy' | 'maintenance' | 'night' | 'closed' | 'unknown';

export interface ShopReviewItem {
  id: string;
  author: string;
  origin?: string;
  rating: number;
  quote: string;
  date?: string;
}

export interface AnnouncementMessageItem extends Record<string, string | undefined> {
  tr: string;
  en?: string;
  ru?: string;
  ar?: string;
}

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
  announcementBadge?: string;
  announcementText?: string;
  announcementMessages?: AnnouncementMessageItem[];
  announcementLink?: string;
  outOfStockSizes?: string[];
  pisteStatuses?: Record<string, PisteStatusCode>;
  pisteStatusesUpdatedAt?: string;
  realReviews?: ShopReviewItem[];
  groupDiscountPercent?: number;
}

export interface HotelDeliveryInfo {
  enabled: boolean;
  hotelName: string;
  roomOrNote?: string;
  window?: 'morning' | 'evening';
  fee: number;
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
  google_review_url?: string | null;
  manual_snow_depth_cm?: number | null;
  peak_mode_enabled?: boolean;
  peak_multiplier_percent?: number;
  peak_mode_note?: string | null;
  hotel_delivery_enabled?: boolean;
  hotel_delivery_fee?: number;
  damage_protection_fee?: number;
  google_rating?: number;
  google_review_count?: number;
  deposit_enabled?: boolean;
  deposit_iban?: string | null;
  deposit_account_holder?: string | null;
  deposit_bank_name?: string | null;
  deposit_note?: string | null;
  plan_tier?: ShopPlanTier;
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
  total_stock?: number;
  available_stock?: number;
  sku_code?: string | null;
  shelf_location?: string | null;
}

export interface RentalAllocationRecord {
  id: string;
  shop_id: string;
  lead_id: string;
  product_id: string;
  variant_id: string;
  quantity: number;
  serial_no: string | null;
  status: AllocationStatus;
  checked_out_at: string | null;
  returned_at: string | null;
  created_at: string;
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
  appliedDiscountSource?: 'coupon' | 'campaign' | 'tiered' | 'none';
  couponCode?: string | null;
  riderCount?: number;
  tieredDiscountPercent?: number;
  tieredDiscountType?: 'group' | 'multiday' | 'combined' | 'none';
  damageProtectionFee?: number;
  hotelDeliveryFee?: number;
  peakAdjustmentAmount?: number;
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
  equipment_serial_no?: string | null;
  deposit_note?: string | null;
  hotel_delivery?: HotelDeliveryInfo | null;
  damage_protection?: boolean;
  rider_count?: number;
  reservation_code?: string | null;
  source?: LeadSource;
  expected_return_at?: string | null;
  paid_amount_try?: number;
  remaining_amount_try?: number;
  customer_notes?: string | null;
  kvkk_accepted_at?: string | null;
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
  tempC: number | null;
  summitTempC: number | null;
  baseTempC: number | null;
  snowDepthCm: number | null;
  manualSnowDepthCm?: number | null;
  freshSnow24hCm: number | null;
  windKmh: number | null;
  visibilityKm: number | null;
  symbolCode: string;
  weatherCode?: number;
  pisteStatus: 'open' | 'caution' | 'unknown';
  forecast3d?: WeatherForecastDay[];
  forecast5d?: WeatherForecastDay[];
  ejderLiveUrl?: string;
  updatedAt: string;
  source: 'open-meteo' | 'yr.no' | 'unavailable';
}
