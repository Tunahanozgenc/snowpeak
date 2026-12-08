import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adminLoginSchema,
  couponInputSchema,
  leadInputSchema,
  leadOperationsPatchSchema,
  leadStatusUpdateSchema,
  pushSubscribeSchema,
  referralCreateSchema,
  refVisitSchema,
} from '../../src/lib/validation.ts';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';
const VALID_VARIANT_UUID = '22222222-2222-4222-8222-222222222222';

test('leadInputSchema: accepts valid input with kvkkConsent true and marketingConsent false', () => {
  const parsed = leadInputSchema.safeParse({
    customerName: 'Ahmet Yılmaz',
    customerPhone: '0532 123 45 67',
    isStudent: true,
    kvkkConsent: true,
    marketingConsent: false,
    days: 3,
    items: [
      {
        productId: VALID_UUID,
        variantId: VALID_VARIANT_UUID,
        quantity: 2,
      },
    ],
    measurements: {
      heightCm: 178,
      weightKg: 75,
      shoeSize: 43,
    },
    couponCode: 'snow-ab123',
  });

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.kvkkConsent, true);
    assert.equal(parsed.data.marketingConsent, false);
    assert.equal(parsed.data.couponCode, 'SNOW-AB123');
  }
});

test('leadInputSchema & couponInputSchema: require kvkkConsent === true and never include/accept T.C. Kimlik No', () => {
  const leadShapeKeys = Object.keys(leadInputSchema.shape);
  const couponShapeKeys = Object.keys(couponInputSchema.shape);
  for (const forbidden of ['tc_kimlik', 'tckn', 'tcKimlik', 'tcKimlikNo', 'nationalId']) {
    assert.equal(leadShapeKeys.includes(forbidden), false);
    assert.equal(couponShapeKeys.includes(forbidden), false);
  }

  // Passing tc_kimlik or tckn must be rejected by strict schema
  const withTckn = leadInputSchema.safeParse({
    customerName: 'Ahmet Yılmaz',
    customerPhone: '0532 123 45 67',
    kvkkConsent: true,
    marketingConsent: false,
    days: 2,
    items: [{ productId: VALID_UUID, quantity: 1 }],
    tckn: '12345678901',
  });
  assert.equal(withTckn.success, false);

  const withTcKimlik = couponInputSchema.safeParse({
    fullName: 'Ayşe Demir',
    phone: '+90 532 123 45 67',
    kvkkConsent: true,
    marketingConsent: true,
    tc_kimlik: '12345678901',
  });
  assert.equal(withTcKimlik.success, false);

  // Missing or false kvkkConsent must be rejected
  const leadFalseKvkk = leadInputSchema.safeParse({
    customerName: 'Ahmet Yılmaz',
    customerPhone: '0532 123 45 67',
    kvkkConsent: false,
    marketingConsent: true,
    days: 2,
    items: [{ productId: VALID_UUID, quantity: 1 }],
  });
  assert.equal(leadFalseKvkk.success, false);

  const couponMissingKvkk = couponInputSchema.safeParse({
    fullName: 'Ayşe Demir',
    phone: '0532 123 45 67',
    marketingConsent: false,
  });
  assert.equal(couponMissingKvkk.success, false);
});

test('leadInputSchema: rejects out-of-range days, invalid UUIDs, and invalid quantities', () => {
  for (const badDays of [0, 61, -2, 2.5]) {
    const res = leadInputSchema.safeParse({
      customerName: 'Test User',
      customerPhone: '05321234567',
      kvkkConsent: true,
      marketingConsent: false,
      days: badDays,
      items: [{ productId: VALID_UUID, quantity: 1 }],
    });
    assert.equal(res.success, false);
  }

  const badProductUuid = leadInputSchema.safeParse({
    customerName: 'Test User',
    customerPhone: '05321234567',
    kvkkConsent: true,
    marketingConsent: false,
    days: 2,
    items: [{ productId: 'not-a-uuid', quantity: 1 }],
  });
  assert.equal(badProductUuid.success, false);

  const badVariantUuid = leadInputSchema.safeParse({
    customerName: 'Test User',
    customerPhone: '05321234567',
    kvkkConsent: true,
    marketingConsent: false,
    days: 2,
    items: [{ productId: VALID_UUID, variantId: 'bad-uuid', quantity: 1 }],
  });
  assert.equal(badVariantUuid.success, false);

  const badQuantity = leadInputSchema.safeParse({
    customerName: 'Test User',
    customerPhone: '05321234567',
    kvkkConsent: true,
    marketingConsent: false,
    days: 2,
    items: [{ productId: VALID_UUID, quantity: 0 }],
  });
  assert.equal(badQuantity.success, false);
});

