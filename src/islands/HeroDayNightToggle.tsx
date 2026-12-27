import { useState } from 'preact/hooks';
import type { Lang } from '../lib/types';

export interface HeroDayNightToggleProps {
  lang: Lang;
  dayImageUrl: string;
  nightImageUrl: string;
}

const LABELS: Record<Lang, { day: string; night: string; hours: string }> = {
  tr: { day: 'Gündüz Zirve', night: 'Gece Kayağı', hours: '16:00 – 20:00' },
  en: { day: 'Day Summit', night: 'Night Skiing', hours: '16:00 – 20:00' },
  ru: { day: 'Днём на пике', night: 'Ночное катание', hours: '16:00 – 20:00' },
  ar: { day: 'قمة النهار', night: 'تزلج ليلي', hours: '16:00 – 20:00' },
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
        bgImg.style.opacity = '0.82';
      }, 150);
    }
    if (glow) {
      glow.style.opacity = next === 'night' ? '1' : '0';
    }
    window.dispatchEvent(new CustomEvent('sp:mode-change', { detail: { mode: next } }));
  };

  return (
    <div class="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#06080D]/80 p-1 backdrop-blur-xl">
      <button
        type="button"
        data-sp-frost-btn
        aria-pressed={mode === 'day'}
        onClick={() => switchMode('day')}
        class={`sp-snow-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-[0.12em] uppercase cursor-pointer transition-all ${
          mode === 'day'
            ? 'bg-[#F4F6FA] text-[#06080D] shadow-sm'
            : 'text-slate-300 hover:text-[#F4F6FA]'
        }`}
      >
        <span aria-hidden="true">☀</span>
        <span>{l.day}</span>
      </button>

      <button
        type="button"
        data-sp-frost-btn
        aria-pressed={mode === 'night'}
        onClick={() => switchMode('night')}
        class={`sp-snow-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-[0.12em] uppercase cursor-pointer transition-all ${
          mode === 'night'
            ? 'bg-[#38BDF8] text-[#06080D] shadow-[0_0_20px_rgba(56,189,248,0.45)]'
            : 'text-slate-300 hover:text-[#F4F6FA]'
        }`}
      >
        <span aria-hidden="true">☾</span>
        <span>{l.night}</span>
        <span class="hidden sm:inline opacity-75">· {l.hours}</span>
      </button>
    </div>
  );
}
