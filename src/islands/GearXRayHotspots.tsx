import { useState } from 'preact/hooks';
import type { Lang } from '../lib/types';

export interface GearXRayHotspotsProps {
  lang: Lang;
  imageUrl?: string;
}

interface HotspotItem {
  id: string;
  xPercent: number;
  yPercent: number;
  code: string;
  title: Record<Lang, string>;
  detail: Record<Lang, string>;
}

const HOTSPOTS: HotspotItem[] = [
  {
    id: 'ozone',
    xPercent: 22,
    yPercent: 68,
    code: '45°C',
    title: {
      tr: '45°C Ozon Hijyen',
      en: '45°C Ozone Hygiene',
      ru: 'Озоновая сушка 45°C',
      ar: 'تعقيم بالأوزون 45°C',
    },
    detail: {
      tr: 'Her kiralama sonrası aktif oksijen ve sıcak hava sterilizasyonu.',
      en: 'Active oxygen & warm airflow sterilization after every session.',
      ru: 'Стерилизация активным кислородом и тёплым воздухом после каждой выдачи.',
      ar: 'تعقيم بالأكسجين النشط والهواء الدافئ بعد كل استخدام.',
    },
  },
  {
    id: 'edge',
    xPercent: 40,
    yPercent: 42,
    code: '88°',
    title: {
      tr: 'Lazer Çelik Bileme',
      en: 'Laser Edge Tuning',
      ru: 'Лазерная заточка канта',
      ar: 'صقل الحواف بالليزر',
    },
    detail: {
      tr: 'Ejder’in sert sabah buzunda maksimum tutuş için 88° yan açı.',
      en: '88° side edge bevel for razor-sharp grip on morning corduroy.',
      ru: 'Угол канта 88° для максимального держания на жёстком утреннем склоне.',
      ar: 'زاوية 88° للثبات التام على الجليد الصباحي.',
    },
  },
  {
    id: 'titanium',
    xPercent: 56,
    yPercent: 58,
    code: 'Ti2',
    title: {
      tr: 'Titanyum Çekirdek',
      en: 'Titanium Core',
      ru: 'Титановый сердечник',
      ar: 'قلب تيتانيوم مزدوج',
    },
    detail: {
      tr: 'Yüksek hızda titreşimi sönümleyen çift katman titanal yapı.',
      en: 'Dual titanal laminate dampening high-speed chatter on steep runs.',
      ru: 'Двойной титанал гасит вибрации на высокой скорости.',
      ar: 'طبقة تيتانيوم مزدوجة لامتصاص الاهتزازات في المنحدرات.',
    },
  },
  {
    id: 'mips',
    xPercent: 72,
    yPercent: 28,
    code: 'MIPS',
    title: {
      tr: 'MIPS Koruma',
      en: 'MIPS Impact Shield',
      ru: 'Защита MIPS',
      ar: 'حماية MIPS للرأس',
    },
    detail: {
      tr: 'Dönme darbe kuvvetlerini azaltan çok yönlü kask güvenlik katmanı.',
      en: 'Multi-directional impact protection inside every certified helmet.',
      ru: 'Многонаправленная система защиты мозга в каждом шлеме.',
      ar: 'نظام حماية متعدد الاتجاهات في جميع الخوذ المعتمدة.',
    },
  },
  {
    id: 'wax',
    xPercent: 82,
    yPercent: 74,
    code: 'WAX',
    title: {
      tr: 'İnfrared Sıcak Wax',
      en: 'Infrared Hot Wax',
      ru: 'Горячий инфра-парафин',
      ar: 'تشميع حراري بالأشعة',
    },
    detail: {
      tr: '-15°C ile -2°C Palandöken kuru karına özel grafen wax uygulaması.',
      en: 'Cold-powder wax calibrated for -15°C to -2°C dry Anatolian snow.',
      ru: 'Низкотемпературный парафин для сухого снега от -15°C до -2°C.',
      ar: 'شمع مخصص للثلج الجاف في درجات حرارة تحت الصفر.',
    },
  },
];

const HEADER: Record<Lang, { kicker: string; title: string; hint: string }> = {
  tr: {
    kicker: 'EKİPMAN X-RAY · MİMARİ BAKIM',
    title: 'Her Ekipman Zirve Standartlarında Hazırlanır',
    hint: 'Teknik detayı görmek için + noktalarına dokunun',
  },
  en: {
    kicker: 'EQUIPMENT X-RAY · PRECISION PREP',
    title: 'Every Setup Tuned to Summit Tolerances',
    hint: 'Hover or tap any + node to inspect lab standards',
  },
  ru: {
    kicker: 'РЕНТГЕН СНАРЯЖЕНИЯ · ЛАБОРАТОРИЯ СЕРВИСА',
    title: 'Каждый комплект готовится по стандартам Кубка мира',
    hint: 'Нажмите или наведите на точки + для просмотра деталей',
  },
  ar: {
    kicker: 'فحص المعدات الدقيق · معايير القمة',
    title: 'كل طقم مجهز بأعلى دقة قبل النزول للمنحدر',
    hint: 'انقر على علامات + لاستعراض التفاصيل التقنية',
  },
};

