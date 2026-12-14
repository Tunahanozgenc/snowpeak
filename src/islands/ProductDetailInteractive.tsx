import { useMemo, useState } from 'preact/hooks';
import type { Lang, ProductCategory } from '../lib/types';
import { formatNumber, t } from '../lib/i18n';
import { useCurrency } from '../lib/currency-client';
import Icon from './Icon';

export interface DetailVariant {
  id: string;
  sizeLabel: string;
  stockCount: number;
}

interface ProductDetailInteractiveProps {
  lang: Lang;
  productId: string;
  productTitle: string;
  category: ProductCategory;
  priceDaily: number | null;
  images: string[];
  isCustomPhoto: boolean;
  variants: DetailVariant[];
  wizardEnabled: boolean;
  isDemo?: boolean;
}

function matchVariantByHeight(
  heightCm: number,
  variants: DetailVariant[]
): DetailVariant | undefined {
  const inStock = variants.filter((v) => v.stockCount > 0);
  if (inStock.length === 0) return undefined;

  const numeric = inStock
    .map((v) => {
      const m = v.sizeLabel.match(/(\d{2,3})/);
      return m ? { v, cm: Number.parseInt(m[1]!, 10) } : null;
    })
    .filter((x): x is { v: DetailVariant; cm: number } => Boolean(x));

  if (numeric.length > 0) {
    const target = Math.max(135, Math.min(185, heightCm - 15));
    numeric.sort((a, b) => Math.abs(a.cm - target) - Math.abs(b.cm - target));
    return numeric[0]?.v;
  }

  // S / M / L fallback
  const sizeOrder = heightCm < 168 ? 's' : heightCm <= 182 ? 'm' : 'l';
  return (
    inStock.find((v) => v.sizeLabel.trim().toLowerCase() === sizeOrder) ?? inStock[0]
  );
}

