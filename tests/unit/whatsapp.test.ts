import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminReplyWhatsAppUrl,
  buildWhatsAppBookingUrl,
  normalizeWhatsAppPhone,
} from '../../src/lib/whatsapp.ts';

test('normalizeWhatsAppPhone: normalizes Turkish local and international phone numbers', () => {
  assert.equal(normalizeWhatsAppPhone('0532 123 45 67'), '905321234567');
  assert.equal(normalizeWhatsAppPhone('+90 532 123 45 67'), '905321234567');
  assert.equal(normalizeWhatsAppPhone('5321234567'), '905321234567');
  assert.equal(normalizeWhatsAppPhone('0090 532 123 45 67'), '905321234567');

  assert.equal(normalizeWhatsAppPhone(null), null);
  assert.equal(normalizeWhatsAppPhone(undefined), null);
  assert.equal(normalizeWhatsAppPhone(''), null);
  assert.equal(normalizeWhatsAppPhone('12345'), null);
  assert.equal(normalizeWhatsAppPhone('not-a-phone'), null);
});

test('buildWhatsAppBookingUrl: includes shop, lead ID, items/size/qty, days, measurements, ref, and price', () => {
  const url = buildWhatsAppBookingUrl({
    shopWhatsapp: '0532 123 45 67',
    shopName: 'SnowPeak Palandöken',
    lang: 'tr',
    leadId: 'abcdef12-3456-4789-89ab-cdef01234567',
    customerName: 'Ahmet Yılmaz',
    items: [
      { title: 'Kayak Seti', size: '170 cm', quantity: 2 },
      { title: 'Kask', quantity: 1 },
    ],
    days: 3,
    estimatedTotal: 2400,
    measurements: { heightCm: 178, weightKg: 75, shoeSize: 43 },
    refSource: 'hotel-palandoken',
  });

  assert.ok(url !== null);
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://wa.me');
  assert.equal(parsed.pathname, '/905321234567');

  const text = parsed.searchParams.get('text') ?? '';
  assert.ok(text.includes('SnowPeak Palandöken'));
  assert.ok(text.includes('#ABCDEF12'));
  assert.ok(text.includes('Ahmet Yılmaz'));
  assert.ok(text.includes('3 gün'));
  assert.ok(text.includes('- Kayak Seti (170 cm) x2'));
  assert.ok(text.includes('- Kask x1'));
  assert.ok(text.includes('178 cm'));
  assert.ok(text.includes('75 kg'));
  assert.ok(text.includes('EU 43'));
  assert.ok(text.includes('hotel-palandoken'));
  assert.ok(text.includes('TL'));
});

test('buildWhatsAppBookingUrl: omits price when estimatedTotal is null and returns null when shopWhatsapp is null', () => {
  const noPriceUrl = buildWhatsAppBookingUrl({
    shopWhatsapp: '+90 532 123 45 67',
    shopName: 'SnowPeak Palandöken',
    lang: 'en',
    leadId: '12345678-1111-4111-8111-111111111111',
    customerName: 'Jane Doe',
    items: [{ title: 'Snowboard Set', size: '155 cm', quantity: 1 }],
    days: 2,
    estimatedTotal: null,
  });

  assert.ok(noPriceUrl !== null);
  const decoded = new URL(noPriceUrl).searchParams.get('text') ?? '';
  assert.ok(decoded.includes('SnowPeak Palandöken'));
  assert.ok(decoded.includes('#12345678'));
  assert.ok(decoded.includes('Snowboard Set (155 cm) x1'));
  assert.equal(decoded.includes('Estimated total:'), false);
  assert.equal(decoded.includes('TRY'), false);

  const nullShopUrl = buildWhatsAppBookingUrl({
    shopWhatsapp: null,
    shopName: 'SnowPeak Palandöken',
    lang: 'tr',
    leadId: '12345678-1111-4111-8111-111111111111',
    customerName: 'Jane Doe',
    items: [{ title: 'Kask', quantity: 1 }],
    days: 1,
    estimatedTotal: 200,
  });
  assert.equal(nullShopUrl, null);
});

test('buildWhatsAppBookingUrl: formats Arabic booking message with Western digits', () => {
  const arUrl = buildWhatsAppBookingUrl({
    shopWhatsapp: '0532 123 45 67',
    shopName: 'SnowPeak',
    lang: 'ar',
    leadId: '99887766-1111-4111-8111-111111111111',
    customerName: 'Omar',
    items: [{ title: 'Ski Set', quantity: 1 }],
    days: 4,
    estimatedTotal: 1500,
  });

  assert.ok(arUrl !== null);
  const text = new URL(arUrl).searchParams.get('text') ?? '';
  assert.ok(text.includes('#99887766'));
  assert.ok(text.includes('4 يوم'));
  assert.equal(/[\u0660-\u0669\u06F0-\u06F9]/.test(text), false);
});

test('buildAdminReplyWhatsAppUrl: normalizes customer phone and produces valid wa.me URL', () => {
  const url = buildAdminReplyWhatsAppUrl({
    customerPhone: '0533 987 65 43',
    customerName: 'Ali Veli',
    shopName: 'SnowPeak Palandöken',
    leadId: 'deadbeef-1111-4111-8111-111111111111',
    lang: 'tr',
  });

  assert.ok(url !== null);
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://wa.me');
  assert.equal(parsed.pathname, '/905339876543');
  const text = parsed.searchParams.get('text') ?? '';
  assert.ok(text.includes('Ali Veli'));
  assert.ok(text.includes('SnowPeak Palandöken'));
  assert.ok(text.includes('#DEADBEEF'));

  assert.equal(
    buildAdminReplyWhatsAppUrl({
      customerPhone: 'invalid',
      customerName: 'Ali',
      shopName: 'SnowPeak',
      leadId: 'deadbeef',
    }),
    null
  );
});
