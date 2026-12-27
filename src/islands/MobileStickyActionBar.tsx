import { useEffect, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import { useCurrency } from '../lib/currency-client';

interface Props {
  lang: Lang;
  startingPrice: number | null;
  href: string;
}

export default function MobileStickyActionBar({ lang, startingPrice, href }: Props) {
  const currency = useCurrency(lang);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hero = document.querySelector<HTMLElement>('[data-sp-hero]');
    const blockedTargets = Array.from(
      document.querySelectorAll<HTMLElement>('[data-sp-sticky-hide], #fitting-studio')
    );
    if (!hero || typeof IntersectionObserver === 'undefined') return;

    let heroVisible = true;
    const blocked = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === hero) heroVisible = entry.isIntersecting;
        else if (entry.isIntersecting) blocked.add(entry.target);
        else blocked.delete(entry.target);
      }
      setVisible(!heroVisible && blocked.size === 0);
    }, { threshold: 0.05 });

    observer.observe(hero);
    for (const target of blockedTargets) observer.observe(target);
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  const cta = lang === 'en'
    ? 'Reserve in 30 sec'
    : lang === 'ru'
      ? 'Бронь за 30 сек.'
      : lang === 'ar'
        ? 'احجز خلال 30 ثانية'
        : '30 Sn’de Ayırt';

  return (
    <aside class="fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-[#12161C]/95 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.35)] backdrop-blur-sm md:hidden">
      <div class="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div class="min-w-0">
          <span class="block text-[10px] text-[#939CA8]">{lang === 'tr' ? 'Başlangıç fiyatı' : lang === 'ru' ? 'Цена от' : lang === 'ar' ? 'السعر يبدأ من' : 'Starting at'}</span>
          <span class="font-display text-sm font-extrabold tabular-nums text-[#F4F6F8]">
            {startingPrice !== null ? currency.format(startingPrice) : 'WhatsApp'}
          </span>
        </div>
        <a
          href={href}
          class="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-cta)] px-4 text-xs font-extrabold text-[var(--color-cta-text)]"
        >{cta}</a>
      </div>
    </aside>
  );
}
