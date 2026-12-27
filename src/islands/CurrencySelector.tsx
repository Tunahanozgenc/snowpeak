import { useEffect, useRef, useState } from 'preact/hooks';
import { useCurrency } from '../lib/currency-client';
import type { CurrencyCode } from '../lib/currency';
import type { Lang } from '../lib/types';

interface CurrencySelectorProps {
  lang: Lang;
  variant?: 'default' | 'pills';
}

const OPTIONS: ReadonlyArray<{ code: CurrencyCode; symbol: string; label: string }> = [
  { code: 'TRY', symbol: '₺', label: 'Türk Lirası' },
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'RUB', symbol: '₽', label: 'Рубль' },
];

export default function CurrencySelector({ lang, variant = 'default' }: CurrencySelectorProps) {
  const { currency, selectCurrency } = useCurrency(lang);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selected = OPTIONS.find((option) => option.code === currency) ?? OPTIONS[0]!;
  const currencyLabel = lang === 'tr'
    ? 'Para birimi'
    : lang === 'ru'
      ? 'Валюта'
      : lang === 'ar'
        ? 'العملة'
        : 'Currency';

  useEffect(() => {
    if (variant === 'pills') return;

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [variant]);

  const selectOption = (code: CurrencyCode) => {
    selectCurrency(code);
    setOpen(false);
    triggerRef.current?.focus();
  };

  if (variant === 'pills') {
    return (
      <div
        role="group"
        aria-label={currencyLabel}
        class="grid min-w-0 grid-cols-2 gap-2"
      >
        {OPTIONS.map((option) => (
          <button
            type="button"
            aria-pressed={option.code === currency}
            aria-label={`${option.symbol} ${option.code} · ${option.label}`}
            onClick={() => selectOption(option.code)}
            class={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold sp-transition ${
              option.code === currency
                ? 'border-[#F05A1A]/65 bg-[#F05A1A]/15 text-[#F05A1A]'
                : 'border-white/10 bg-[#12161C]/90 text-[#C4CCD6] hover:border-[#F05A1A]/45'
            }`}
          >
            <span>{option.symbol}</span>
            <span>{option.code}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div ref={rootRef} class="relative shrink-0" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${currencyLabel}: ${selected.label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="sp-currency-options"
        onClick={() => setOpen((value) => !value)}
        class="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-[#12161C]/90 px-3 text-xs font-bold tracking-wider text-[#F4F6F8] hover:border-[#F05A1A]/60 sp-transition"
      >
        <span class="font-display text-sm text-[#F05A1A]">{selected.symbol}</span>
        <span>{selected.code}</span>
        <svg aria-hidden="true" viewBox="0 0 16 16" class="h-3.5 w-3.5 text-[#939CA8]">
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          ref={listRef}
          id="sp-currency-options"
          role="listbox"
          aria-label={currencyLabel}
          onKeyDown={(event) => {
            const options = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []);
            const currentIndex = options.indexOf(document.activeElement as HTMLButtonElement);
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const delta = event.key === 'ArrowDown' ? 1 : -1;
              options[(currentIndex + delta + options.length) % options.length]?.focus();
            } else if (event.key === 'Enter' && document.activeElement instanceof HTMLButtonElement) {
              document.activeElement.click();
            }
          }}
          class="absolute end-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-white/15 bg-[#12161C]/95 p-1.5 shadow-2xl backdrop-blur-sm"
        >
          {OPTIONS.map((option) => {
            const active = option.code === currency;
            return (
              <button
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => selectOption(option.code)}
                class={`flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-start text-xs font-semibold sp-transition ${
                  active
                    ? 'bg-[#F05A1A]/15 text-[#F05A1A]'
                    : 'text-[#C4CCD6] hover:bg-white/[0.06] hover:text-[#F4F6F8]'
                }`}
              >
                <span class="flex min-w-0 items-center gap-2.5">
                  <span class="w-5 shrink-0 text-center font-display text-sm">{option.symbol}</span>
                  <span class="min-w-0 whitespace-normal break-words leading-snug">{option.code} · {option.label}</span>
                </span>
                {active && (
                  <svg aria-hidden="true" viewBox="0 0 16 16" class="h-4 w-4 shrink-0">
                    <path d="m3 8 3.2 3.2L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
