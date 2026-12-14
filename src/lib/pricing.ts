export const GROUP_TIER_3_PERCENT = 10;
export const MULTIDAY_TIER_3_PERCENT = 10;
export const MULTIDAY_TIER_5_PERCENT = 15;
export const MAX_TIERED_DISCOUNT_PERCENT = 25;
export const DEFAULT_DAMAGE_PROTECTION_FEE_PER_RIDER = 150;

export interface PricingItemInput {
  productId: string;
  quantity: number;
  unitPriceDaily: number;
}

export interface PricingResult {
  subtotalDaily: number;
  days: number;
  grossTotal: number;
  discountPercent: number;
  discountAmount: number;
  finalTotal: number;
  appliedDiscountSource: 'coupon' | 'campaign' | 'none';
}

export interface PackageQuoteInput {
  items: PricingItemInput[];
  days: number;
  riderCount?: number;
  campaignDiscountPercent?: number;
  couponDiscountPercent?: number;
  groupDiscountPercent?: number;
  damageProtection?: boolean;
  damageProtectionFeePerRider?: number;
  hotelDelivery?: boolean;
  hotelDeliveryFee?: number;
  peakModeEnabled?: boolean;
  peakMultiplierPercent?: number;
}

export interface PackageQuoteResult {
  subtotalDaily: number;
  days: number;
  riderCount: number;
  baseGrossTotal: number;
  peakMultiplierPercent: number;
  peakAdjustmentAmount: number;
  rentalGrossTotal: number;
  groupDiscountPercent: number;
  multiDayDiscountPercent: number;
  tieredDiscountPercent: number;
  tieredDiscountType: 'group' | 'multiday' | 'combined' | 'none';
  promoDiscountPercent: number;
  discountPercent: number;
  appliedDiscountSource: 'coupon' | 'campaign' | 'tiered' | 'none';
  discountAmount: number;
  damageProtectionFee: number;
  hotelDeliveryFee: number;
  finalTotal: number;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampPercent(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function calculateRentalTotal(params: {
  items: PricingItemInput[];
  days: number;
  campaignDiscountPercent?: number;
  couponDiscountPercent?: number;
}): PricingResult {
  const { items, days, campaignDiscountPercent = 0, couponDiscountPercent = 0 } = params;

  if (!Number.isInteger(days) || days < 1 || days > 60) {
    throw new RangeError('days must be an integer between 1 and 60');
  }

  let subtotalDailyRaw = 0;
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
      throw new RangeError('item.quantity must be an integer between 1 and 20');
    }
    if (!Number.isFinite(item.unitPriceDaily) || item.unitPriceDaily < 0) {
      throw new RangeError('item.unitPriceDaily must be a non-negative finite number');
    }
    subtotalDailyRaw += item.unitPriceDaily * item.quantity;
  }

  const subtotalDaily = roundCurrency(subtotalDailyRaw);
  const grossTotal = roundCurrency(subtotalDaily * days);

  const safeCampaign = clampPercent(campaignDiscountPercent);
  const safeCoupon = clampPercent(couponDiscountPercent);

  let discountPercent = 0;
  let appliedDiscountSource: PricingResult['appliedDiscountSource'] = 'none';

  if (safeCoupon > 0 || safeCampaign > 0) {
    if (safeCoupon >= safeCampaign) {
      discountPercent = safeCoupon;
      appliedDiscountSource = 'coupon';
    } else {
      discountPercent = safeCampaign;
      appliedDiscountSource = 'campaign';
    }
  }

  const discountAmount = roundCurrency((grossTotal * discountPercent) / 100);
  const finalTotal = roundCurrency(Math.max(0, grossTotal - discountAmount));

  return {
    subtotalDaily,
    days,
    grossTotal,
    discountPercent,
    discountAmount,
    finalTotal,
    appliedDiscountSource,
  };
}

export function getGroupDiscountPercent(riderCount: number, configuredPercent = GROUP_TIER_3_PERCENT): number {
  if (!Number.isInteger(riderCount) || riderCount < 3) return 0;
  return clampPercent(configuredPercent);
}

export function getMultiDayDiscountPercent(days: number): number {
  if (!Number.isInteger(days) || days < 3) return 0;
  if (days >= 5) return MULTIDAY_TIER_5_PERCENT;
  return MULTIDAY_TIER_3_PERCENT;
}

