import test from 'node:test';
import assert from 'node:assert/strict';
import { UI_DICT } from '../../src/lib/i18n.ts';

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
