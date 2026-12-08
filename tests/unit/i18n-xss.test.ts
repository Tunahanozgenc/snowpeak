import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatCurrencyTRY,
  formatDateTime,
  formatNumber,
  getDir,
  pickLocalized,
  sanitizeText,
  slugifyProduct,
} from '../../src/lib/i18n.ts';
import { buildThemeCssVars } from '../../src/lib/tenant.ts';

const ARABIC_INDIC_DIGITS_REGEX = /[\u0660-\u0669\u06F0-\u06F9]/;

test('sanitizeText: strips script tags, event handlers, dangerous schemes, and control chars', () => {
  assert.equal(sanitizeText('<script>alert(1)</script>Kayak Seti'), 'alert(1)Kayak Seti');
  assert.equal(sanitizeText('<img src="x" onerror="alert(1)">Kask'), 'Kask');
  assert.equal(sanitizeText('<svg onload=alert(1)>Eldiven'), 'Eldiven');
  assert.equal(sanitizeText('javascript:alert(1)'), 'alert(1)');
  assert.equal(sanitizeText('javascript:javascript:alert(1)'), 'alert(1)');
  assert.equal(sanitizeText('data:text/html,<script>evil()</script>Safe'), 'text/html,evil()Safe');
  assert.equal(sanitizeText('vbscript:msgbox(1)'), 'msgbox(1)');
  assert.equal(sanitizeText('Hello\u0000\u0007\u001FWorld\u007F!'), 'Hello World !');
  assert.equal(sanitizeText(null), '');
  assert.equal(sanitizeText(12345), '');
});

test('pickLocalized: selects language, sanitizes XSS, and falls back across tr/en/ar', () => {
  const title = {
    tr: '<b>Kayak</b> Seti',
    en: 'Ski Set',
  };

  assert.equal(pickLocalized(title, 'tr'), 'Kayak Seti');
  assert.equal(pickLocalized(title, 'en'), 'Ski Set');
  // Missing 'ar' falls back cleanly to 'tr'
  assert.equal(pickLocalized(title, 'ar'), 'Kayak Seti');

  const enOnly = { en: 'Snowboard <script>x</script>Pro' };
  assert.equal(pickLocalized(enOnly, 'tr'), 'Snowboard xPro');
  assert.equal(pickLocalized(enOnly, 'ar'), 'Snowboard xPro');

  const arOnly = { ar: 'خوذة التزلج' };
  assert.equal(pickLocalized(arOnly, 'ar'), 'خوذة التزلج');
  assert.equal(pickLocalized(arOnly, 'tr'), 'خوذة التزلج');

  assert.equal(pickLocalized(null, 'tr', 'Varsayılan'), 'Varsayılan');
  assert.equal(pickLocalized({ tr: '   ' }, 'en', 'Fallback <i>Text</i>'), 'Fallback Text');
  assert.equal(pickLocalized('<img src=x onerror=alert(1)>Güvenli', 'tr'), 'Güvenli');
});

test('formatNumber, formatCurrencyTRY, and formatDateTime: /ar uses Western digits 0-9 only', () => {
  const numAr = formatNumber(12345.67, 'ar');
  assert.match(numAr, /[0-9]/);
  assert.equal(ARABIC_INDIC_DIGITS_REGEX.test(numAr), false);

  const curAr = formatCurrencyTRY(1450, 'ar');
  assert.match(curAr, /[0-9]/);
  assert.match(curAr, /TL$/);
  assert.equal(ARABIC_INDIC_DIGITS_REGEX.test(curAr), false);

  const curArDecimal = formatCurrencyTRY(99.5, 'ar');
  assert.match(curArDecimal, /99[.,]50/);
  assert.equal(ARABIC_INDIC_DIGITS_REGEX.test(curArDecimal), false);

  const dateAr = formatDateTime('2026-12-08T10:30:00.000Z', 'ar');
  assert.match(dateAr, /[0-9]/);
  assert.equal(ARABIC_INDIC_DIGITS_REGEX.test(dateAr), false);

  // Also check tr and en currency suffix conventions
  assert.match(formatCurrencyTRY(500, 'tr'), /TL$/);
  assert.match(formatCurrencyTRY(500, 'en'), /TRY$/);
});

test('getDir: returns rtl for ar and ltr for tr/en', () => {
  assert.equal(getDir('ar'), 'rtl');
  assert.equal(getDir('tr'), 'ltr');
  assert.equal(getDir('en'), 'ltr');
});

test('slugifyProduct: normalizes Turkish characters to clean ASCII slugs and falls back to id', () => {
  assert.equal(
    slugifyProduct({ tr: 'Dağ Üstü Şişme Işık Özel Çanta İleri' }, 'prod-1'),
    'dag-ustu-sisme-isik-ozel-canta-ileri'
  );
  assert.equal(
    slugifyProduct({ tr: 'Kayak Seti (Başlangıç / Orta)' }, 'prod-2'),
    'kayak-seti-baslangic-orta'
  );
  assert.equal(slugifyProduct('ĞÜŞIİÖÇ ğüşiöç', 'prod-3'), 'gusiioc-gusioc');
  assert.equal(slugifyProduct(null, 'fallback-uuid'), 'fallback-uuid');
  assert.equal(slugifyProduct({ tr: '---' }, 'fallback-uuid'), 'fallback-uuid');
});

test('buildThemeCssVars: accepts valid hex colors and rejects CSS injection payloads', () => {
  const validCss = buildThemeCssVars({
    bg: '#0F1419',
    surface: '#1a222b',
    accent: '#7DD3FC',
    cta: '#F97316',
    text: '#E6EDF3',
    muted: '#8B98A5',
  });
  assert.ok(validCss.includes('--color-bg: #0F1419;'));
  assert.ok(validCss.includes('--color-surface: #1a222b;'));
  assert.ok(validCss.includes('--color-accent: #7DD3FC;'));
  assert.ok(validCss.includes('--color-cta: #F97316;'));

  const injectedCss = buildThemeCssVars({
    bg: '#000; background: url(https://evil.example/track.png)',
    surface: 'expression(alert(1))',
    accent: '#7DD3FC; --evil: 1',
    cta: '#fff',
    text: 'red',
    muted: '#11223344',
  });
  assert.equal(injectedCss.includes('background:'), false);
  assert.equal(injectedCss.includes('url('), false);
  assert.equal(injectedCss.includes('expression('), false);
  assert.equal(injectedCss.includes('--evil'), false);
  assert.equal(injectedCss.includes('red'), false);
  assert.ok(injectedCss.includes('--color-cta: #fff;'));
  assert.ok(injectedCss.includes('--color-muted: #11223344;'));
});
