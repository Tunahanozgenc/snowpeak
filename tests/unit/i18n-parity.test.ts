import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { UI_DICT, t } from '../../src/lib/i18n.ts';
import { getShopPriceMatrix, localizePriceMatrix, type PriceMatrixConfig } from '../../src/lib/cms.ts';
import {
  PALANDOKEN_PISTES,
  PALANDOKEN_PISTE_MATCHES,
  PISTE_STATUS_LABELS,
} from '../../src/lib/pistes.ts';
import { buildWhatsAppBookingUrl } from '../../src/lib/whatsapp.ts';

test('i18n parity: tr, en, ru, and ar dictionaries share identical keys and non-empty values', () => {
  const langs = ['tr', 'en', 'ru', 'ar'] as const;
  const baseKeys = Object.keys(UI_DICT.tr).sort();

  for (const lang of langs) {
    const dict = UI_DICT[lang];
    const keys = Object.keys(dict).sort();
    assert.deepEqual(keys, baseKeys, `${lang} dictionary keys mismatch tr`);

    for (const key of baseKeys) {
      const val = dict[key as keyof typeof dict];
      if (typeof val === 'string') {
        assert.ok(val.trim().length > 0, `${lang}.${key} must not be empty`);
      } else if (Array.isArray(val)) {
        assert.ok(val.length > 0, `${lang}.${key} array must not be empty`);
      } else if (val && typeof val === 'object') {
        assert.ok(Object.keys(val).length > 0, `${lang}.${key} object must not be empty`);
      }
    }
  }
});

test('i18n leakage guard: ru/en/ar dictionaries and price matrix contain zero Turkish UI leakage', async () => {
  const forbiddenTr = [
    'Başlangıç',
    'Kiralık',
    'Satılık',
    'Fiyat Listesi',
    'Ücretsiz',
    'Kask',
    'Çocuk',
    'Yetişkin',
    'Hızlı Kurulum',
  ];
  for (const lang of ['en', 'ru', 'ar'] as const) {
    const allText = JSON.stringify(t(lang));
    for (const word of forbiddenTr) {
      assert.equal(allText.includes(word), false, `Found leaked Turkish word "${word}" in ${lang} dictionary`);
    }

    const matrix = await getShopPriceMatrix('demo', lang);
    const matrixText = JSON.stringify(matrix);
    for (const word of ['1 Gün', '3 Gün', 'Kayak & Snowboard Setleri', 'Kıyafet & Koruma Ekipmanları', 'Atölye Wax']) {
      assert.equal(matrixText.includes(word), false, `Found leaked Turkish matrix phrase "${word}" in ${lang} price matrix`);
    }
  }
});

test('i18n parity: nested faqItems, reviewsItems, and leadStatusLabels match across all 4 languages', () => {
  const langs = ['tr', 'en', 'ru', 'ar'] as const;
  const expectedStatuses = Object.keys(UI_DICT.tr.leadStatusLabels).sort();

  for (const lang of langs) {
    const dict = UI_DICT[lang];
    assert.equal(dict.faqItems.length, UI_DICT.tr.faqItems.length, `${lang}.faqItems length mismatch`);
    for (const item of dict.faqItems) {
      assert.ok(item.q.trim().length > 0 && item.a.trim().length > 0, `${lang}.faqItems entry empty`);
    }

    assert.equal(dict.reviewsItems.length, UI_DICT.tr.reviewsItems.length, `${lang}.reviewsItems length mismatch`);
    for (const rev of dict.reviewsItems) {
      assert.ok(rev.name.trim().length > 0 && rev.origin.trim().length > 0 && rev.quote.trim().length > 0);
      assert.ok(rev.rating >= 1 && rev.rating <= 5);
    }

    assert.deepEqual(
      Object.keys(dict.leadStatusLabels).sort(),
      expectedStatuses,
      `${lang}.leadStatusLabels keys mismatch`
    );
  }
});

