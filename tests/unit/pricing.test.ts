import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePackageQuote,
  calculateRentalTotal,
  getGroupDiscountPercent,
  getMultiDayDiscountPercent,
  isWithinValidityWindow,
  type PricingItemInput,
} from '../../src/lib/pricing.ts';

test('calculateRentalTotal: multi-item and multi-day totals without discount', () => {
  const items: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 2, unitPriceDaily: 450 },
    { productId: '22222222-2222-4222-8222-222222222222', quantity: 1, unitPriceDaily: 125.5 },
  ];

  const result = calculateRentalTotal({ items, days: 3 });

  assert.equal(result.subtotalDaily, 1025.5);
  assert.equal(result.days, 3);
  assert.equal(result.grossTotal, 3076.5);
  assert.equal(result.discountPercent, 0);
  assert.equal(result.discountAmount, 0);
  assert.equal(result.finalTotal, 3076.5);
  assert.equal(result.appliedDiscountSource, 'none');
});

test('calculateRentalTotal: 2-decimal currency rounding', () => {
  const items: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 99.99 },
    { productId: '22222222-2222-4222-8222-222222222222', quantity: 2, unitPriceDaily: 10.005 },
  ];

  const result = calculateRentalTotal({
    items,
    days: 3,
    campaignDiscountPercent: 15,
  });

  // subtotalDaily: 99.99 + 20.01 = 120.00; grossTotal: 360.00; 15% = 54.00; final = 306.00
  assert.equal(result.subtotalDaily, 120);
  assert.equal(result.grossTotal, 360);
  assert.equal(result.discountAmount, 54);
  assert.equal(result.finalTotal, 306);

  // Fractional discount rounding: 100.01 * 1 * 33% = 33.0033 -> 33.00 -> 67.01
  const fractional = calculateRentalTotal({
    items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 100.01 }],
    days: 1,
    couponDiscountPercent: 33,
  });
  assert.equal(fractional.discountAmount, 33);
  assert.equal(fractional.finalTotal, 67.01);
});

test('calculateRentalTotal: non-stacking Math.max(campaign, coupon) discount rule', () => {
  const baseItems: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 500 },
  ];

  const campaignWins = calculateRentalTotal({
    items: baseItems,
    days: 2,
    campaignDiscountPercent: 25,
    couponDiscountPercent: 10,
  });
  assert.equal(campaignWins.discountPercent, 25);
  assert.equal(campaignWins.discountAmount, 250);
  assert.equal(campaignWins.finalTotal, 750);
  assert.equal(campaignWins.appliedDiscountSource, 'campaign');

  const couponWins = calculateRentalTotal({
    items: baseItems,
    days: 2,
    campaignDiscountPercent: 15,
    couponDiscountPercent: 20,
  });
  assert.equal(couponWins.discountPercent, 20);
  assert.equal(couponWins.discountAmount, 200);
  assert.equal(couponWins.finalTotal, 800);
  assert.equal(couponWins.appliedDiscountSource, 'coupon');

  const tiePrefersCoupon = calculateRentalTotal({
    items: baseItems,
    days: 2,
    campaignDiscountPercent: 20,
    couponDiscountPercent: 20,
  });
  assert.equal(tiePrefersCoupon.discountPercent, 20);
  assert.equal(tiePrefersCoupon.appliedDiscountSource, 'coupon');
});

test('calculateRentalTotal: 0% and 100% discount bounds and clamping', () => {
  const items: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 400 },
  ];

  const zeroDiscount = calculateRentalTotal({
    items,
    days: 2,
    campaignDiscountPercent: 0,
    couponDiscountPercent: 0,
  });
  assert.equal(zeroDiscount.discountPercent, 0);
  assert.equal(zeroDiscount.finalTotal, 800);
  assert.equal(zeroDiscount.appliedDiscountSource, 'none');

  const fullDiscount = calculateRentalTotal({
    items,
    days: 2,
    campaignDiscountPercent: 100,
    couponDiscountPercent: 50,
  });
  assert.equal(fullDiscount.discountPercent, 100);
  assert.equal(fullDiscount.discountAmount, 800);
  assert.equal(fullDiscount.finalTotal, 0);
  assert.equal(fullDiscount.appliedDiscountSource, 'campaign');

  const clampedOver100 = calculateRentalTotal({
    items,
    days: 1,
    couponDiscountPercent: 150,
  });
  assert.equal(clampedOver100.discountPercent, 100);
  assert.equal(clampedOver100.finalTotal, 0);

  const clampedBelowZero = calculateRentalTotal({
    items,
    days: 1,
    campaignDiscountPercent: -25,
  });
  assert.equal(clampedBelowZero.discountPercent, 0);
  assert.equal(clampedBelowZero.finalTotal, 400);
  assert.equal(clampedBelowZero.appliedDiscountSource, 'none');
});