test('couponInputSchema: accepts valid input and rejects invalid phone', () => {
  const valid = couponInputSchema.safeParse({
    fullName: 'Mehmet Kaya',
    phone: '+90 532 555 44 33',
    isStudent: false,
    kvkkConsent: true,
    marketingConsent: false,
  });
  assert.equal(valid.success, true);

  const badPhone = couponInputSchema.safeParse({
    fullName: 'Mehmet Kaya',
    phone: '12345',
    kvkkConsent: true,
    marketingConsent: false,
  });
  assert.equal(badPhone.success, false);
});

test('refVisitSchema: accepts valid refCode and rejects path traversal or illegal chars', () => {
  assert.equal(refVisitSchema.safeParse({ refCode: 'hotel-palandoken_01' }).success, true);

  for (const badRef of ['../admin', 'a/b', '', 'x'.repeat(65), 'foo?bar=1']) {
    assert.equal(refVisitSchema.safeParse({ refCode: badRef }).success, false);
  }
});

test('pushSubscribeSchema: validates endpoint URL, keys, and deviceType', () => {
  const valid = pushSubscribeSchema.safeParse({
    endpoint: 'https://fcm.googleapis.com/fcm/send/example-token',
    keys: {
      p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
      auth: 'tBHItJI5svbpez7KI4CCXg',
    },
    deviceType: 'android',
  });
  assert.equal(valid.success, true);

  const invalidUrl = pushSubscribeSchema.safeParse({
    endpoint: 'not-a-url',
    keys: {
      p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA',
      auth: 'tBHItJI5svbp',
    },
    deviceType: 'ios',
  });
  assert.equal(invalidUrl.success, false);

  const invalidDevice = pushSubscribeSchema.safeParse({
    endpoint: 'https://push.example.com/sub/1',
    keys: {
      p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA',
      auth: 'tBHItJI5svbp',
    },
    deviceType: 'watchos',
  });
  assert.equal(invalidDevice.success, false);
});

test('adminLoginSchema: validates email and minimum password length', () => {
  assert.equal(
    adminLoginSchema.safeParse({ email: 'owner@snowpeak.example', password: 'secret123' }).success,
    true
  );
  assert.equal(
    adminLoginSchema.safeParse({ email: 'not-an-email', password: 'secret123' }).success,
    false
  );
  assert.equal(
    adminLoginSchema.safeParse({ email: 'owner@snowpeak.example', password: '123' }).success,
    false
  );
});

test('leadStatusUpdateSchema: validates UUID and allowed statuses', () => {
  for (const status of ['pending', 'contacted', 'active', 'returned', 'cancelled'] as const) {
    assert.equal(leadStatusUpdateSchema.safeParse({ id: VALID_UUID, status }).success, true);
  }

  assert.equal(
    leadStatusUpdateSchema.safeParse({ id: 'invalid-uuid', status: 'active' }).success,
    false
  );
  assert.equal(
    leadStatusUpdateSchema.safeParse({ id: VALID_UUID, status: 'approved' }).success,
    false
  );
});

