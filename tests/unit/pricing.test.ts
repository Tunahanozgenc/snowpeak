import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRentalTotal,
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
