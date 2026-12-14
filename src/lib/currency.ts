import type { Lang } from './types';

export const CURRENCY_CODES = ['TRY', 'USD', 'EUR', 'RUB'] as const;
export type CurrencyCode = (typeof CURRENCY_CODES)[number];

export type CurrencyRates = Record<CurrencyCode, number>;

export const FALLBACK_CURRENCY_RATES: CurrencyRates = {
  TRY: 1,
  USD: 0.031,
  EUR: 0.029,
  RUB: 2.85,
};

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && CURRENCY_CODES.includes(value as CurrencyCode);
}

export function sanitizeCurrencyRates(raw: unknown): CurrencyRates {
  if (!raw || typeof raw !== 'object') return { ...FALLBACK_CURRENCY_RATES };
  const rates = raw as Record<string, unknown>;
  const result = { ...FALLBACK_CURRENCY_RATES };
  for (const code of CURRENCY_CODES) {
    const value = rates[code];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      result[code] = code === 'TRY' ? 1 : value;
    }
  }
  return result;
}

export function convertTryAmount(amount: number, currency: CurrencyCode, rates: CurrencyRates): number {
  if (!Number.isFinite(amount)) return 0;
  return amount * rates[currency];
}

export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode,
  locale: string
): string {
  const symbols: Record<CurrencyCode, string> = {
    TRY: '₺',
    USD: '$',
    EUR: '€',
    RUB: '₽',
  };
  const decimals = currency === 'TRY' || currency === 'RUB' ? 0 : 2;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(amount);
  return `${symbols[currency]}${formatted}`;
}

export function currencyDisclosure(lang: Lang): string {
  return lang === 'en'
    ? 'Approximate currency amount · Payment is collected in TRY in-store.'
    : lang === 'ru'
      ? 'Приблизительная сумма · Оплата в магазине принимается в TRY.'
      : lang === 'ar'
        ? 'مبلغ تقريبي · يتم الدفع في المتجر بالليرة التركية.'
        : 'Yaklaşık döviz tutarı · Ödeme dükkanda TL olarak alınır.';
}