test('calculateRentalTotal: rejects invalid days, quantity, and unitPriceDaily', () => {
  const validItems: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 300 },
  ];

  for (const invalidDays of [0, 61, -1, 1.5, Number.NaN]) {
    assert.throws(
      () => calculateRentalTotal({ items: validItems, days: invalidDays }),
      RangeError
    );
  }

  // Boundary days 1 and 60 succeed
  assert.equal(calculateRentalTotal({ items: validItems, days: 1 }).finalTotal, 300);
  assert.equal(calculateRentalTotal({ items: validItems, days: 60 }).finalTotal, 18000);

  for (const invalidQty of [0, -1, 21, 2.5]) {
    assert.throws(
      () =>
        calculateRentalTotal({
          items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: invalidQty, unitPriceDaily: 100 }],
          days: 1,
        }),
      RangeError
    );
  }

  for (const invalidPrice of [-0.01, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () =>
        calculateRentalTotal({
          items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: invalidPrice }],
          days: 1,
        }),
      RangeError
    );
  }

  // Zero daily price is allowed
  assert.equal(
    calculateRentalTotal({
      items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 0 }],
      days: 3,
    }).finalTotal,
    0
  );
});

test('isWithinValidityWindow: null, future ISO date, past ISO date, and invalid string', () => {
  const now = new Date('2026-12-08T12:00:00.000Z');

  assert.equal(isWithinValidityWindow(null, now), true);
  assert.equal(isWithinValidityWindow(undefined, now), true);
  assert.equal(isWithinValidityWindow('', now), true);

  assert.equal(isWithinValidityWindow('2026-12-09T12:00:00.000Z', now), true);
  assert.equal(isWithinValidityWindow('2026-12-08T12:00:00.000Z', now), false);
  assert.equal(isWithinValidityWindow('2026-12-07T12:00:00.000Z', now), false);
  assert.equal(isWithinValidityWindow('not-a-date', now), false);
});

test('getGroupDiscountPercent & getMultiDayDiscountPercent: tier boundaries', () => {
  assert.equal(getGroupDiscountPercent(1), 0);
  assert.equal(getGroupDiscountPercent(2), 0);
  assert.equal(getGroupDiscountPercent(3), 10);
  assert.equal(getGroupDiscountPercent(4), 10);
  assert.equal(getGroupDiscountPercent(5), 10);
  assert.equal(getGroupDiscountPercent(12), 10);
  assert.equal(getGroupDiscountPercent(3, 5), 5);
  assert.equal(getGroupDiscountPercent(2, 5), 0);

  assert.equal(getMultiDayDiscountPercent(1), 0);
  assert.equal(getMultiDayDiscountPercent(2), 0);
  assert.equal(getMultiDayDiscountPercent(3), 10);
  assert.equal(getMultiDayDiscountPercent(4), 10);
  assert.equal(getMultiDayDiscountPercent(5), 15);
  assert.equal(getMultiDayDiscountPercent(10), 15);
});

