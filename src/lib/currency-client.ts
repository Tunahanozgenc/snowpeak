import { useEffect, useState } from 'preact/hooks';
import {
  FALLBACK_CURRENCY_RATES,
  convertTryAmount,
  currencyDisclosure,
  formatCurrencyAmount,
  isCurrencyCode,
  sanitizeCurrencyRates,
  type CurrencyCode,
  type CurrencyRates,
} from './currency';
import type { Lang } from './types';

const STORAGE_KEY = 'snowpeak_currency_v1';
const EVENT_NAME = 'snowpeak:currency-change';
let inflightRatesPromise: Promise<CurrencyRates> | null = null;
let cachedRates: CurrencyRates | null = null;

function loadCurrencyRates(): Promise<CurrencyRates> {
  if (cachedRates) return Promise.resolve(cachedRates);
  if (inflightRatesPromise) return inflightRatesPromise;
  inflightRatesPromise = fetch('/api/rates', { credentials: 'same-origin' })
    .then(async (response) => {
      if (!response.ok) throw new Error('rates_unavailable');
      const data = (await response.json()) as { rates?: unknown };
      const clean = sanitizeCurrencyRates(data.rates);
      cachedRates = clean;
      return clean;
    })
    .finally(() => {
      inflightRatesPromise = null;
    });
  return inflightRatesPromise;
}

interface CurrencyEventDetail {
  currency: CurrencyCode;
  rates: CurrencyRates;
}

function localeFor(lang: Lang): string {
  return lang === 'ar' ? 'ar-u-nu-latn' : lang === 'ru' ? 'ru-RU' : lang === 'en' ? 'en-US' : 'tr-TR';
}

export function formatTryInCurrency(
  amount: number,
  lang: Lang,
  currency: CurrencyCode,
  rates: CurrencyRates
): string {
  return formatCurrencyAmount(
    convertTryAmount(amount, currency, rates),
    currency,
    localeFor(lang)
  );
}

function emitCurrencyChange(detail: CurrencyEventDetail): void {
  window.dispatchEvent(new CustomEvent<CurrencyEventDetail>(EVENT_NAME, { detail }));
  const locale = localeFor(document.documentElement.lang === 'en' || document.documentElement.lang === 'ru' || document.documentElement.lang === 'ar'
    ? document.documentElement.lang
    : 'tr');
  for (const element of document.querySelectorAll<HTMLElement>('[data-price-try]')) {
    const amount = Number(element.dataset.priceTry);
    if (!Number.isFinite(amount)) continue;
    element.textContent = formatCurrencyAmount(
      convertTryAmount(amount, detail.currency, detail.rates),
      detail.currency,
      locale
    );
    let parent = element.parentElement;
    let note: HTMLElement | null = null;
    for (let depth = 0; parent && depth < 4 && !note; depth += 1) {
      note = parent.querySelector<HTMLElement>('[data-fx-note]');
      parent = parent.parentElement;
    }
    if (note) {
      note.textContent = currencyDisclosure(
        document.documentElement.lang === 'en' || document.documentElement.lang === 'ru' || document.documentElement.lang === 'ar'
          ? document.documentElement.lang
          : 'tr'
      );
      note.hidden = detail.currency === 'TRY';
    }
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-currency-code]')) {
    element.textContent = detail.currency;
  }
}

function readSavedCurrency(fallback: CurrencyCode): CurrencyCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isCurrencyCode(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function useCurrency(lang: Lang) {
  const [currency, setCurrency] = useState<CurrencyCode>('TRY');
  const [rates, setRates] = useState<CurrencyRates>(FALLBACK_CURRENCY_RATES);

  useEffect(() => {
    const savedCurrency = readSavedCurrency('TRY');
    setCurrency(savedCurrency);

    let active = true;
    loadCurrencyRates()
      .then((freshRates) => {
        if (!active) return;
        setRates(freshRates);
        const selected = readSavedCurrency(savedCurrency);
        emitCurrencyChange({ currency: selected, rates: freshRates });
      })
      .catch(() => {
        if (!active) return;
        const selected = readSavedCurrency(savedCurrency);
        emitCurrencyChange({ currency: selected, rates: FALLBACK_CURRENCY_RATES });
      });

    const handleCurrencyChange = (event: Event) => {
      const detail = (event as CustomEvent<CurrencyEventDetail>).detail;
      if (!detail || !isCurrencyCode(detail.currency)) return;
      setCurrency(detail.currency);
      setRates(sanitizeCurrencyRates(detail.rates));
    };
    window.addEventListener(EVENT_NAME, handleCurrencyChange);
    return () => {
      active = false;
      window.removeEventListener(EVENT_NAME, handleCurrencyChange);
    };
  }, []);

  const selectCurrency = (next: CurrencyCode) => {
    setCurrency(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The current selection still applies for this page view.
    }
    emitCurrencyChange({ currency: next, rates });
  };

  return {
    currency,
    rates,
    selectCurrency,
    format: (amount: number) => formatTryInCurrency(amount, lang, currency, rates),
    note: currencyDisclosure(lang),
  };
}