test('i18n leakage guard: localizePriceMatrix translates Tek seferlik atölye işlemi (20 dk) and workshop specs in en/ru/ar', () => {
  const workshopMatrix: PriceMatrixConfig = {
    columns: [
      { id: 'd1', label: '1 Gün', days: 1 },
      { id: 'd3', label: '3 Gün', days: 3 },
    ],
    sections: [
      {
        id: 'workshop',
        title: 'Atölye Wax & Çelik Bakımı',
        rows: [
          {
            id: 'w1',
            title: 'İnfrared Sıcak Wax & Seramik Çelik Bileme',
            spec: 'Tek seferlik atölye işlemi (20 dk)',
            prices: { d1: 650, d3: 650 },
          },
          {
            id: 'w2',
            title: 'P-Tex Taban Dolgu & Tam Yarış Bakımı',
            spec: 'Derin çizik onarım + race wax',
            prices: { d1: 1100, d3: 1100 },
          },
        ],
      },
    ],
  };

  const leakedTerms = [
    'Tek seferlik',
    'atölye işlemi',
    'Atölye',
    'Derin çizik',
    'onarım',
    'Gün',
    '20 dk',
    'İnfrared Sıcak',
    'Seramik Çelik',
  ];

  for (const lang of ['en', 'ru', 'ar'] as const) {
    const localized = localizePriceMatrix(workshopMatrix, lang);
    const json = JSON.stringify(localized);
    for (const term of leakedTerms) {
      assert.equal(json.includes(term), false, `Leaked "${term}" in localizePriceMatrix(${lang})`);
    }
    assert.equal(/\bdk\b/.test(json), false, `Leaked "dk" unit in localizePriceMatrix(${lang})`);
  }

  const enSpec = localizePriceMatrix(workshopMatrix, 'en').sections[0]!.rows[0]!.spec;
  assert.equal(enSpec, 'One-time workshop service (20 min)');
});

test('i18n leakage guard: pistes.ts (7 lifts & 3 matches) and whatsapp.ts contain zero Turkish leakage in en/ru/ar', () => {
  assert.equal(PALANDOKEN_PISTES.length, 7, 'PALANDOKEN_PISTES must contain 7 lifts');
  assert.equal(PALANDOKEN_PISTE_MATCHES.length, 3, 'PALANDOKEN_PISTE_MATCHES must contain 3 difficulty matches');

  const forbiddenTrPisteWords = [
    'Başlangıç',
    'Eğitim Alanı',
    'Yürüyen bant',
    'Dükkandan',
    'dakika',
    'Gece Kayağı',
    'Siyah Pistler',
    'Kırmızı Pistler',
    'Mavi Pistler',
    'Ekonomi Kayak',
    'Performans Carving',
    'Yarış Serisi',
    'Çocuk Seti',
    'Toz kar',
    'Ücretsiz',
  ];

  for (const lang of ['en', 'ru', 'ar'] as const) {
    for (const piste of PALANDOKEN_PISTES) {
      assert.ok(piste.name[lang].trim().length > 0, `Missing piste.name.${lang} for ${piste.id}`);
      assert.ok(piste.note[lang].trim().length > 0, `Missing piste.note.${lang} for ${piste.id}`);
      const combined = `${piste.name[lang]} ${piste.note[lang]}`;
      for (const word of forbiddenTrPisteWords) {
        assert.equal(combined.includes(word), false, `Leaked "${word}" in piste ${piste.id} (${lang})`);
      }
    }

    for (const match of PALANDOKEN_PISTE_MATCHES) {
      assert.ok(match.difficultyLabel[lang].trim().length > 0);
      assert.ok(match.recommendedClass[lang].trim().length > 0);
      assert.ok(match.reason[lang].trim().length > 0);
      const combined = `${match.difficultyLabel[lang]} ${match.recommendedClass[lang]} ${match.reason[lang]}`;
      for (const word of forbiddenTrPisteWords) {
        assert.equal(combined.includes(word), false, `Leaked "${word}" in match ${match.id} (${lang})`);
      }
    }

    for (const [status, labels] of Object.entries(PISTE_STATUS_LABELS)) {
      assert.ok(labels[lang].trim().length > 0, `Missing PISTE_STATUS_LABELS.${status}.${lang}`);
      assert.equal(labels[lang], labels[lang]);
      for (const trOnly of ['AÇIK', 'RÜZGARLI', 'BAKIMDA', 'GECE KAYAĞI']) {
        assert.notEqual(labels[lang], trOnly, `Leaked Turkish status "${trOnly}" in ${lang}`);
      }
    }

    const waUrl = buildWhatsAppBookingUrl({
      shopWhatsapp: '0532 123 45 67',
      shopName: 'SnowPeak',
      lang,
      leadId: 'abcdef12-3456-4789-89ab-cdef01234567',
      customerName: 'Guest Rider',
      items: [{ title: 'Pro Set', size: '170 cm', quantity: 3 }],
      days: 4,
      riderCount: 3,
      discountPercent: 20,
      discountAmount: 600,
      damageProtection: true,
      hotelDelivery: { hotelName: 'Sway Hotels', roomOrNote: 'Room 201', window: 'morning' },
      estimatedTotal: 2850,
      measurements: { heightCm: 178, weightKg: 75, shoeSize: 43 },
      refSource: 'sway_hotel',
    });
    assert.ok(waUrl);
    const waText = new URL(waUrl).searchParams.get('text') ?? '';
    for (const trWaWord of [
      'Merhaba',
      'kiralama talebi',
      'Grup kişi sayısı',
      'Ekipmanlar:',
      'Ek güvence:',
      'Otel teslimat:',
      'Uygulanan indirim:',
      'Tahmini tutar:',
      'Ölçüler:',
      'Kaynak:',
      'Sabah otele teslim',
    ]) {
      assert.equal(waText.includes(trWaWord), false, `Leaked "${trWaWord}" in whatsapp (${lang})`);
    }
  }
});