test('calculatePackageQuote: group, multi-day, and 25% combined cap', () => {
  const items: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 3, unitPriceDaily: 1000 },
  ];

  // 2 riders, 2 days -> 0% tiered
  const noTier = calculatePackageQuote({
    items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 2, unitPriceDaily: 1000 }],
    days: 2,
    riderCount: 2,
  });
  assert.equal(noTier.groupDiscountPercent, 0);
  assert.equal(noTier.multiDayDiscountPercent, 0);
  assert.equal(noTier.tieredDiscountPercent, 0);
  assert.equal(noTier.tieredDiscountType, 'none');
  assert.equal(noTier.appliedDiscountSource, 'none');
  assert.equal(noTier.finalTotal, 4000);

  // 3 riders, 2 days -> 10% group
  const groupOnly = calculatePackageQuote({ items, days: 2, riderCount: 3 });
  assert.equal(groupOnly.groupDiscountPercent, 10);
  assert.equal(groupOnly.multiDayDiscountPercent, 0);
  assert.equal(groupOnly.tieredDiscountPercent, 10);
  assert.equal(groupOnly.tieredDiscountType, 'group');
  assert.equal(groupOnly.appliedDiscountSource, 'tiered');
  assert.equal(groupOnly.baseGrossTotal, 6000);
  assert.equal(groupOnly.discountAmount, 600);
  assert.equal(groupOnly.finalTotal, 5400);

  // 1 rider, 5 days -> 15% multiday
  const multiDayOnly = calculatePackageQuote({
    items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 1000 }],
    days: 5,
    riderCount: 1,
  });
  assert.equal(multiDayOnly.groupDiscountPercent, 0);
  assert.equal(multiDayOnly.multiDayDiscountPercent, 15);
  assert.equal(multiDayOnly.tieredDiscountPercent, 15);
  assert.equal(multiDayOnly.tieredDiscountType, 'multiday');
  assert.equal(multiDayOnly.appliedDiscountSource, 'tiered');
  assert.equal(multiDayOnly.discountAmount, 750);
  assert.equal(multiDayOnly.finalTotal, 4250);

  // 3 riders, 3 days -> 20% combined
  const combined20 = calculatePackageQuote({ items, days: 3, riderCount: 3 });
  assert.equal(combined20.tieredDiscountPercent, 20);
  assert.equal(combined20.tieredDiscountType, 'combined');
  assert.equal(combined20.discountAmount, 1800);
  assert.equal(combined20.finalTotal, 7200);

  // 5 riders, 5 days -> 10% + 15% capped at 25%
  const capped25 = calculatePackageQuote({
    items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 5, unitPriceDaily: 1000 }],
    days: 5,
    riderCount: 5,
  });
  assert.equal(capped25.groupDiscountPercent, 10);
  assert.equal(capped25.multiDayDiscountPercent, 15);
  assert.equal(capped25.tieredDiscountPercent, 25);
  assert.equal(capped25.tieredDiscountType, 'combined');
  assert.equal(capped25.baseGrossTotal, 25000);
  assert.equal(capped25.discountAmount, 6250);
  assert.equal(capped25.finalTotal, 18750);
});

test('calculatePackageQuote: Math.max non-stacking between tiered and coupon/campaign promos', () => {
  const items: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 3, unitPriceDaily: 1000 },
  ];

  // Tiered 20% beats campaign 15% & coupon 10%
  const tieredWins = calculatePackageQuote({
    items,
    days: 3,
    riderCount: 3,
    campaignDiscountPercent: 15,
    couponDiscountPercent: 10,
  });
  assert.equal(tieredWins.tieredDiscountPercent, 20);
  assert.equal(tieredWins.promoDiscountPercent, 15);
  assert.equal(tieredWins.discountPercent, 20);
  assert.equal(tieredWins.appliedDiscountSource, 'tiered');
  assert.equal(tieredWins.finalTotal, 7200);

  // Coupon 25% beats tiered 20%
  const couponWins = calculatePackageQuote({
    items,
    days: 3,
    riderCount: 3,
    campaignDiscountPercent: 15,
    couponDiscountPercent: 25,
  });
  assert.equal(couponWins.discountPercent, 25);
  assert.equal(couponWins.appliedDiscountSource, 'coupon');
  assert.equal(couponWins.finalTotal, 6750);

  // Campaign 22% beats tiered 20%
  const campaignWins = calculatePackageQuote({
    items,
    days: 3,
    riderCount: 3,
    campaignDiscountPercent: 22,
    couponDiscountPercent: 10,
  });
  assert.equal(campaignWins.discountPercent, 22);
  assert.equal(campaignWins.appliedDiscountSource, 'campaign');

  // Exact tie (20% tiered vs 20% coupon) prefers explicit promo
  const tiePrefersPromo = calculatePackageQuote({
    items,
    days: 3,
    riderCount: 3,
    couponDiscountPercent: 20,
  });
  assert.equal(tiePrefersPromo.discountPercent, 20);
  assert.equal(tiePrefersPromo.appliedDiscountSource, 'coupon');
});

