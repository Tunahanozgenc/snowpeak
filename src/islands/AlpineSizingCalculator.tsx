import { useMemo, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import {
  calculateAlpineSizing,
  getLocalizedBootFlex,
  HELMET_SIZES,
  type AlpineDiscipline,
  type AlpineSkillLevel,
} from '../lib/sizing';
import { triggerSnowPuff } from '../lib/snowPhysics';
import { normalizeWhatsAppPhone } from '../lib/whatsapp';
import SnowCapButton from './ui/SnowCapButton';

export interface AlpineSizingCalculatorProps {
  lang: Lang;
  shopName: string;
  shopWhatsapp?: string | null;
  wizardEnabled: boolean;
}

const LABELS = {
  tr: {
    badge: 'AKILLI BEDEN & HAZIRLIK REHBERİ',
    title: 'Boy, Kilo ve Baş Ölçüne Göre Ekipmanını Hesapla',
    discipline: 'Disiplin',
    ski: 'Kayak',
    snowboard: 'Snowboard',
    kids: 'Çocuk Seti',
    height: 'Boy (cm)',
    weight: 'Kilo (kg)',
    boot: 'Bot (EU / MP)',
    helmet: 'Kask Baş Çevresi',
    helmetTip: 'Kaşların 2 cm üzerinden mezurayla ölçün',
    skill: 'Seviye',
    beginner: 'Başlangıç',
    intermediate: 'Orta',
    advanced: 'İleri',
    days: 'Gün',
    group: 'Kişi',
    recSki: 'Önerilen Kayak Boyu',
    recBoard: 'Önerilen Board Boyu',
    recFlex: 'Bot Sertliği (Flex)',
    wideAlert: '44 EU+ Ayak: Wide (Geniş) Board önerilir',
    checklistTitle: 'Dükkana Gelmeden Hazırlık',
    checklist: [
      'Termal içlik & uzun teknik kayak çorabı (pamuklu değil)',
      'S1/S2 Sis veya S3 Güneşli Zirve gözlüğü (dükkanda mevcut)',
      '08:00–19:00 arası 2 dakikada sıfır bekleme teslim',
    ],
    ctaWizard: 'Bu Kurulumla Rezervasyon Yap',
    ctaWa: 'WhatsApp ile Ölçüyü Gönder',
  },
  en: {
    badge: 'SMART SIZING & PREPARATION GUIDE',
    title: 'Calculate Your Exact Ski & Board Setup',
    discipline: 'Discipline',
    ski: 'Alpine Ski',
    snowboard: 'Snowboard',
    kids: 'Kids Set',
    height: 'Height (cm)',
    weight: 'Weight (kg)',
    boot: 'Boot (EU / MP)',
    helmet: 'Helmet Circumference',
    helmetTip: 'Measure around head 2 cm above eyebrows',
    skill: 'Skill Level',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    days: 'Days',
    group: 'Riders',
    recSki: 'Recommended Ski',
    recBoard: 'Recommended Board',
    recFlex: 'Boot Flex Index',
    wideAlert: 'EU 44+ Boot: Wide Snowboard recommended',
    checklistTitle: 'Before You Arrive',
    checklist: [
      'Thermal base layer & tall technical ski socks',
      'S1/S2 Fog or S3 Sun goggles (available in-shop)',
      '2-minute zero-queue pickup daily 08:00–19:00',
    ],
    ctaWizard: 'Reserve with This Setup',
    ctaWa: 'Send Sizing via WhatsApp',
  },
  ru: {
    badge: 'УМНЫЙ ПОДБОР РАЗМЕРА И ПОДГОТОВКА',
    title: 'Рассчитайте точный размер снаряжения',
    discipline: 'Дисциплина',
    ski: 'Горные лыжи',
    snowboard: 'Сноуборд',
    kids: 'Детский сет',
    height: 'Рост (см)',
    weight: 'Вес (кг)',
    boot: 'Ботинки (EU / MP)',
    helmet: 'Размер шлема',
    helmetTip: 'Измерьте окружность на 2 см выше бровей',
    skill: 'Уровень',
    beginner: 'Новичок',
    intermediate: 'Средний',
    advanced: 'Продвинутый',
    days: 'Дней',
    group: 'Человек',
    recSki: 'Длина лыж',
    recBoard: 'Длина сноуборда',
    recFlex: 'Жёсткость ботинка',
    wideAlert: 'EU 44+: рекомендуется доска Wide',
    checklistTitle: 'Что взять с собой',
    checklist: [
      'Термобельё и высокие горнолыжные носки',
      'Маска S1/S2 или S3 (доступна в прокате)',
      'Выдача за 2 минуты без очереди с 08:00 до 19:00',
    ],
    ctaWizard: 'Забронировать этот сет',
    ctaWa: 'Отправить параметры в WhatsApp',
  },
  ar: {
    badge: 'دليل المقاسات الذكي والاستعداد',
    title: 'احسب مقاس معدات التزلج الدقيق',
    discipline: 'النوع',
    ski: 'تزلج ألبي',
    snowboard: 'سنوبورد',
    kids: 'طقم أطفال',
    height: 'الطول (سم)',
    weight: 'الوزن (كجم)',
    boot: 'الحذاء (EU / MP)',
    helmet: 'مقاس الخوذة',
    helmetTip: 'قس محيط الرأس فوق الحاجبين بـ 2 سم',
    skill: 'المستوى',
    beginner: 'مبتدئ',
    intermediate: 'متوسط',
    advanced: 'متقدم',
    days: 'أيام',
    group: 'أشخاص',
    recSki: 'طول الزلاجات',
    recBoard: 'طول اللوح',
    recFlex: 'صلابة الحذاء',
    wideAlert: 'مقاس 44+: يُنصح بلوح Wide',
    checklistTitle: 'قبل وصولك للمتجر',
    checklist: [
      'ملابس حرارية وجوارب تزلج طويلة',
      'نظارة S1/S2 أو S3 متوفرة بالمتجر',
      'استلام سريع خلال دقيقتين يومياً 08:00–19:00',
    ],
    ctaWizard: 'احجز بهذه المقاسات',
    ctaWa: 'أرسل المقاسات عبر واتساب',
  },
} as const;

export default function AlpineSizingCalculator({
  lang,
  shopName,
  shopWhatsapp,
  wizardEnabled,
}: AlpineSizingCalculatorProps) {
  const c = LABELS[lang] ?? LABELS.tr;
  const [discipline, setDiscipline] = useState<AlpineDiscipline>('ski');
  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(72);
  const [bootEu, setBootEu] = useState(42);
  const [helmetCode, setHelmetCode] = useState<string>('M');
  const [skill, setSkill] = useState<AlpineSkillLevel>('intermediate');
  const [days, setDays] = useState(3);
  const [groupCount, setGroupCount] = useState(1);

  const result = useMemo(
    () =>
      calculateAlpineSizing({
        heightCm,
        weightKg,
        bootEu,
        skill,
        discipline,
      }),
    [heightCm, weightKg, bootEu, skill, discipline]
  );

  const helmetLabel =
    HELMET_SIZES.find((h) => h.code === helmetCode)?.label ?? result.recommendedHelmetLabel;

  const wizardHref = `/${lang}/paket?days=${days}&height=${heightCm}&weight=${weightKg}&boot=${bootEu}&helmet=${encodeURIComponent(
    helmetCode
  )}&skill=${skill}&discipline=${discipline}`;

  const waDigits = normalizeWhatsAppPhone(shopWhatsapp);
  const waHref = useMemo(() => {
    if (!waDigits) return null;
    const text =
      lang === 'en'
        ? `Hello ${shopName}, sizing: ${discipline.toUpperCase()}, ${heightCm}cm, ${weightKg}kg, Boot ${bootEu} EU (${result.mondoPoint} MP), Helmet ${helmetLabel}, Skill: ${skill}, ${days} days, ${groupCount} rider(s).`
        : lang === 'ru'
          ? `Здравствуйте, ${shopName}! Подбор: ${discipline}, ${heightCm} см, ${weightKg} кг, ботинки ${bootEu} EU (${result.mondoPoint} MP), шлем ${helmetLabel}, ${days} дн., ${groupCount} чел.`
          : lang === 'ar'
            ? `مرحباً ${shopName}، المقاسات: ${discipline}، ${heightCm} سم، ${weightKg} كجم، حذاء ${bootEu} EU، خوذة ${helmetLabel}، ${days} أيام، ${groupCount} أشخاص.`
            : `Merhaba ${shopName}, beden hesabı: ${discipline.toUpperCase()}, Boy ${heightCm} cm, Kilo ${weightKg} kg, Bot ${bootEu} EU (${result.mondoPoint} MP), Kask ${helmetLabel}, Seviye: ${skill}, ${days} gün, ${groupCount} kişi.`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
  }, [waDigits, lang, shopName, discipline, heightCm, weightKg, bootEu, result.mondoPoint, helmetLabel, skill, days, groupCount]);

  const puff = (e: Event) => {
    const el = e.currentTarget as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    triggerSnowPuff({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 5 });
  };

  return (
    <div class="rounded-3xl border border-white/[0.08] bg-[#12161C] p-6 sm:p-8 flex flex-col gap-6">
      <div class="flex flex-col gap-2">
        <span class="font-mono text-[11px] font-semibold tracking-[0.2em] uppercase text-[#F05A1A]">
          {c.badge}
        </span>
        <h2 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F6F8]">
          {c.title}
        </h2>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-7 flex flex-col gap-5">
          <div class="flex flex-col gap-2">
            <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-[#939CA8]">
              {c.discipline}
            </span>
            <div class="grid grid-cols-3 gap-2">
              {(
                [
                  ['ski', c.ski],
                  ['snowboard', c.snowboard],
                  ['kids', c.kids],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={(e) => {
                    setDiscipline(key);
                    puff(e);
                  }}
                  class={`min-h-11 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    discipline === key
                      ? 'border-[#F05A1A]/70 bg-[#F05A1A]/15 text-[#F4F6F8]'
                      : 'border-white/[0.08] bg-[#0A0C0F] text-[#939CA8] hover:text-[#F4F6F8]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label class="flex flex-col gap-1.5 text-xs text-[#939CA8]">
              <span>{c.height}</span>
              <input
                type="number"
                min={110}
                max={210}
                value={heightCm}
                onInput={(e) => setHeightCm(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#0A0C0F] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6F8] focus:border-[#F05A1A] focus:outline-none"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-[#939CA8]">
              <span>{c.weight}</span>
              <input
                type="number"
                min={25}
                max={130}
                value={weightKg}
                onInput={(e) => setWeightKg(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#0A0C0F] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6F8] focus:border-[#F05A1A] focus:outline-none"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-[#939CA8]">
              <span>{c.boot}</span>
              <select
                value={bootEu}
                onChange={(e) => setBootEu(Number((e.currentTarget as HTMLSelectElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#0A0C0F] px-2.5 font-mono text-xs font-bold tabular-nums text-[#F4F6F8] focus:border-[#F05A1A] focus:outline-none"
              >
                {Array.from({ length: 23 }, (_, i) => 26 + i).map((eu) => {
                  const mp = Math.round((16.5 + (eu - 26) * 0.65) * 2) / 2;
                  return (
                    <option key={eu} value={eu}>
                      {eu} EU / {mp} MP
                    </option>
                  );
                })}
              </select>
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-[#939CA8]">
              <span>{c.group}</span>
              <input
                type="number"
                min={1}
                max={6}
                value={groupCount}
                onInput={(e) => setGroupCount(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#0A0C0F] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6F8] focus:border-[#F05A1A] focus:outline-none"
              />
            </label>
          </div>

          {/* Helmet circumference selector with inline measurement tooltip */}
          <div class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-[#939CA8]">
                {c.helmet}
              </span>
              <span class="text-[11px] text-[#939CA8]" title={c.helmetTip}>
                ⓘ {c.helmetTip}
              </span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {HELMET_SIZES.map((h) => (
                <button
                  key={h.code}
                  type="button"
                  onClick={(e) => {
                    setHelmetCode(h.code);
                    puff(e);
                  }}
                  class={`min-h-10 rounded-xl border px-2 text-[11px] font-bold tabular-nums cursor-pointer ${
                    helmetCode === h.code
                      ? 'border-[#F05A1A]/70 bg-[#F05A1A]/15 text-[#F4F6F8]'
                      : 'border-white/[0.08] bg-[#0A0C0F] text-[#939CA8] hover:text-[#F4F6F8]'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-2">
              <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-[#939CA8]">
                {c.skill}
              </span>
              <div class="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['beginner', c.beginner],
                    ['intermediate', c.intermediate],
                    ['advanced', c.advanced],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={(e) => {
                      setSkill(key);
                      puff(e);
                    }}
                    class={`min-h-10 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                      skill === key
                        ? 'border-[#F05A1A]/70 bg-[#F05A1A]/15 text-[#F4F6F8]'
                        : 'border-white/[0.08] bg-[#0A0C0F] text-[#939CA8] hover:text-[#F4F6F8]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-[#939CA8]">
                {c.days}
              </span>
              <div class="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 5, 7].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={(e) => {
                      setDays(d);
                      puff(e);
                    }}
                    class={`min-h-10 rounded-xl border font-mono text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                      days === d
                        ? 'border-[#F05A1A]/70 bg-[#F05A1A]/15 text-[#F4F6F8]'
                        : 'border-white/[0.08] bg-[#0A0C0F] text-[#939CA8] hover:text-[#F4F6F8]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Recommended Gear Telemetry Box */}
        <div class="lg:col-span-5 rounded-2xl border border-[#F05A1A]/40 bg-[#0A0C0F] p-5 sm:p-6 flex flex-col gap-4">
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl border border-white/[0.08] bg-[#12161C] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#939CA8]">
                {discipline === 'snowboard' ? c.recBoard : c.recSki}
              </div>
              <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F05A1A]">
                {discipline === 'snowboard' ? result.boardLengthCm : result.skiLengthCm}
                {discipline === 'snowboard' && result.wideBoardAlert ? 'W' : ''} cm
              </div>
            </div>
            <div class="rounded-xl border border-white/[0.08] bg-[#12161C] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-[#939CA8]">
                {c.recFlex}
              </div>
              <div class="mt-1 font-display text-sm sm:text-base font-bold tabular-nums text-[#F4F6F8]">
                {getLocalizedBootFlex(skill, discipline, result.wideBoardAlert, lang)}
              </div>
              <div class="font-mono text-[10px] text-[#939CA8]">
                {bootEu} EU / {result.mondoPoint} MP
              </div>
            </div>
          </div>

          {result.wideBoardAlert && (
            <div class="rounded-xl border border-amber-400/35 bg-amber-950/30 px-3 py-2 text-xs font-semibold text-amber-200">
              {c.wideAlert}
            </div>
          )}

          <div class="space-y-2 border-t border-white/[0.08] pt-4">
            <div class="font-mono text-[10px] tracking-[0.18em] uppercase text-[#939CA8]">
              {c.checklistTitle}
            </div>
            <ul class="space-y-1.5 text-xs text-[#C4CCD6]">
              {c.checklist.map((item) => (
                <li key={item} class="flex items-start gap-2">
                  <span class="mt-1 h-1.5 w-1.5 rounded-full bg-[#F05A1A] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            {wizardEnabled && (
              <SnowCapButton
                href={wizardHref}
                variant="primary"
                icon="ski"
                label={c.ctaWizard}
                className="flex-1"
              />
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex flex-1 items-center justify-center min-h-12 rounded-full border border-white/15 bg-[#12161C] px-5 text-xs font-bold tracking-wider uppercase text-[#F4F6F8] hover:border-[#F05A1A]/65 sp-transition"
              >
                {c.ctaWa}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