export function calculatePackageQuote(params: PackageQuoteInput): PackageQuoteResult {
  const {
    items,
    days,
    riderCount = 1,
    campaignDiscountPercent = 0,
    couponDiscountPercent = 0,
    groupDiscountPercent: configuredGroupDiscountPercent = GROUP_TIER_3_PERCENT,
    damageProtection = false,
    damageProtectionFeePerRider = DEFAULT_DAMAGE_PROTECTION_FEE_PER_RIDER,
    hotelDelivery = false,
    hotelDeliveryFee: rawHotelDeliveryFee = 0,
    peakModeEnabled = false,
    peakMultiplierPercent: rawPeakMultiplier = 0,
  } = params;

  if (!Number.isInteger(days) || days < 1 || days > 60) {
    throw new RangeError('days must be an integer between 1 and 60');
  }
  if (!Number.isInteger(riderCount) || riderCount < 1 || riderCount > 20) {
    throw new RangeError('riderCount must be an integer between 1 and 20');
  }

  let subtotalDailyRaw = 0;
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
      throw new RangeError('item.quantity must be an integer between 1 and 20');
    }
    if (!Number.isFinite(item.unitPriceDaily) || item.unitPriceDaily < 0) {
      throw new RangeError('item.unitPriceDaily must be a non-negative finite number');
    }
    subtotalDailyRaw += item.unitPriceDaily * item.quantity;
  }

  const subtotalDaily = roundCurrency(subtotalDailyRaw);
  const baseGrossTotal = roundCurrency(subtotalDaily * days);

  const safePeakMultiplier = peakModeEnabled ? clampPercent(rawPeakMultiplier) : 0;
  const peakAdjustmentAmount =
    safePeakMultiplier > 0 ? roundCurrency((baseGrossTotal * safePeakMultiplier) / 100) : 0;
  const rentalGrossTotal = roundCurrency(baseGrossTotal + peakAdjustmentAmount);

  const groupDiscountPercent = getGroupDiscountPercent(riderCount, configuredGroupDiscountPercent);
  const multiDayDiscountPercent = getMultiDayDiscountPercent(days);
  const tieredDiscountPercent = Math.min(
    MAX_TIERED_DISCOUNT_PERCENT,
    groupDiscountPercent + multiDayDiscountPercent
  );
  const tieredDiscountType: PackageQuoteResult['tieredDiscountType'] =
    groupDiscountPercent > 0 && multiDayDiscountPercent > 0
      ? 'combined'
      : groupDiscountPercent > 0
        ? 'group'
        : multiDayDiscountPercent > 0
          ? 'multiday'
          : 'none';

  const safeCampaign = clampPercent(campaignDiscountPercent);
  const safeCoupon = clampPercent(couponDiscountPercent);
  const promoDiscountPercent = Math.max(safeCampaign, safeCoupon);
  const promoSource: 'coupon' | 'campaign' | 'none' =
    safeCoupon === 0 && safeCampaign === 0
      ? 'none'
      : safeCoupon >= safeCampaign
        ? 'coupon'
        : 'campaign';

  let discountPercent = 0;
  let appliedDiscountSource: PackageQuoteResult['appliedDiscountSource'] = 'none';

  if (promoDiscountPercent > 0 || tieredDiscountPercent > 0) {
    if (promoDiscountPercent > tieredDiscountPercent) {
      discountPercent = promoDiscountPercent;
      appliedDiscountSource = promoSource;
    } else if (tieredDiscountPercent > promoDiscountPercent) {
      discountPercent = tieredDiscountPercent;
      appliedDiscountSource = 'tiered';
    } else {
      // Equal non-zero: prefer explicit promo (coupon/campaign) if present, else tiered
      discountPercent = promoDiscountPercent;
      appliedDiscountSource = promoSource !== 'none' ? promoSource : 'tiered';
    }
  }

  const discountAmount = roundCurrency((rentalGrossTotal * discountPercent) / 100);
  const safeProtectionPerRider =
    Number.isFinite(damageProtectionFeePerRider) && damageProtectionFeePerRider >= 0
      ? damageProtectionFeePerRider
      : DEFAULT_DAMAGE_PROTECTION_FEE_PER_RIDER;
  const damageProtectionFee = damageProtection
    ? roundCurrency(safeProtectionPerRider * riderCount)
    : 0;

  const safeHotelFee =
    Number.isFinite(rawHotelDeliveryFee) && rawHotelDeliveryFee >= 0 ? rawHotelDeliveryFee : 0;
  const hotelDeliveryFee = hotelDelivery ? roundCurrency(safeHotelFee) : 0;

  const finalTotal = roundCurrency(
    Math.max(0, rentalGrossTotal - discountAmount) + damageProtectionFee + hotelDeliveryFee
  );

  return {
    subtotalDaily,
    days,
    riderCount,
    baseGrossTotal,
    peakMultiplierPercent: safePeakMultiplier,
    peakAdjustmentAmount,
    rentalGrossTotal,
    groupDiscountPercent,
    multiDayDiscountPercent,
    tieredDiscountPercent,
    tieredDiscountType,
    promoDiscountPercent,
    discountPercent,
    appliedDiscountSource,
    discountAmount,
    damageProtectionFee,
    hotelDeliveryFee,
    finalTotal,
  };
}

export function isWithinValidityWindow(
  validUntil: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (validUntil === null || validUntil === undefined || validUntil === '') {
    return true;
  }
  const timestamp = new Date(validUntil).getTime();
  if (Number.isNaN(timestamp)) {
    return false;
  }
  return timestamp > now.getTime();
}