test('calculatePackageQuote: damage protection, hotel delivery, peak mode, and rounding', () => {
  const items: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 4, unitPriceDaily: 500.25 },
  ];

  const quote = calculatePackageQuote({
    items,
    days: 3,
    riderCount: 4,
    peakModeEnabled: true,
    peakMultiplierPercent: 15,
    damageProtection: true,
    damageProtectionFeePerRider: 150,
    hotelDelivery: true,
    hotelDeliveryFee: 250.5,
  });

  // subtotalDaily = 2001.00; baseGrossTotal = 6003.00
  // peak = 6003 * 0.15 = 900.45; rentalGrossTotal = 6903.45
  // tiered = 10% group + 10% multiday = 20%
  // discountAmount = 6903.45 * 0.20 = 1380.69
  // net rental = 5522.76
  // damageProtectionFee = 150 * 4 = 600
  // hotelDeliveryFee = 250.50
  // finalTotal = 5522.76 + 600 + 250.50 = 6373.26
  assert.equal(quote.subtotalDaily, 2001);
  assert.equal(quote.baseGrossTotal, 6003);
  assert.equal(quote.peakMultiplierPercent, 15);
  assert.equal(quote.peakAdjustmentAmount, 900.45);
  assert.equal(quote.rentalGrossTotal, 6903.45);
  assert.equal(quote.tieredDiscountPercent, 20);
  assert.equal(quote.discountAmount, 1380.69);
  assert.equal(quote.damageProtectionFee, 600);
  assert.equal(quote.hotelDeliveryFee, 250.5);
  assert.equal(quote.finalTotal, 6373.26);

  // When peakModeEnabled is false, peakMultiplierPercent is ignored
  const peakOff = calculatePackageQuote({
    items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 1000 }],
    days: 1,
    riderCount: 1,
    peakModeEnabled: false,
    peakMultiplierPercent: 25,
    damageProtection: false,
    damageProtectionFeePerRider: 150,
    hotelDelivery: false,
    hotelDeliveryFee: 300,
  });
  assert.equal(peakOff.peakMultiplierPercent, 0);
  assert.equal(peakOff.peakAdjustmentAmount, 0);
  assert.equal(peakOff.damageProtectionFee, 0);
  assert.equal(peakOff.hotelDeliveryFee, 0);
  assert.equal(peakOff.finalTotal, 1000);
});

test('calculatePackageQuote: rejects invalid riderCount, days, and items, and sanitizes negative add-on fees', () => {
  const validItems: PricingItemInput[] = [
    { productId: '11111111-1111-4111-8111-111111111111', quantity: 1, unitPriceDaily: 300 },
  ];

  for (const badRiders of [0, 21, -1, 1.5, Number.NaN]) {
    assert.throws(
      () => calculatePackageQuote({ items: validItems, days: 2, riderCount: badRiders }),
      RangeError
    );
  }
  for (const badDays of [0, 61, -3, 2.5]) {
    assert.throws(
      () => calculatePackageQuote({ items: validItems, days: badDays, riderCount: 1 }),
      RangeError
    );
  }

  // Negative protection or hotel fee falls back safely to default / 0
  const fallbackFees = calculatePackageQuote({
    items: validItems,
    days: 1,
    riderCount: 2,
    damageProtection: true,
    damageProtectionFeePerRider: -50,
    hotelDelivery: true,
    hotelDeliveryFee: -100,
  });
  assert.equal(fallbackFees.damageProtectionFee, 300); // default 150 * 2
  assert.equal(fallbackFees.hotelDeliveryFee, 0);
  assert.equal(fallbackFees.finalTotal, 600);
});
