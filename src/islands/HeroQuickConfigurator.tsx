import { useMemo, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import { formatNumber, t } from '../lib/i18n';
import { useCurrency } from '../lib/currency-client';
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

  const total =
    showPrices && selectedProduct.priceDaily !== null
      ? selectedProduct.priceDaily * days
      : null;

  const ctaHref = wizardEnabled
    ? `/${lang}/paket?product=${selectedProduct.id}${
        activeVariantId ? `&variant=${activeVariantId}` : ''
      }&days=${days}&step=2`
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
            <h2 class="font-display text-base sm:text-lg font-extrabold text-[var(--color-text)] truncate">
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
                class={`min-h-11 rounded-xl px-3 text-xs sm:text-sm font-bold sp-transition truncate ${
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

      {/* Interactive Height-to-Size DB Recommender */}
      {productVariants.length > 0 && (
        <div class="rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/85 p-3.5 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2 text-xs">
            <label for="hero-height-range" class="font-semibold text-[var(--color-text)] flex items-center gap-1.5">
              <Icon name="ruler" size={14} class="text-[var(--color-accent)]" />
              <span>{labelHeight}: {formatNumber(heightCm, lang)} cm</span>
            </label>
            {activeVariant && (
              <span class="whitespace-nowrap shrink-0 rounded-md bg-[var(--color-accent)]/15 px-2 py-0.5 font-bold text-[var(--color-accent)]">
                {labelRecommended}: {activeVariant.sizeLabel}
              </span>
            )}
          </div>

          <input
            id="hero-height-range"
            name="heroHeightCm"
            type="range"
            min={145}
            max={200}
            step={1}
            value={heightCm}
            onInput={(e) => {
              setHeightCm(Number.parseInt((e.currentTarget as HTMLInputElement).value, 10));
              setManualVariantId('');
            }}
            class="w-full h-2 rounded-lg accent-[var(--color-accent)] cursor-pointer"
          />

          <div class="flex flex-wrap gap-1.5">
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
                  class="sp-size-chip sp-transition disabled:opacity-40 disabled:line-through"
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

      {/* Days Stepper + Live Total + Glowing CTA */}
      <div class="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)]/50 bg-[var(--color-surface-low)]/70 p-3">
        <div class="flex items-center gap-2">
          <button
            type="button"
            aria-label="-"
            onClick={() => setDays((d) => Math.max(1, d - 1))}
            class="touch-target rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-base font-bold text-[var(--color-text)] hover:border-[var(--color-accent)]"
          >
            −
          </button>
          <span class="min-w-12 text-center font-display text-sm font-bold text-[var(--color-text)]">
            {formatNumber(days, lang)} {lang === 'en' ? 'd' : lang === 'ru' ? 'дн.' : lang === 'ar' ? 'ي' : 'gün'}
          </span>
          <button
            type="button"
            aria-label="+"
            onClick={() => setDays((d) => Math.min(14, d + 1))}
            class="touch-target rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-base font-bold text-[var(--color-text)] hover:border-[var(--color-accent)]"
          >
            +
          </button>
        </div>

        <div class="text-end">
          <span class="block text-[11px] text-[var(--color-muted)]">{labelTotal}</span>
          {total !== null ? (
            <>
              <span class="font-display text-xl font-extrabold text-[var(--color-accent)]">
                {currency.format(total)}
              </span>
              {currency.currency !== 'TRY' && (
                <span class="block text-[10px] text-[var(--color-muted)]">{currency.note}</span>
              )}
            </>
          ) : (
            <span class="text-xs font-semibold text-[var(--color-accent)]">WhatsApp</span>
          )}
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
        <span>{dict.heroCta}</span>
        <Icon name="arrow-right" size={17} />
      </a>
    </div>
  );
}
