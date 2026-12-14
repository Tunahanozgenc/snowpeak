import type { Lang } from '../lib/types';
import { useCurrency } from '../lib/currency-client';
import type { CurrencyCode } from '../lib/currency';

export default function CurrencySelector({ lang }: { lang: Lang }) {
  const { currency, selectCurrency } = useCurrency(lang);
  const labels: Record<CurrencyCode, string> = {
    TRY: '₺ TRY',
    USD: '$ USD',
    EUR: '€ EUR',
    RUB: '₽ RUB',
  };

  return (
    <label class="inline-flex min-h-11 items-center rounded-xl border border-white/10 bg-[#0D111A] px-2">
      <span class="sr-only">
        {lang === 'tr' ? 'Para birimi' : lang === 'ru' ? 'Валюта' : lang === 'ar' ? 'العملة' : 'Currency'}
      </span>
      <select
        aria-label={lang === 'tr' ? 'Para birimi' : lang === 'ru' ? 'Валюта' : lang === 'ar' ? 'العملة' : 'Currency'}
        value={currency}
        onChange={(event) => {
          const value = (event.currentTarget as HTMLSelectElement).value;
          if (value === 'TRY' || value === 'USD' || value === 'EUR' || value === 'RUB') {
            selectCurrency(value);
          }
        }}
        class="max-w-[82px] cursor-pointer bg-transparent text-xs font-bold text-slate-200 outline-none"
      >
        {(['TRY', 'USD', 'EUR', 'RUB'] as const).map((code) => (
          <option value={code} class="bg-[#0D111A]">{labels[code]}</option>
        ))}
      </select>
    </label>
  );
}
