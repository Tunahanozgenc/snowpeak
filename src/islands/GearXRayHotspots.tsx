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

const HEADER: Record<Lang, { title: string; hint: string }> = {
  tr: {
    title: 'Her Ekipman Zirve Standartlarında Hazırlanır',
    hint: 'Teknik detayı görmek için + noktalarına dokunun',
  },
  en: {
    title: 'Every Setup Tuned to Summit Tolerances',
    hint: 'Tap any + pin to inspect workshop standards',
  },
  ru: {
    title: 'Каждый комплект готовится по стандартам Кубка мира',
    hint: 'Нажмите на точки + для просмотра деталей',
  },
  ar: {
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
      class="rounded-xl border border-[#262E38] bg-[#12161C] p-6 sm:p-8 flex flex-col gap-6"
    >
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F6F8]">
            {h.title}
          </h2>
        </div>
        <p class="text-xs text-[#939CA8]">{h.hint}</p>
      </div>

      <div class="relative aspect-[16/9] min-h-[240px] sm:min-h-[300px] w-full overflow-hidden rounded-lg border border-white/10 bg-[#0A0C0F]">
        <img
          src={imageUrl}
          alt={h.title}
          width="1600"
          height="900"
          loading="lazy"
          class="h-full w-full object-cover opacity-85"
        />
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0C0F]/85 via-transparent to-[#0A0C0F]/25"
        />

        {HOTSPOTS.map((spot) => {
          const isActive = spot.id === active.id;
          return (
            <button
              key={spot.id}
              type="button"
              aria-label={spot.title[lang]}
              aria-pressed={isActive}
              onMouseEnter={() => setActiveId(spot.id)}
              onFocus={() => setActiveId(spot.id)}
              onClick={() => setActiveId(spot.id)}
              style={{ insetInlineStart: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
              class={`absolute z-10 -translate-x-1/2 -translate-y-1/2 h-10 w-10 rounded-full border-2 flex items-center justify-center font-mono text-base font-bold cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F05A1A] ${
                isActive
                  ? 'border-[#F05A1A] bg-[#F05A1A] text-[#0A0C0F]'
                  : 'border-[#F4F6F8]/80 bg-[#0A0C0F]/85 text-[#F4F6F8] hover:border-[#F05A1A] hover:text-[#F05A1A]'
              }`}
            >
              <span aria-hidden="true" class="leading-none">+</span>
            </button>
          );
        })}

        {/* Active technical spec callout */}
        <div class="absolute bottom-3 inset-x-3 hidden rounded-lg border border-white/15 bg-[#0A0C0F]/92 p-4 sm:block sm:bottom-5 sm:start-5 sm:end-auto sm:max-w-sm">
          <div class="flex items-center gap-2.5">
            <span class="rounded-[4px] bg-[#F05A1A] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0A0C0F]">
              {active.code}
            </span>
            <h3 class="font-display text-sm sm:text-base font-bold text-[#F4F6F8]">
              {active.title[lang]}
            </h3>
          </div>
          <p class="mt-1.5 text-xs leading-relaxed text-[#C4CCD6]">
            {active.detail[lang]}
          </p>
        </div>
      </div>

      <article class="rounded-lg border border-[#262E38] bg-[#0A0C0F] p-4 sm:hidden">
        <div class="flex items-center gap-2.5">
          <span class="rounded-[4px] bg-[#F05A1A] px-2 py-0.5 font-mono text-[11px] font-bold text-[#0A0C0F]">{active.code}</span>
          <h3 class="font-display text-sm font-bold text-[#F4F6F8]">{active.title[lang]}</h3>
        </div>
        <p class="mt-2 text-xs leading-relaxed text-[#C4CCD6]">{active.detail[lang]}</p>
      </article>

      <div class="flex flex-wrap gap-2">
        {HOTSPOTS.map((spot) => {
          const isActive = spot.id === active.id;
          return (
            <button
              key={spot.id}
              type="button"
              onClick={() => setActiveId(spot.id)}
              aria-pressed={isActive}
              class={`inline-flex min-h-10 items-center rounded-md border px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                isActive
                  ? 'border-[#F05A1A] bg-[#F05A1A] text-[#0A0C0F]'
                  : 'border-[#262E38] bg-[#0A0C0F] text-[#939CA8] hover:border-white/25 hover:text-[#F4F6F8]'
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