export default function GearXRayHotspots({
  lang,
  imageUrl = '/images/editorial/gear-skis.jpg',
}: GearXRayHotspotsProps) {
  const [activeId, setActiveId] = useState<string>(HOTSPOTS[1]!.id);
  const h = HEADER[lang] ?? HEADER.tr;
  const active = HOTSPOTS.find((item) => item.id === activeId) ?? HOTSPOTS[0]!;

  return (
    <section
      data-sp-reveal
      class="sp-glass-card rounded-3xl border border-white/[0.08] bg-[#0D111A] p-6 sm:p-8 flex flex-col gap-6"
    >
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p class="font-mono text-[11px] font-semibold tracking-[0.2em] uppercase text-[#38BDF8]">
            {h.kicker}
          </p>
          <h2 class="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F6FA]">
            {h.title}
          </h2>
        </div>
        <p class="font-mono text-[11px] text-slate-400">{h.hint}</p>
      </div>

      <div class="relative aspect-[16/9] min-h-[220px] sm:min-h-[260px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#06080D]">
        <img
          src={imageUrl}
          alt={h.title}
          width="1600"
          height="900"
          loading="lazy"
          class="h-full w-full object-cover opacity-80"
        />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06080D]/90 via-[#06080D]/25 to-[#06080D]/40"
        />

        {HOTSPOTS.map((spot) => {
          const isActive = spot.id === active.id;
          return (
            <button
              key={spot.id}
              type="button"
              data-sp-frost-btn
              aria-label={spot.title[lang]}
              aria-pressed={isActive}
              onMouseEnter={() => setActiveId(spot.id)}
              onFocus={() => setActiveId(spot.id)}
              onClick={() => setActiveId(spot.id)}
              style={{ insetInlineStart: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
              class={`sp-snow-btn absolute -translate-x-1/2 -translate-y-1/2 h-9 w-9 rounded-full border flex items-center justify-center font-mono text-sm font-bold cursor-pointer transition-all duration-300 ${
                isActive
                  ? 'border-[#38BDF8] bg-[#38BDF8] text-[#06080D] scale-110 shadow-[0_0_24px_rgba(56,189,248,0.65)]'
                  : 'border-white/40 bg-[#06080D]/80 text-[#F4F6FA] hover:border-[#38BDF8] hover:scale-105'
              }`}
            >
              <span aria-hidden="true">+</span>
            </button>
          );
        })}

        {/* Frosted glass active callout card */}
        <div class="absolute bottom-3 inset-x-3 hidden rounded-2xl border border-[#38BDF8]/35 bg-[#06080D]/88 p-4 backdrop-blur-xl shadow-2xl sm:block sm:bottom-5 sm:start-5 sm:end-auto sm:max-w-sm">
          <div class="flex items-center gap-2.5">
            <span class="rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#38BDF8]">
              {active.code}
            </span>
            <h3 class="font-display text-sm sm:text-base font-bold text-[#F4F6FA]">
              {active.title[lang]}
            </h3>
          </div>
          <p class="mt-1.5 text-xs leading-relaxed text-slate-300">
            {active.detail[lang]}
          </p>
        </div>
      </div>

      <article class="rounded-2xl border border-[#38BDF8]/30 bg-[#06080D]/80 p-4 sm:hidden">
        <div class="flex items-center gap-2.5">
          <span class="rounded-md border border-[#38BDF8]/35 bg-[#38BDF8]/15 px-2 py-1 font-mono text-[10px] font-bold text-[#38BDF8]">{active.code}</span>
          <h3 class="font-display text-sm font-bold text-[#F4F6FA]">{active.title[lang]}</h3>
        </div>
        <p class="mt-2 text-xs leading-relaxed text-slate-300">{active.detail[lang]}</p>
      </article>

      {/* Quick pill selector for easy keyboard/mobile switching */}
      <div class="flex flex-wrap gap-2.5">
        {HOTSPOTS.map((spot) => {
          const isActive = spot.id === active.id;
          return (
            <button
              key={spot.id}
              type="button"
              data-sp-frost-btn
              onClick={() => setActiveId(spot.id)}
              class={`sp-snow-btn inline-flex min-h-11 items-center rounded-full border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-all ${
                isActive
                  ? 'border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#F4F6FA]'
                  : 'border-white/10 bg-[#06080D]/70 text-slate-400 hover:text-[#F4F6FA]'
              }`}
            >
              {spot.title[lang]}
            </button>
          );
        })}
      </div>
    </section>
  );
}
