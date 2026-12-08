import { useMemo, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import {
  calculateAlpineSizing,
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
    title: 'Boy, Kilo ve Seviyene Göre Ekipmanını Hesapla',
    discipline: 'Disiplin',
    ski: 'Kayak',
    snowboard: 'Snowboard',
    kids: 'Çocuk Seti',
    height: 'Boy (cm)',
    weight: 'Kilo (kg)',
    boot: 'Ayakkabı (EU)',
    skill: 'Seviye',
    beginner: 'Başlangıç',
    intermediate: 'Orta',
    advanced: 'İleri',
    days: 'Gün',
    group: 'Kişi',
    recSki: 'Önerilen Kayak Boyu',
    recBoard: 'Önerilen Board Boyu',
    recFlex: 'Bot Sertliği (Flex)',
    checklistTitle: 'Dükkana Gelmeden Hazırlık',
    checklist: [
      'Termal içlik & uzun kayak çorabı (pamuklu değil)',
      'Su geçirmez eldiven ve kar gözlüğü (yoksa dükkanda hazır)',
      '08:00–19:00 arası 2 dakikada sıfır bekleme teslim',
    ],
    ctaWizard: 'Bu Ölçülerle Paket Seç',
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
    boot: 'Boot Size (EU)',
    skill: 'Skill Level',
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
    days: 'Days',
    group: 'Riders',
    recSki: 'Recommended Ski',
    recBoard: 'Recommended Board',
    recFlex: 'Boot Flex Index',
    checklistTitle: 'Before You Arrive',
    checklist: [
      'Thermal base layer & tall technical ski socks',
      'Waterproof gloves & goggles (available in-shop)',
      '2-minute zero-queue pickup daily 08:00–19:00',
    ],
    ctaWizard: 'Select Package with Sizes',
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
    boot: 'Обувь (EU)',
    skill: 'Уровень',
    beginner: 'Новичок',
    intermediate: 'Средний',
    advanced: 'Продвинутый',
    days: 'Дней',
    group: 'Человек',
    recSki: 'Длина лыж',
    recBoard: 'Длина сноуборда',
    recFlex: 'Жёсткость ботинка',
    checklistTitle: 'Что взять с собой',
    checklist: [
      'Термобельё и высокие горнолыжные носки',
      'Непромокаемые перчатки и маска (есть в прокате)',
      'Выдача за 2 минуты без очереди с 08:00 до 19:00',
    ],
    ctaWizard: 'Выбрать пакет',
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
    boot: 'مقاس الحذاء (EU)',
    skill: 'المستوى',
    beginner: 'مبتدئ',
    intermediate: 'متوسط',
    advanced: 'متقدم',
    days: 'أيام',
    group: 'أشخاص',
    recSki: 'طول الزلاجات',
    recBoard: 'طول اللوح',
    recFlex: 'صلابة الحذاء',
    checklistTitle: 'قبل وصولك للمتجر',
    checklist: [
      'ملابس حرارية وجوارب تزلج طويلة',
      'قفازات مقاومة للماء ونظارة ثلج (متوفرة بالمتجر)',
      'استلام سريع خلال دقيقتين يومياً 08:00–19:00',
    ],
    ctaWizard: 'اختر الباقة بهذه المقاسات',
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

  const waDigits = normalizeWhatsAppPhone(shopWhatsapp);
  const waHref = useMemo(() => {
    if (!waDigits) return null;
    const text =
      lang === 'en'
        ? `Hello ${shopName}, sizing request: ${discipline.toUpperCase()}, ${heightCm}cm, ${weightKg}kg, EU ${bootEu}, skill: ${skill}, ${days} days, ${groupCount} person(s).`
        : lang === 'ru'
          ? `Здравствуйте, ${shopName}! Параметры подбора: ${discipline}, рост ${heightCm} см, вес ${weightKg} кг, обувь EU ${bootEu}, уровень: ${skill}, ${days} дн., ${groupCount} чел.`
          : lang === 'ar'
            ? `مرحباً ${shopName}، طلب مقاسات: ${discipline}، الطول ${heightCm} سم، الوزن ${weightKg} كجم، الحذاء EU ${bootEu}، ${days} أيام، ${groupCount} أشخاص.`
            : `Merhaba ${shopName}, beden hesaplama: ${discipline.toUpperCase()}, Boy ${heightCm} cm, Kilo ${weightKg} kg, Ayak EU ${bootEu}, Seviye: ${skill}, ${days} gün, ${groupCount} kişi.`;
    return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
  }, [waDigits, lang, shopName, discipline, heightCm, weightKg, bootEu, skill, days, groupCount]);

  const puff = (e: Event) => {
    const el = e.currentTarget as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    triggerSnowPuff({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 5 });
  };

  return (
    <div class="rounded-3xl border border-white/[0.08] bg-[#0D111A] p-6 sm:p-8 flex flex-col gap-6">
      <div class="flex flex-col gap-2">
        <span class="font-mono text-[11px] font-semibold tracking-[0.2em] uppercase text-[#38BDF8]">
          {c.badge}
        </span>
        <h2 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F6FA]">
          {c.title}
        </h2>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-7 flex flex-col gap-5">
          {/* Discipline */}
          <div class="flex flex-col gap-2">
            <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-slate-400">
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
                      ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                      : 'border-white/[0.08] bg-[#06080D] text-slate-400 hover:text-[#F4F6FA]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Numeric Inputs */}
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>{c.height}</span>
              <input
                type="number"
                min={110}
                max={210}
                value={heightCm}
                onInput={(e) => setHeightCm(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6FA] focus:border-[#38BDF8] focus:outline-none"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>{c.weight}</span>
              <input
                type="number"
                min={25}
                max={130}
                value={weightKg}
                onInput={(e) => setWeightKg(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6FA] focus:border-[#38BDF8] focus:outline-none"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>{c.boot}</span>
              <input
                type="number"
                min={28}
                max={48}
                value={bootEu}
                onInput={(e) => setBootEu(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6FA] focus:border-[#38BDF8] focus:outline-none"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>{c.group}</span>
              <input
                type="number"
                min={1}
                max={10}
                value={groupCount}
                onInput={(e) => setGroupCount(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm font-bold tabular-nums text-[#F4F6FA] focus:border-[#38BDF8] focus:outline-none"
              />
            </label>
          </div>

          {/* Skill & Duration */}
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="flex flex-col gap-2">
              <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-slate-400">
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
                        ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                        : 'border-white/[0.08] bg-[#06080D] text-slate-400 hover:text-[#F4F6FA]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <span class="font-mono text-[11px] tracking-[0.16em] uppercase text-slate-400">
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
                        ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                        : 'border-white/[0.08] bg-[#06080D] text-slate-400 hover:text-[#F4F6FA]'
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
        <div class="lg:col-span-5 rounded-2xl border border-[#38BDF8]/30 bg-[#06080D] p-5 sm:p-6 flex flex-col gap-5">
          <div class="grid grid-cols-2 gap-3">
            <div class="rounded-xl border border-white/[0.08] bg-[#0D111A] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {discipline === 'snowboard' ? c.recBoard : c.recSki}
              </div>
              <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#38BDF8]">
                {discipline === 'snowboard' ? result.boardLengthCm : result.skiLengthCm} cm
              </div>
            </div>
            <div class="rounded-xl border border-white/[0.08] bg-[#0D111A] p-3.5">
              <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {c.recFlex}
              </div>
              <div class="mt-1 font-display text-lg font-bold tabular-nums text-[#F4F6FA]">
                {result.bootFlex}
              </div>
            </div>
          </div>

          <div class="space-y-2 border-t border-white/[0.08] pt-4">
            <div class="font-mono text-[10px] tracking-[0.18em] uppercase text-slate-400">
              {c.checklistTitle}
            </div>
            <ul class="space-y-1.5 text-xs text-slate-300">
              {c.checklist.map((item) => (
                <li key={item} class="flex items-start gap-2">
                  <span class="mt-1 h-1.5 w-1.5 rounded-full bg-[#38BDF8] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            {wizardEnabled && (
              <SnowCapButton
                href={`/${lang}/paket?days=${days}`}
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
                class="inline-flex flex-1 items-center justify-center min-h-12 rounded-full border border-white/15 bg-[#0D111A] px-5 text-xs font-bold tracking-wider uppercase text-[#F4F6FA] hover:border-[#38BDF8]/60 sp-transition"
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
