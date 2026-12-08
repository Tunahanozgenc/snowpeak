import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminQuickTemplates,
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

test('buildWhatsAppBookingUrl: renders group, discount, damage protection, and hotel delivery across tr/en/ru/ar with Western digits', () => {
  const cases = [
    {
      lang: 'tr' as const,
      window: 'morning' as const,
      expectedTokens: [
        '4 gün',
        '3 kişi',
        'Hasar Koruması',
        'Sway Hotels',
        'Sabah otele teslim',
        'Oda 304',
        '%20',
      ],
    },
    {
      lang: 'en' as const,
      window: 'evening' as const,
      expectedTokens: [
        '4 day(s)',
        '3 riders',
        'Damage Protection',
        'Sway Hotels',
        'Evening pickup',
        'Oda 304',
        '20%',
        'TRY',
      ],
    },
    {
      lang: 'ru' as const,
      window: 'morning' as const,
      expectedTokens: [
        '4 дн.',
        '3 чел.',
        'Защита от повреждений',
        'Sway Hotels',
        'Утренняя доставка',
        'Oda 304',
        '20%',
        'TRY',
      ],
    },
    {
      lang: 'ar' as const,
      window: 'evening' as const,
      expectedTokens: [
        '4 يوم',
        'عدد الأشخاص: 3',
        'حماية من الأضرار',
        'Sway Hotels',
        'استلام مسائي',
        'Oda 304',
        '20%',
      ],
    },
  ];

  for (const tc of cases) {
    const url = buildWhatsAppBookingUrl({
      shopWhatsapp: '0532 123 45 67',
      shopName: 'SnowPeak Palandöken',
      lang: tc.lang,
      leadId: 'a1b2c3d4-1111-4111-8111-111111111111',
      customerName: 'Guest Rider',
      items: [{ title: 'Salomon S/Max 10', size: '170 cm', quantity: 3 }],
      days: 4,
      riderCount: 3,
      discountPercent: 20,
      discountAmount: 1200,
      damageProtection: true,
      hotelDelivery: {
        hotelName: 'Sway Hotels',
        roomOrNote: 'Oda 304',
        window: tc.window,
      },
      estimatedTotal: 5250,
    });

    assert.ok(url !== null, `Expected non-null URL for ${tc.lang}`);
    const text = new URL(url).searchParams.get('text') ?? '';
    for (const token of tc.expectedTokens) {
      assert.ok(text.includes(token), `Missing "${token}" in ${tc.lang} WhatsApp message:\n${text}`);
    }
    if (tc.lang === 'ar') {
      assert.equal(/[\u0660-\u0669\u06F0-\u06F9]/.test(text), false, 'Arabic message must use Western digits');
    }
  }
});

test('buildAdminQuickTemplates: returns all 5 quick-reply templates with dynamic googleReviewUrl and sanitization', () => {
  const reviewUrl = 'https://g.page/r/snowpeak-palandoken-review/review';
  const mapsUrl = 'https://maps.google.com/?q=SnowPeak+Palandoken';

  const templates = buildAdminQuickTemplates({
    customerName: '<script>x</script>Ayşe Demir',
    shopName: 'SnowPeak Palandöken',
    leadId: 'deadbeef-1111-4111-8111-111111111111',
    reservationCode: 'SP-DEADB1',
    googleMapsUrl: mapsUrl,
    googleReviewUrl: reviewUrl,
  });

  assert.equal(templates.length, 5);
  assert.deepEqual(
    templates.map((tpl) => tpl.key),
    ['ready', 'availability', 'location', 'return_reminder', 'google_review']
  );

  const byKey = new Map(templates.map((tpl) => [tpl.key, tpl]));
  assert.equal(byKey.get('ready')?.label, 'Ekipman Hazır ✅');
  assert.ok(byKey.get('ready')?.message.includes('#SP-DEADB1'));
  assert.equal(byKey.get('ready')?.message.includes('<script>'), false);

  assert.equal(byKey.get('availability')?.label, 'Müsaitlik Onayı 🎿');
  assert.ok(byKey.get('availability')?.message.includes('#SP-DEADB1'));

  assert.equal(byKey.get('location')?.label, 'Konum 📍');
  assert.ok(byKey.get('location')?.message.includes(mapsUrl));

  assert.equal(byKey.get('return_reminder')?.label, 'İade Saati Hatırlatma ⏰');
  assert.ok(byKey.get('return_reminder')?.message.includes('#SP-DEADB1'));

  assert.equal(byKey.get('google_review')?.label, 'Google Yorum İsteme ⭐');
  assert.ok(byKey.get('google_review')?.message.includes(reviewUrl));

  // Fallback when googleReviewUrl is omitted or non-https
  const fallbackTemplates = buildAdminQuickTemplates({
    customerName: 'Can',
    shopName: 'SnowPeak',
    leadId: 'a1b2c3d4-0000-0000-0000-000000000000',
    googleMapsUrl: mapsUrl,
    googleReviewUrl: 'javascript:alert(1)',
  });
  const fallbackReview = fallbackTemplates.find((tpl) => tpl.key === 'google_review');
  assert.ok(fallbackReview?.message.includes('#SP-A1B2C3') || fallbackTemplates[0]!.message.includes('#SP-A1B2C3'));
  assert.ok(fallbackReview?.message.includes(mapsUrl));
  assert.equal(fallbackReview?.message.includes('javascript:'), false);
});
