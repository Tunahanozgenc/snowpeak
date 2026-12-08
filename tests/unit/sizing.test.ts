import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAlpineSizing, euToMondoPoint, HELMET_SIZES } from '../../src/lib/sizing.ts';
import { formatCurrencyTRY, getDir, getHreflangLinks, parseLang, t } from '../../src/lib/i18n.ts';
import { buildWhatsAppBookingUrl } from '../../src/lib/whatsapp.ts';

test('calculateAlpineSizing: returns realistic ski/board lengths and flex by skill', () => {
  const beginner = calculateAlpineSizing({
    heightCm: 175,
    weightKg: 72,
    bootEu: 42,
    skill: 'beginner',
    discipline: 'ski',
  });
  assert.equal(beginner.skiLengthCm, 160);
  assert.equal(beginner.recommendedTier, 'economy');
  assert.equal(beginner.wideBoardAlert, false);
  assert.equal(euToMondoPoint(42), 27);
  assert.equal(HELMET_SIZES.length, 5);

  const proWide = calculateAlpineSizing({
    heightCm: 182,
    weightKg: 94,
    bootEu: 46,
    skill: 'advanced',
    discipline: 'snowboard',
  });
  assert.equal(proWide.boardLengthCm, 165);
  assert.equal(proWide.recommendedTier, 'pro');
  assert.equal(proWide.wideBoardAlert, true);
  assert.ok(proWide.bootFlex.includes('Wide'));
});

test('ru locale: parseLang, getDir, dictionary, hreflang and WhatsApp', () => {
  assert.equal(parseLang('ru'), 'ru');
  assert.equal(getDir('ru'), 'ltr');
  assert.ok(t('ru').navPriceList.length > 0);
  assert.ok(formatCurrencyTRY(1200, 'ru').includes('TRY'));

  const links = getHreflangLinks('/ru/fiyatlar', 'https://snowpeak.example', true);
  assert.ok(links.some((l) => l.lang === 'ru' && l.href === 'https://snowpeak.example/ru/fiyatlar'));

  const wa = buildWhatsAppBookingUrl({
    shopWhatsapp: '0532 111 22 33',
    shopName: 'SnowPeak',
    lang: 'ru',
    leadId: 'abc12345',
    customerName: 'Ivan',
    items: [{ title: 'Pro Ski Set', size: '170 cm', quantity: 1 }],
    days: 3,
    estimatedTotal: 3200,
    measurements: { heightCm: 180, weightKg: 78, shoeSize: 43, skillLevel: 'intermediate', groupCount: 2 },
  });
  assert.ok(wa && wa.includes('wa.me/905321112233'));
});