export default function ProductDetailInteractive({
  lang,
  productId,
  productTitle,
  category,
  priceDaily,
  images,
  isCustomPhoto,
  variants,
  wizardEnabled,
  isDemo = false,
}: ProductDetailInteractiveProps) {
  const dict = t(lang);
  const currency = useCurrency(lang);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [heightCm, setHeightCm] = useState(175);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    const firstAvail = variants.find((v) => v.stockCount > 0);
    return firstAvail?.id ?? '';
  });

  const activeImage = images[activeImageIdx] ?? images[0] ?? '/images/ski-set.svg';
  const totalStock = variants.reduce((s, v) => s + Math.max(0, v.stockCount), 0);
  const inStock = variants.length > 0 ? totalStock > 0 : true;

  const recommended = useMemo(
    () => matchVariantByHeight(heightCm, variants),
    [heightCm, variants]
  );

  const unitWord =
    lang === 'en'
      ? 'left'
      : lang === 'ru'
        ? 'шт.'
        : lang === 'ar'
          ? 'متوفر'
          : 'adet';
  const ctaHref = `/${lang}/paket?product=${productId}${
    selectedVariantId ? `&variant=${selectedVariantId}` : ''
  }`;

  return (
    <div class="flex flex-col gap-6">
      {/* Photo Stage + Thumbnail Strip */}
      <div class="flex flex-col gap-3">
        <div class="relative overflow-hidden rounded-2xl border border-[var(--color-border)]/70 bg-[var(--color-bg)] aspect-[4/3]">
          <img
            src={activeImage}
            alt={productTitle}
            class="h-full w-full object-cover"
            loading="eager"
          />
          <span class="absolute top-3 start-3 rounded-lg bg-[var(--color-bg)]/85 border border-[var(--color-border)]/60 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-accent)] backdrop-blur-sm">
            {isCustomPhoto
              ? lang === 'en'
                ? 'Shop Photo'
                : lang === 'ru'
                  ? 'Фото проката'
                  : lang === 'ar'
                    ? 'صورة المتجر'
                    : 'Dükkan Fotoğrafı'
              : lang === 'en'
                ? 'Studio Showcase'
                : lang === 'ru'
                  ? 'Студийный вид'
                  : lang === 'ar'
                    ? 'عرض استوديو'
                    : 'Stüdyo Görseli'}
          </span>
        </div>

        {images.length > 1 && (
          <div class="flex gap-2 overflow-x-auto pb-1">
            {images.map((img, idx) => (
              <button
                key={img + idx}
                type="button"
                onClick={() => setActiveImageIdx(idx)}
                class={`h-16 w-20 rounded-xl overflow-hidden border shrink-0 sp-transition ${
                  idx === activeImageIdx
                    ? 'border-2 border-[var(--color-accent)]'
                    : 'border-[var(--color-border)]/60 opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt={`${productTitle} ${idx + 1}`} class="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live DB Size Selector + Height Fit Helper */}
      {variants.length > 0 && (
        <div class="flex flex-col gap-4 rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)]/80 p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label for="detail-height-range" class="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
              <Icon name="ruler" size={15} class="text-[var(--color-accent)]" />
              <span>
                {lang === 'en'
                  ? `Height Fit Helper: ${formatNumber(heightCm, lang)} cm`
                  : lang === 'ru'
                    ? `Подбор по росту: ${formatNumber(heightCm, lang)} см`
                    : lang === 'ar'
                      ? `مساعد المقاس حسب الطول: ${formatNumber(heightCm, lang)} سم`
                      : `Boyuna Göre Öner: ${formatNumber(heightCm, lang)} cm`}
              </span>
            </label>
            {recommended && (
              <button
                type="button"
                onClick={() => setSelectedVariantId(recommended.id)}
                class="rounded-md bg-[var(--color-accent)]/15 px-2.5 py-1 text-xs font-bold text-[var(--color-accent)] hover:bg-[var(--color-accent)]/25 sp-transition"
              >
                {lang === 'en'
                  ? `Apply ${recommended.sizeLabel}`
                  : lang === 'ru'
                    ? `Выбрать: ${recommended.sizeLabel}`
                    : lang === 'ar'
                      ? `تطبيق ${recommended.sizeLabel}`
                      : `Önerilen: ${recommended.sizeLabel}`}
              </button>
            )}
          </div>

          <input
            id="detail-height-range"
            name="detailHeightCm"
            type="range"
            min={145}
            max={205}
            step={1}
            value={heightCm}
            onInput={(e) => {
              const next = Number.parseInt((e.currentTarget as HTMLInputElement).value, 10);
              setHeightCm(next);
              const matched = matchVariantByHeight(next, variants);
              if (matched) setSelectedVariantId(matched.id);
            }}
            class="w-full h-2 rounded-lg accent-[var(--color-accent)] cursor-pointer"
          />

          <div class="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const available = variant.stockCount > 0;
              const active = variant.id === selectedVariantId;
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={!available}
                  aria-pressed={active}
                  data-selected={active ? 'true' : 'false'}
                  onClick={() => setSelectedVariantId(variant.id)}
                  class="sp-size-chip sp-transition disabled:opacity-45 disabled:line-through disabled:cursor-not-allowed"
                >
                  <span>{variant.sizeLabel}</span>
                  {available ? (
                    <span class="rounded-md bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                      {formatNumber(variant.stockCount, lang)} {unitWord}
                    </span>
                  ) : (
                    <span class="text-[11px] text-[var(--color-danger)]">{dict.outOfStock}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price + Primary CTA */}
      <div class="border-t border-[var(--color-border)]/40 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {priceDaily !== null ? (
          <div class="flex flex-col gap-1">
            <div class="flex items-baseline gap-1.5">
              <span class="font-display text-3xl font-extrabold text-[var(--color-accent)]">
                {currency.format(priceDaily)}
              </span>
              {category !== 'sale' && <span class="text-sm text-[var(--color-muted)]">{dict.perDay}</span>}
            </div>
            {currency.currency !== 'TRY' && (
              <p class="text-[10px] font-medium text-[var(--color-muted)]">{currency.note}</p>
            )}
            {isDemo && <p class="text-xs text-[var(--color-muted)]">{dict.demoDisclaimer}</p>}
          </div>
        ) : (
          <p class="text-sm font-medium text-[var(--color-muted)]">{dict.priceOnRequest}</p>
        )}

        {wizardEnabled && category !== 'sale' && inStock && (
          <a
            href={ctaHref}
            class="sp-cta-glow inline-flex items-center justify-center gap-2 min-h-12 rounded-xl px-6 font-display text-base font-bold sp-transition"
          >
            <span>{dict.selectInWizard}</span>
            <Icon name="arrow-right" size={18} />
          </a>
        )}
      </div>
    </div>
  );
}
