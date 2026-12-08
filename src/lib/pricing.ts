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
