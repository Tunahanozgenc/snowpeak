import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FALLBACK_CURRENCY_RATES,
  convertTryAmount,
  formatCurrencyAmount,
  sanitizeCurrencyRates,
} from '../../src/lib/currency.ts';

test('sanitizeCurrencyRates keeps only valid positive rates and defaults missing currencies', () => {
  assert.deepEqual(
    sanitizeCurrencyRates({ USD: 0.03, EUR: -1, RUB: '2.8', TRY: 9 }),
    { TRY: 1, USD: 0.03, EUR: FALLBACK_CURRENCY_RATES.EUR, RUB: FALLBACK_CURRENCY_RATES.RUB }
  );
});

test('convertTryAmount applies the selected TRY-base exchange rate', () => {
  assert.equal(convertTryAmount(1000, 'USD', { TRY: 1, USD: 0.03, EUR: 0.029, RUB: 2.85 }), 30);
});

test('formatCurrencyAmount uses the selected currency symbol and precision', () => {
  assert.equal(formatCurrencyAmount(30.125, 'USD', 'en-US'), '$30.13');
  assert.equal(formatCurrencyAmount(2850, 'RUB', 'en-US'), '₽2,850');
});
