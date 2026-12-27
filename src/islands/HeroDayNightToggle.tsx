import { useState } from 'preact/hooks';
import type { Lang } from '../lib/types';

export interface HeroDayNightToggleProps {
  lang: Lang;
  dayImageUrl: string;
  nightImageUrl: string;
}

const LABELS: Record<Lang, { day: string; night: string; hours: string }> = {
  tr: { day: 'Gündüz', night: 'Gece Kayağı', hours: '16:00 – 20:00' },
  en: { day: 'Day', night: 'Night', hours: '16:00 – 20:00' },
  ru: { day: 'День', night: 'Ночь', hours: '16:00 – 20:00' },
  ar: { day: 'نهار', night: 'ليل', hours: '16:00 – 20:00' },
};

export default function HeroDayNightToggle({
  lang,
  dayImageUrl,
  nightImageUrl,
}: HeroDayNightToggleProps) {
  const [mode, setMode] = useState<'day' | 'night'>('day');
  const l = LABELS[lang] ?? LABELS.tr;

  const switchMode = (next: 'day' | 'night') => {
    setMode(next);
    const bgImg = document.querySelector<HTMLImageElement>('[data-sp-hero-bg]');
    const glow = document.querySelector<HTMLElement>('[data-sp-hero-night-glow]');
    if (bgImg) {
      bgImg.style.opacity = '0.25';
      window.setTimeout(() => {
        bgImg.src = next === 'night' ? nightImageUrl : dayImageUrl;
        bgImg.style.opacity = '0.88';
      }, 150);
    }
    if (glow) {
      glow.style.opacity = next === 'night' ? '1' : '0';
    }
    window.dispatchEvent(new CustomEvent('sp:mode-change', { detail: { mode: next } }));
  };

  return (
    <div class="inline-flex items-center gap-0.5 rounded-md border border-white/15 bg-[#0A0C0F]/90 p-0.5">
      <button
        type="button"
        aria-pressed={mode === 'day'}
        onClick={() => switchMode('day')}
        class={`inline-flex min-h-9 items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
          mode === 'day'
            ? 'bg-[#F4F6F8] text-[#0A0C0F]'
            : 'text-[#939CA8] hover:text-[#F4F6F8]'
        }`}
      >
        <span>{l.day}</span>
      </button>

      <button
        type="button"
        aria-pressed={mode === 'night'}
        onClick={() => switchMode('night')}
        class={`inline-flex min-h-9 items-center gap-1.5 rounded-[4px] px-3 py-1.5 font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
          mode === 'night'
            ? 'bg-[#F05A1A] text-[#0A0C0F]'
            : 'text-[#939CA8] hover:text-[#F4F6F8]'
        }`}
      >
        <span>{l.night}</span>
        <span class="hidden sm:inline opacity-80">{l.hours}</span>
      </button>
    </div>
  );
}