test('leadInputSchema: validates hotelDelivery boundary, riderCount, damageProtection, and selectedPiste', () => {
  const base = {
    customerName: 'Zeynep Kaya',
    customerPhone: '+90 532 111 22 33',
    kvkkConsent: true as const,
    marketingConsent: false,
    days: 3,
    items: [{ productId: VALID_UUID, quantity: 4 }],
  };

  // Valid enabled hotelDelivery with all optional R2 fields
  const validEnabled = leadInputSchema.safeParse({
    ...base,
    riderCount: 4,
    damageProtection: true,
    selectedPiste: 'red',
    hotelDelivery: {
      enabled: true,
      hotelName: 'Sway Hotels',
      roomOrNote: 'Room 402 · 08:15',
      window: 'morning',
    },
  });
  assert.equal(validEnabled.success, true);

  // hotelDelivery enabled=true requires hotelName >= 2 chars
  const missingHotelName = leadInputSchema.safeParse({
    ...base,
    hotelDelivery: { enabled: true },
  });
  assert.equal(missingHotelName.success, false);

  const shortHotelName = leadInputSchema.safeParse({
    ...base,
    hotelDelivery: { enabled: true, hotelName: 'A' },
  });
  assert.equal(shortHotelName.success, false);

  // hotelDelivery enabled=false allows omitted hotelName
  const disabledHotel = leadInputSchema.safeParse({
    ...base,
    hotelDelivery: { enabled: false },
  });
  assert.equal(disabledHotel.success, true);

  // Invalid window, selectedPiste, riderCount bounds, and TCKN still rejected
  assert.equal(
    leadInputSchema.safeParse({
      ...base,
      hotelDelivery: { enabled: true, hotelName: 'Polat', window: 'noon' },
    }).success,
    false
  );
  assert.equal(
    leadInputSchema.safeParse({ ...base, selectedPiste: 'green' }).success,
    false
  );
  for (const badRiderCount of [0, 21, 1.5]) {
    assert.equal(
      leadInputSchema.safeParse({ ...base, riderCount: badRiderCount }).success,
      false
    );
  }
  assert.equal(
    leadInputSchema.safeParse({ ...base, riderCount: 20, tc_kimlik: '12345678901' }).success,
    false
  );
});

test('leadOperationsPatchSchema: supports status, equipmentSerialNo, depositNote, and rejects empty patches', () => {
  assert.equal(
    leadOperationsPatchSchema.safeParse({
      id: VALID_UUID,
      status: 'active',
      equipmentSerialNo: 'HEAD-2026-042',
      depositNote: 'Pasaport görseli kontrol edildi',
    }).success,
    true
  );

  assert.equal(
    leadOperationsPatchSchema.safeParse({
      id: VALID_UUID,
      equipmentSerialNo: null,
    }).success,
    true
  );

  assert.equal(
    leadOperationsPatchSchema.safeParse({
      id: VALID_UUID,
      depositNote: 'Hasarsız iade',
    }).success,
    true
  );

  // Reject empty patch (none of status/equipmentSerialNo/depositNote provided)
  assert.equal(
    leadOperationsPatchSchema.safeParse({ id: VALID_UUID }).success,
    false
  );

  // Reject unknown fields (strict) and invalid status
  assert.equal(
    leadOperationsPatchSchema.safeParse({ id: VALID_UUID, status: 'active', extra: true }).success,
    false
  );
  assert.equal(
    leadOperationsPatchSchema.safeParse({ id: VALID_UUID, status: 'unknown' }).success,
    false
  );
});

test('referralCreateSchema: validates refCode, kind, and label', () => {
  const valid = referralCreateSchema.safeParse({
    refCode: 'sway_hotel-01',
    kind: 'hotel',
    label: 'Sway Hotels Concierge',
  });
  assert.equal(valid.success, true);

  // Default kind is 'hotel'
  const defaulted = referralCreateSchema.safeParse({
    refCode: 'ig-palandoken',
    label: 'Instagram Bio',
  });
  assert.equal(defaulted.success, true);
  if (defaulted.success) {
    assert.equal(defaulted.data.kind, 'hotel');
  }

  for (const badRef of ['../etc', 'a b', '', 'x'.repeat(65)]) {
    assert.equal(
      referralCreateSchema.safeParse({ refCode: badRef, kind: 'other', label: 'Partner' }).success,
      false
    );
  }
  assert.equal(
    referralCreateSchema.safeParse({ refCode: 'valid_code', kind: 'agency', label: 'Partner' }).success,
    false
  );
  assert.equal(
    referralCreateSchema.safeParse({ refCode: 'valid_code', kind: 'hotel', label: '   ' }).success,
    false
  );
});
