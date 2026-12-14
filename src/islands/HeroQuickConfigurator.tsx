import { useMemo, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import { formatNumber, t } from '../lib/i18n';
import { useCurrency } from '../lib/currency-client';
import { calculateAlpineSizing, type AlpineSkillLevel } from '../lib/sizing';
import Icon from './Icon';

export interface ConfiguratorProduct {
  id: string;
  title: string;
  priceDaily: number | null;
  imageUrl: string;
}

export interface ConfiguratorVariant {
  id: string;
  productId: string;
  sizeLabel: string;
  stockCount: number;
}

interface HeroQuickConfiguratorProps {
  lang: Lang;
  products: ConfiguratorProduct[];
  variants: ConfiguratorVariant[];
  showPrices: boolean;
  wizardEnabled: boolean;
}

function recommendVariantForHeight(
  heightCm: number,
  productVariants: ConfiguratorVariant[]
): ConfiguratorVariant | undefined {
  const inStock = productVariants.filter((v) => v.stockCount > 0);
  if (inStock.length === 0) return undefined;

  const numericVariants = inStock
    .map((v) => {
      const m = v.sizeLabel.match(/(\d{2,3})/);
      return m ? { variant: v, cm: Number.parseInt(m[1]!, 10) } : null;
    })
    .filter((x): x is { variant: ConfiguratorVariant; cm: number } => Boolean(x));

  if (numericVariants.length > 0) {
    const targetCm = Math.max(135, Math.min(185, heightCm - 15));
    numericVariants.sort(
      (a, b) => Math.abs(a.cm - targetCm) - Math.abs(b.cm - targetCm)
    );
    return numericVariants[0]?.variant;
  }

  return inStock[0];
}

export default function HeroQuickConfigurator({
  lang,
  products,
  variants,
  showPrices,
  wizardEnabled,
}: HeroQuickConfiguratorProps) {
  const dict = t(lang);
  const currency = useCurrency(lang);
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id ?? '');
  const [heightCm, setHeightCm] = useState<number>(175);
  const [weightKg, setWeightKg] = useState<number>(72);
  const [bootEu, setBootEu] = useState<number>(42);
  const [skill, setSkill] = useState<AlpineSkillLevel>('intermediate');
  const [days, setDays] = useState<number>(2);
  const [manualVariantId, setManualVariantId] = useState<string>('');

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0],
    [products, selectedProductId]
  );

  const productVariants = useMemo(
    () =>
      selectedProduct
        ? variants.filter((v) => v.productId === selectedProduct.id)
        : [],
    [variants, selectedProduct]
  );

  const recommendedVariant = useMemo(
    () => recommendVariantForHeight(heightCm, productVariants),
    [heightCm, productVariants]
  );

  const activeVariantId = useMemo(() => {
    if (
      manualVariantId &&
      productVariants.some((v) => v.id === manualVariantId && v.stockCount > 0)
    ) {
      return manualVariantId;
    }
    return recommendedVariant?.id ?? '';
  }, [manualVariantId, productVariants, recommendedVariant]);

  const activeVariant = useMemo(
    () => productVariants.find((v) => v.id === activeVariantId),
    [productVariants, activeVariantId]
  );

  if (!selectedProduct) return null;

  const isSnowboard = /snowboard|burton|сноуборд|سنوبورد/i.test(selectedProduct.title);
  const discipline = isSnowboard
    ? 'snowboard'
    : /kid|child|junior|çocuk|детск|أطفال/i.test(selectedProduct.title)
      ? 'kids'
      : 'ski';
  const recommendedSetup = calculateAlpineSizing({ heightCm, weightKg, bootEu, skill, discipline });
  const equipmentLength = isSnowboard
    ? recommendedSetup.boardLengthCm
    : recommendedSetup.skiLengthCm;
  const skillLabels: Record<AlpineSkillLevel, string> = lang === 'en'
    ? { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }
    : lang === 'ru'
      ? { beginner: 'Начальный', intermediate: 'Средний', advanced: 'Продвинутый' }
      : lang === 'ar'
        ? { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }
        : { beginner: 'Başlangıç', intermediate: 'Orta', advanced: 'İleri' };
  const fieldLabels = lang === 'en'
    ? { weight: 'Weight', boot: 'Boot EU', skill: 'Level', days: 'Days' }
    : lang === 'ru'
      ? { weight: 'Вес', boot: 'Размер EU', skill: 'Уровень', days: 'Дни' }
      : lang === 'ar'
        ? { weight: 'الوزن', boot: 'مقاس EU', skill: 'المستوى', days: 'الأيام' }
        : { weight: 'Kilo', boot: 'Ayak no', skill: 'Seviye', days: 'Gün' };
  const setupTitle = lang === 'en'
    ? 'Workshop Prep Slip'
    : lang === 'ru'
      ? 'Лист подготовки'
      : lang === 'ar'
        ? 'ملخص تجهيز المعدات'
        : 'Atölye Hazırlık Fişi';
  const dinNote = lang === 'en'
    ? 'Final binding and DIN adjustment are performed by our technician at pickup.'
    : lang === 'ru'
      ? 'Окончательную настройку креплений и DIN выполняет техник при выдаче.'
      : lang === 'ar'
        ? 'يقوم الفني بضبط الربط وDIN النهائي عند الاستلام.'
        : 'Son bağlama ve DIN ayarı teslimatta teknisyenimiz tarafından yapılır.';
  const dinBase = weightKg < 50 ? 2 : weightKg < 60 ? 3 : weightKg < 70 ? 4 : weightKg < 80 ? 5 : weightKg < 90 ? 6 : weightKg < 100 ? 7 : 8;
  const dinLow = Math.max(1, dinBase + (skill === 'beginner' ? -1 : skill === 'advanced' ? 1 : 0));
  const dinHigh = Math.min(12, dinLow + 2);
  const comparisonLength = Math.max(0, Math.min(100, (equipmentLength / heightCm) * 100));

  const total =
    showPrices && selectedProduct.priceDaily !== null
      ? selectedProduct.priceDaily * days
      : null;

  const wizardParams = new URLSearchParams({
    product: selectedProduct.id,
    days: String(days),
    height: String(heightCm),
    weight: String(weightKg),
    boot: String(bootEu),
    skill,
    discipline,
    step: '2',
  });
  if (activeVariantId) wizardParams.set('variant', activeVariantId);
  const ctaHref = wizardEnabled
    ? `/${lang}/paket?${wizardParams.toString()}`
    : `/${lang}/urunler`;

  const labelConfig =
    lang === 'en'
      ? 'Quick Setup'
      : lang === 'ru'
        ? 'Быстрый подбор'
        : lang === 'ar'
          ? 'إعداد سريع'
          : 'Hızlı Kurulum';

  const labelHeight =
    lang === 'en'
      ? 'Your Height'
      : lang === 'ru'
        ? 'Ваш рост'
        : lang === 'ar'
          ? 'طولك'
          : 'Boyunuz';

  const labelRecommended =
    lang === 'en'
      ? 'Fit match'
      : lang === 'ru'
        ? 'Рекомендуем'
        : lang === 'ar'
          ? 'المقاس الأنسب'
          : 'Önerilen';

  const labelTotal =
    lang === 'en'
      ? 'Estimated'
      : lang === 'ru'
        ? 'Итого'
        : lang === 'ar'
          ? 'التقدير'
          : 'Tahmini';

  const unitWord =
    lang === 'en'
      ? 'left'
      : lang === 'ru'
        ? 'шт.'
        : lang === 'ar'
          ? 'متوفر'
          : 'adet';

  return (
    <div class="sp-glass-card rounded-2xl border border-[var(--color-border)]/80 p-5 sm:p-6 flex flex-col gap-4 shadow-lg">
      {/* Header + Live Photo Preview */}
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img
            src={selectedProduct.imageUrl}
            alt={selectedProduct.title}
            class="h-14 w-16 rounded-xl object-cover border border-[var(--color-border)]/70 bg-[var(--color-bg)] shrink-0"
            loading="eager"
          />
          <div class="min-w-0">
            <span class="text-[11px] font-bold uppercase tracking-wider text-[var(--color-accent)]">
              {labelConfig}
            </span>
            <h2 class="min-w-0 break-words leading-snug font-display text-base sm:text-lg font-extrabold text-[var(--color-text)]">
              {selectedProduct.title}
            </h2>
          </div>
        </div>
        {showPrices && selectedProduct.priceDaily !== null && (
          <div class="text-end shrink-0">
            <span class="font-display text-lg font-extrabold text-[var(--color-accent)]">
              {currency.format(selectedProduct.priceDaily)}
            </span>
            {currency.currency !== 'TRY' && (
              <span class="block text-[10px] font-medium text-[var(--color-muted)]">{currency.note}</span>
            )}
            <span class="block text-[11px] text-[var(--color-muted)]">{dict.perDay}</span>
          </div>
        )}
      </div>

      {/* Equipment Tabs */}
      {products.length > 1 && (
        <div class="grid grid-cols-2 gap-2" role="tablist" aria-label={labelConfig}>
          {products.slice(0, 2).map((p) => {
            const active = p.id === selectedProduct.id;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedProductId(p.id);
                  setManualVariantId('');
                }}
                class={`min-h-11 min-w-0 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold leading-snug whitespace-normal break-words sp-transition ${
                  active
                    ? 'bg-[var(--color-accent-container)] text-[var(--color-accent-on-container)] border border-[var(--color-accent)]'
                    : 'bg-[var(--color-surface-low)] text-[var(--color-muted)] border border-[var(--color-border)]/60 hover:text-[var(--color-text)]'
                }`}
              >
                {p.title}
              </button>
            );
          })}
        </div>
      )}

      <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
        <div class="min-w-0 overflow-hidden rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/85 p-2.5">
          <div class="mb-2 flex min-w-0 items-baseline justify-between gap-1">
            <span class="min-w-0 break-words leading-snug text-[11px] font-semibold text-[var(--color-muted)]">{labelHeight}</span>
            <span class="text-end font-display text-xs font-bold tabular-nums text-[var(--color-text)]">{formatNumber(heightCm, lang)} cm</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" aria-label="Decrease height" disabled={heightCm <= 110} onClick={() => { setHeightCm((value) => Math.max(110, value - 1)); setManualVariantId(''); }} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">−</button>
            <button type="button" aria-label="Increase height" disabled={heightCm >= 210} onClick={() => { setHeightCm((value) => Math.min(210, value + 1)); setManualVariantId(''); }} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">+</button>
          </div>
        </div>
        <div class="min-w-0 overflow-hidden rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/85 p-2.5">
          <div class="mb-2 flex min-w-0 items-baseline justify-between gap-1">
            <span class="min-w-0 break-words leading-snug text-[11px] font-semibold text-[var(--color-muted)]">{fieldLabels.weight}</span>
            <span class="text-end font-display text-xs font-bold tabular-nums text-[var(--color-text)]">{formatNumber(weightKg, lang)} kg</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" aria-label="Decrease weight" disabled={weightKg <= 25} onClick={() => setWeightKg((value) => Math.max(25, value - 1))} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">−</button>
            <button type="button" aria-label="Increase weight" disabled={weightKg >= 130} onClick={() => setWeightKg((value) => Math.min(130, value + 1))} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">+</button>
          </div>
        </div>
        <div class="min-w-0 overflow-hidden rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/85 p-2.5">
          <div class="mb-2 flex min-w-0 items-baseline justify-between gap-1">
            <span class="min-w-0 break-words leading-snug text-[11px] font-semibold text-[var(--color-muted)]">{fieldLabels.boot}</span>
            <span class="text-end font-display text-xs font-bold tabular-nums text-[var(--color-text)]">EU {formatNumber(bootEu, lang)}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" aria-label="Decrease EU boot size" disabled={bootEu <= 26} onClick={() => setBootEu((value) => Math.max(26, value - 1))} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">−</button>
            <button type="button" aria-label="Increase EU boot size" disabled={bootEu >= 48} onClick={() => setBootEu((value) => Math.min(48, value + 1))} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">+</button>
          </div>
        </div>
        <div class="min-w-0 overflow-hidden rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/85 p-2.5">
          <div class="mb-2 flex min-w-0 items-baseline justify-between gap-1">
            <span class="min-w-0 break-words leading-snug text-[11px] font-semibold text-[var(--color-muted)]">{fieldLabels.days}</span>
            <span class="text-end font-display text-xs font-bold tabular-nums text-[var(--color-text)]">{formatNumber(days, lang)} {lang === 'tr' ? 'gün' : lang === 'ru' ? 'дн.' : lang === 'ar' ? 'أيام' : 'days'}</span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" aria-label="Decrease days" disabled={days <= 1} onClick={() => setDays((value) => Math.max(1, value - 1))} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">−</button>
            <button type="button" aria-label="Increase days" disabled={days >= 14} onClick={() => setDays((value) => Math.min(14, value + 1))} class="min-h-11 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-lg font-bold disabled:opacity-40">+</button>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-2">
        <p class="text-[11px] font-semibold text-[var(--color-muted)]">{fieldLabels.skill}</p>
        <div class="grid grid-cols-3 gap-2">
          {(['beginner', 'intermediate', 'advanced'] as const).map((level) => (
            <button
              type="button"
              aria-pressed={skill === level}
              onClick={() => setSkill(level)}
              class={`min-h-11 rounded-xl border px-1.5 text-[11px] font-bold ${
                skill === level
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-muted)]'
              }`}
            >{skillLabels[level]}</button>
          ))}
        </div>
      </div>

      {/* Interactive inventory-backed size selection */}
      {productVariants.length > 0 && (
        <div class="rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/85 p-3.5 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-semibold text-[var(--color-text)] flex items-center gap-1.5">
              <Icon name="ruler" size={14} class="text-[var(--color-accent)]" />
              <span>{lang === 'tr' ? 'Stoktan beden seçimi' : lang === 'ru' ? 'Выбор размера из наличия' : lang === 'ar' ? 'اختيار المقاس المتوفر' : 'Choose in-stock length'}</span>
            </span>
            {activeVariant && (
              <span class="min-w-0 max-w-full shrink rounded-md bg-[var(--color-accent)]/15 px-2 py-0.5 text-end leading-snug whitespace-normal break-words font-bold text-[var(--color-accent)]">
                {labelRecommended}: {activeVariant.sizeLabel}
              </span>
            )}
          </div>

          <div class="flex flex-wrap gap-2">
            {productVariants.map((variant) => {
              const available = variant.stockCount > 0;
              const active = variant.id === activeVariantId;
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={!available}
                  aria-pressed={active}
                  data-selected={active ? 'true' : 'false'}
                  onClick={() => setManualVariantId(variant.id)}
                  class="sp-size-chip min-h-11 sp-transition disabled:opacity-40 disabled:line-through"
                >
                  <span>{variant.sizeLabel}</span>
                  {available && (
                    <span class="rounded bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                      {formatNumber(variant.stockCount, lang)} {unitWord}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <section class="rounded-2xl border border-[#38BDF8]/25 bg-[#06080D]/75 p-4 flex flex-col gap-3">
        <h3 class="font-display text-sm font-bold text-[#F4F6FA]">{setupTitle}</h3>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <p class="rounded-xl bg-white/[0.04] p-3 text-slate-300">
            {isSnowboard ? 'Snowboard' : lang === 'tr' ? 'Kayak' : lang === 'ru' ? 'Лыжи' : lang === 'ar' ? 'تزلج' : 'Ski'}:
            <strong class="ms-1 text-[#38BDF8]">{equipmentLength} cm</strong>
          </p>
          <p class="rounded-xl bg-white/[0.04] p-3 text-slate-300">
            EU <strong class="ms-1 text-[#38BDF8]">{bootEu}</strong> · {lang === 'tr' ? 'Kask' : lang === 'ru' ? 'Шлем' : lang === 'ar' ? 'خوذة' : 'Helmet'}:
            <strong class="ms-1 text-[#38BDF8]">{recommendedSetup.recommendedHelmetLabel.split(/[ (]/)[0]}</strong>
          </p>
          {!isSnowboard && (
            <p class="col-span-2 rounded-xl bg-white/[0.04] p-3 text-slate-300">
              {lang === 'tr' ? 'Tahmini DIN' : lang === 'ru' ? 'Предварительный DIN' : lang === 'ar' ? 'DIN تقديري' : 'Estimated DIN'}
              <strong class="ms-1 text-[#38BDF8]">{dinLow}–{dinHigh}</strong>
              <span class="mt-1 block text-[10px] leading-relaxed text-amber-200">{dinNote}</span>
            </p>
          )}
        </div>
        {isSnowboard && recommendedSetup.wideBoardAlert && (
          <span class="w-fit rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-200">
            {lang === 'tr' ? 'Wide / Geniş Board önerilir' : lang === 'ru' ? 'Рекомендуется широкий сноуборд' : lang === 'ar' ? 'يُنصح بلوح عريض' : 'Wide board recommended'}
          </span>
        )}
        <div class="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3">
          <svg viewBox="0 0 160 76" role="img" aria-label={`${equipmentLength} cm / ${heightCm} cm`} class="h-16 w-36 shrink-0">
            <line x1="30" y1="66" x2="30" y2="10" stroke="white" stroke-width="5" stroke-linecap="round" />
            <circle cx="30" cy="7" r="5" fill="#38BDF8" />
            <line x1="96" y1="66" x2="96" y2={66 - comparisonLength * 0.56} stroke="#38BDF8" stroke-width="7" stroke-linecap="round" />
            <text x="30" y="75" fill="#94A3B8" font-size="8" text-anchor="middle">{heightCm} cm</text>
            <text x="96" y="75" fill="#38BDF8" font-size="8" text-anchor="middle">{equipmentLength} cm</text>
          </svg>
          <p class="text-[11px] leading-relaxed text-slate-300">
            {lang === 'tr' ? 'Ekipman boyu vücut boyuna göre yaklaşık ölçekte gösterilir.' : lang === 'ru' ? 'Длина снаряжения показана примерно относительно роста.' : lang === 'ar' ? 'طول المعدات معروض تقريبياً مقارنة بالطول.' : 'Equipment length shown approximately relative to your height.'}
          </p>
        </div>
      </section>

      <div class="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)]/50 bg-[var(--color-surface-low)]/70 p-3">
        <span class="text-xs font-semibold text-[var(--color-muted)]">{formatNumber(days, lang)} {fieldLabels.days}</span>
        <div class="text-end">
          <span class="block text-[11px] text-[var(--color-muted)]">{labelTotal}</span>
          {total !== null ? (
            <>
              <span class="font-display text-xl font-extrabold text-[var(--color-accent)]">{currency.format(total)}</span>
              {currency.currency !== 'TRY' && <span class="block text-[10px] font-medium text-[var(--color-muted)]">{currency.note}</span>}
            </>
          ) : <span class="text-xs font-semibold text-[var(--color-accent)]">WhatsApp</span>}
        </div>
      </div>

      <a
        href={ctaHref}
        data-sp-track="calculator_used"
        data-sp-track-height={heightCm}
        data-sp-track-equipment-type={selectedProduct.title.toLowerCase().includes('snowboard') ? 'snowboard' : selectedProduct.title.toLowerCase().includes('çocuk') || selectedProduct.title.toLowerCase().includes('kids') ? 'kids' : 'ski'}
        data-sp-track-size={activeVariant?.sizeLabel ?? ''}
        class="sp-cta-glow inline-flex items-center justify-center gap-2 min-h-12 rounded-xl px-5 font-display text-sm sm:text-base font-bold sp-transition w-full"
      >
        <span>{lang === 'tr' ? 'Paketini Oluştur' : lang === 'ru' ? 'Собрать комплект' : lang === 'ar' ? 'أنشئ باقتك' : 'Build Your Package'}</span>
        <Icon name="arrow-right" size={17} />
      </a>
    </div>
  );
}
