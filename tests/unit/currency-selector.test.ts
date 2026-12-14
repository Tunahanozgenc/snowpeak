import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(
  new URL('../../src/islands/CurrencySelector.tsx', import.meta.url),
  'utf8'
);

test('CurrencySelector uses a custom accessible listbox and mobile currency pills', () => {
  assert.doesNotMatch(source, /<select\b/);
  assert.match(source, /aria-haspopup="listbox"/);
  assert.match(source, /role="listbox"/);
  assert.match(source, /event\.key === 'Escape'/);
  assert.match(source, /variant === 'pills'/);
  for (const code of ['TRY', 'USD', 'EUR', 'RUB']) {
    assert.match(source, new RegExp(`code: '${code}'`));
  }
});