test('src/ static guard: zero physical directional Tailwind classes, zero Astro.locals.runtime.env, and zero React imports', () => {
  const root = process.cwd();
  const srcDir = path.join(root, 'src');
  const exts = new Set(['.astro', '.tsx', '.ts', '.css', '.js', '.mjs']);

  function walk(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.isFile() && exts.has(path.extname(entry.name).toLowerCase())) out.push(full);
    }
    return out;
  }

  const stripComments = (source: string): string =>
    source
      .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/^\s*\/\/.*$/gm, '');

  const physicalTailwindRegex =
    /(?:^|[\s"'`:!(])(?:-?(?:ml|mr|pl|pr|left|right)-(?:[a-z0-9[\]./%-]+)|text-(?:left|right))(?=$|[\s"'`),;])/gi;
  const runtimeEnvRegex = /Astro\.locals\.runtime\.env\b/;
  const reactImportRegex =
    /(?:from\s+['"](?:react|react-dom)(?:\/[^'"]*)?['"]|require\(\s*['"](?:react|react-dom)(?:\/[^'"]*)?['"]\s*\)|import\(\s*['"](?:react|react-dom)(?:\/[^'"]*)?['"]\s*\))/i;

  const files = walk(srcDir);
  assert.ok(files.length > 0, 'Expected source files in src/');

  const physicalHits: string[] = [];
  const runtimeEnvHits: string[] = [];
  const reactHits: string[] = [];

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    const cleaned = stripComments(raw);
    const rel = path.relative(root, file);

    const lines = cleaned.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      physicalTailwindRegex.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = physicalTailwindRegex.exec(lines[i] ?? '')) !== null) {
        physicalHits.push(`${rel}:${i + 1} (${m[0].trim()})`);
      }
    }

    if (runtimeEnvRegex.test(cleaned)) {
      runtimeEnvHits.push(rel);
    }
    if (reactImportRegex.test(cleaned)) {
      reactHits.push(rel);
    }
  }

  assert.deepEqual(physicalHits, [], `Physical directional Tailwind classes found: ${physicalHits.join(', ')}`);
  assert.deepEqual(runtimeEnvHits, [], `Astro.locals.runtime.env found in: ${runtimeEnvHits.join(', ')}`);
  assert.deepEqual(reactHits, [], `React imports found in: ${reactHits.join(', ')}`);
});
