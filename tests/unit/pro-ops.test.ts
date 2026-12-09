import assert from 'node:assert/strict';
import test from 'node:test';
import { isProFeatureEnabled } from '../../src/lib/features.ts';
import type { ShopPublic } from '../../src/lib/types.ts';
import { isValidIban, leadInputSchema, normalizeIban } from '../../src/lib/validation.ts';

function makeShop(
  planTier: ShopPublic['plan_tier'],
  overrides: Partial<ShopPublic['features']> = {}
): Pick<ShopPublic, 'features' | 'plan_tier'> {
  return {
    plan_tier: planTier,
    features: {
      arabic: true,
      wizard: true,
      coupons: true,
      weather: true,
      push: true,
      show_prices: true,
      ...overrides,
    },
  };
}

test('isProFeatureEnabled: respects 3-tier defaults and explicit overrides', () => {
  const starter = makeShop('starter');
  assert.equal(isProFeatureEnabled(starter, 'liveShelfInventory'), false);
  assert.equal(isProFeatureEnabled(starter, 'snowPhysics'), false);

  const standard = makeShop('standard');
  assert.equal(isProFeatureEnabled(standard, 'liveShelfInventory'), true);
  assert.equal(isProFeatureEnabled(standard, 'instructors'), true);
  assert.equal(isProFeatureEnabled(standard, 'qrScanner'), false);

  const pro = makeShop('pro');
  assert.equal(isProFeatureEnabled(pro, 'qrScanner'), true);
  assert.equal(isProFeatureEnabled(pro, 'snowPhysics'), true);

  const overridden = makeShop('starter', { liveShelfInventory: true });
  assert.equal(isProFeatureEnabled(overridden, 'liveShelfInventory'), true);
});

test('IBAN validation: normalizes whitespace and enforces TR 26-char format', () => {
  assert.equal(normalizeIban('tr33 0006 1005 1978 6457 8413 26'), 'TR330006100519786457841326');
  assert.equal(isValidIban('TR33 0006 1005 1978 6457 8413 26'), true);
  assert.equal(isValidIban('TR3300061005'), false);
  assert.equal(isValidIban('not-an-iban'), false);
});

test('KVKK validation: leadInputSchema rejects missing or false kvkkConsent', () => {
  const basePayload = {
    customerName: 'Deneme Müşteri',
    customerPhone: '+905551112233',
    days: 2,
    items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
    turnstileToken: 'dev_bypass',
    marketingConsent: false,
    kvkkConsent: false,
  };
  assert.equal(leadInputSchema.safeParse(basePayload).success, false);
  assert.equal(
    leadInputSchema.safeParse({ ...basePayload, kvkkConsent: true }).success,
    true
  );
});
