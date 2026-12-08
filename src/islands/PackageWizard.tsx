import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Lang, ProductCategory } from '../lib/types';
import { formatCurrencyTRY, formatNumber, t } from '../lib/i18n';
import { calculateRentalTotal } from '../lib/pricing';
import { calculateAlpineSizing, euToMondoPoint, getLocalizedBootFlex, HELMET_SIZES, type AlpineSkillLevel } from '../lib/sizing';
import { triggerSnowPuff } from '../lib/snowPhysics';
import { normalizeWhatsAppPhone } from '../lib/whatsapp';
import Icon from './Icon';
import FrostMeltCard from './ui/FrostMeltCard';
import SnowCapButton from './ui/SnowCapButton';

export interface WizardProductItem {
  id: string;
  category: ProductCategory;
  title: string;
  description: string;
  priceDaily: number | null;
  isFeatured: boolean;
}

export interface WizardVariantItem {
  id: string;
  productId: string;
  sizeLabel: string;
  stockCount: number;
}

export interface WizardCampaignItem {
  id: string;
  title: string;
  discountPercent: number;
  isMembersOnly: boolean;
}

interface PackageWizardProps {
  lang: Lang;
  shopId: string;
  shopName: string;
  shopWhatsapp?: string | null;
  products: WizardProductItem[];
  variants: WizardVariantItem[];
  campaigns: WizardCampaignItem[];
  showPrices: boolean;
  turnstileSiteKey: string;
  initialProductId?: string;
  initialVariantId?: string;
  initialPackageSlug?: string;
  initialHeight?: string;
  initialWeight?: string;
  initialBoot?: string;
  initialHelmet?: string;
  initialSkill?: string;
  initialDiscipline?: string;
  initialDays?: number;
  initialStep?: 1 | 2 | 3;
}

interface WizardDraft {
  step: 1 | 2 | 3;
  primaryProductId: string;
  primaryVariantId: string;
  days: number;
  addonQuantities: Record<string, number>;
  addonVariants: Record<string, string>;
  heightCm: string;
  weightKg: string;
  shoeSize: string;
  couponCode: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: 'dark' | 'light' | 'auto';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

export default function PackageWizard({
  lang,
  shopId,
  shopName,
  shopWhatsapp,
  products,
  variants,
  campaigns,
  showPrices,
  turnstileSiteKey,
  initialProductId,
  initialVariantId,
  initialPackageSlug,
  initialHeight,
  initialWeight,
  initialBoot,
  initialHelmet,
  initialSkill,
  initialDays = 2,
  initialStep = 1,
}: PackageWizardProps) {
  const dict = t(lang);
  const storageKey = `sp_wizard_draft_${shopId}`;

  const rentalProducts = useMemo(
    () => products.filter((p) => p.category === 'rental'),
    [products]
  );
  const addonProducts = useMemo(
    () => products.filter((p) => p.category === 'addon'),
    [products]
  );

  const defaultPrimaryId = useMemo(() => {
    if (initialProductId && rentalProducts.some((p) => p.id === initialProductId)) {
      return initialProductId;
    }
    if (initialPackageSlug) {
      const slug = initialPackageSlug.toLowerCase();
      const matched = rentalProducts.find((p) => {
        const t = p.title.toLowerCase();
        if (slug.includes('board') || slug.includes('burton')) return t.includes('board');
        if (slug.includes('cocuk') || slug.includes('junior')) return t.includes('çocuk') || t.includes('junior') || t.includes('kid');
        if (slug.includes('vip') || slug.includes('pro')) return p.isFeatured || t.includes('pro') || t.includes('vip');
        return false;
      });
      if (matched) return matched.id;
    }
    const featured = rentalProducts.find((p) => p.isFeatured);
    return featured?.id ?? rentalProducts[0]?.id ?? '';
  }, [initialProductId, initialPackageSlug, rentalProducts]);

  const initialAddons = useMemo(() => {
    if (initialProductId && addonProducts.some((p) => p.id === initialProductId)) {
      return { [initialProductId]: 1 };
    }
    return {};
  }, [initialProductId, addonProducts]);

  const defaultVariantId = useMemo(() => {
    if (
      initialVariantId &&
      variants.some(
        (v) => v.id === initialVariantId && v.productId === defaultPrimaryId && v.stockCount > 0
      )
    ) {
      return initialVariantId;
    }
    return '';
  }, [initialVariantId, variants, defaultPrimaryId]);

  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [primaryProductId, setPrimaryProductId] = useState<string>(defaultPrimaryId);
  const [primaryVariantId, setPrimaryVariantId] = useState<string>(defaultVariantId);
  const [days, setDays] = useState<number>(initialDays);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>(initialAddons);
  const [addonVariants, setAddonVariants] = useState<Record<string, string>>({});
  const [heightCm, setHeightCm] = useState<string>(initialHeight ?? '');
  const [weightKg, setWeightKg] = useState<string>(initialWeight ?? '');
  const [shoeSize, setShoeSize] = useState<string>(initialBoot ?? '');
  const [helmetCode, setHelmetCode] = useState<string>(initialHelmet ?? 'M');
  const [riderCount, setRiderCount] = useState<number>(1);
  const [skillLevel, setSkillLevel] = useState<AlpineSkillLevel>(
    initialSkill === 'beginner' || initialSkill === 'advanced' ? initialSkill : 'intermediate'
  );
  const [couponCode, setCouponCode] = useState<string>('');

  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [isStudent, setIsStudent] = useState<boolean>(false);
  const [kvkkConsent, setKvkkConsent] = useState<boolean>(false);
  const [marketingConsent, setMarketingConsent] = useState<boolean>(false);

  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [hydrated, setHydrated] = useState<boolean>(false);

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WizardDraft>;
        if (!initialProductId && parsed.primaryProductId && rentalProducts.some((p) => p.id === parsed.primaryProductId)) {
          setPrimaryProductId(parsed.primaryProductId);
        }
        if (!initialVariantId && parsed.primaryVariantId) setPrimaryVariantId(parsed.primaryVariantId);
        if (typeof parsed.days === 'number' && parsed.days >= 1 && parsed.days <= 60) {
          setDays(parsed.days);
        }
        if (!initialProductId && parsed.addonQuantities && typeof parsed.addonQuantities === 'object') {
          setAddonQuantities(parsed.addonQuantities);
        }
        if (parsed.addonVariants && typeof parsed.addonVariants === 'object') {
          setAddonVariants(parsed.addonVariants);
        }
        if (typeof parsed.heightCm === 'string') setHeightCm(parsed.heightCm);
        if (typeof parsed.weightKg === 'string') setWeightKg(parsed.weightKg);
        if (typeof parsed.shoeSize === 'string') setShoeSize(parsed.shoeSize);
        if (typeof parsed.couponCode === 'string') setCouponCode(parsed.couponCode);
        if (parsed.step === 1 || parsed.step === 2 || parsed.step === 3) {
          const urlStep = new URLSearchParams(window.location.search).get('step');
          if (!urlStep) {
            setStep(parsed.step);
          }
        }
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);
  }, [storageKey, initialProductId, rentalProducts]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const draft: WizardDraft = {
        step,
        primaryProductId,
        primaryVariantId,
        days,
        addonQuantities,
        addonVariants,
        heightCm,
        weightKg,
        shoeSize,
        couponCode,
      };
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // Ignore storage errors
    }
  }, [
    hydrated,
    storageKey,
    step,
    primaryProductId,
    primaryVariantId,
    days,
    addonQuantities,
    addonVariants,
    heightCm,
    weightKg,
    shoeSize,
    couponCode,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('step', String(step));
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors
    }
  }, [hydrated, step]);

  useEffect(() => {
    if (step !== 3 || !turnstileSiteKey || !turnstileRef.current) return;

    const renderWidget = () => {
      if (!turnstileRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore
        }
      }
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: turnstileSiteKey,
        theme: 'dark',
        callback: (token) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      );
      if (existingScript) {
        existingScript.addEventListener('load', renderWidget, { once: true });
      } else {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.addEventListener('load', renderWidget, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [step, turnstileSiteKey]);

  const primaryProduct = useMemo(
    () => rentalProducts.find((p) => p.id === primaryProductId) ?? null,
    [rentalProducts, primaryProductId]
  );

  const primaryVariants = useMemo(
    () => variants.filter((v) => v.productId === primaryProductId && v.stockCount > 0),
    [variants, primaryProductId]
  );

  useEffect(() => {
    if (primaryVariants.length > 0 && !primaryVariants.some((v) => v.id === primaryVariantId)) {
      setPrimaryVariantId(primaryVariants[0]!.id);
    } else if (primaryVariants.length === 0 && primaryVariantId) {
      setPrimaryVariantId('');
    }
  }, [primaryVariants, primaryVariantId]);

  const selectedItemsForPricing = useMemo(() => {
    const items: Array<{ productId: string; quantity: number; unitPriceDaily: number }> = [];
    if (primaryProduct) {
      items.push({
        productId: primaryProduct.id,
        quantity: 1,
        unitPriceDaily: primaryProduct.priceDaily ?? 0,
      });
    }
    for (const addon of addonProducts) {
      const qty = addonQuantities[addon.id] ?? 0;
      if (qty > 0) {
        items.push({
          productId: addon.id,
          quantity: qty,
          unitPriceDaily: addon.priceDaily ?? 0,
        });
      }
    }
    return items;
  }, [primaryProduct, addonProducts, addonQuantities]);

  const bestCampaignDiscount = useMemo(() => {
    let maxDiscount = 0;
    for (const c of campaigns) {
      if (!c.isMembersOnly || isStudent) {
        if (c.discountPercent > maxDiscount) {
          maxDiscount = c.discountPercent;
        }
      }
    }
    return maxDiscount;
  }, [campaigns, isStudent]);

  const pricing = useMemo(() => {
    if (!showPrices || selectedItemsForPricing.length === 0) return null;
    return calculateRentalTotal({
      items: selectedItemsForPricing,
      days,
      campaignDiscountPercent: bestCampaignDiscount,
    });
  }, [showPrices, selectedItemsForPricing, days, bestCampaignDiscount]);

  const toggleAddon = (productId: string) => {
    setAddonQuantities((prev) => {
      const current = prev[productId] ?? 0;
      if (current > 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: 1 };
    });
  };

  const handleNext = () => {
    setErrorMsg('');
    if (step === 1) {
      if (!primaryProduct) {
        setErrorMsg(dict.errValidation);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  };

  const handleBack = () => {
    setErrorMsg('');
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setErrorMsg('');

    if (!primaryProduct) {
      setErrorMsg(dict.errValidation);
      setStep(1);
      return;
    }

    if (!kvkkConsent) {
      setErrorMsg(dict.errKvkkRequired);
      return;
    }

    const trimmedName = customerName.trim();
    const trimmedPhone = customerPhone.trim();
    if (trimmedName.length < 2 || trimmedPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg(dict.errValidation);
      return;
    }

    if (turnstileSiteKey && !turnstileToken) {
      setErrorMsg(dict.errTurnstile);
      return;
    }

    const itemsPayload: Array<{ productId: string; variantId?: string; quantity: number }> = [
      {
        productId: primaryProduct.id,
        ...(primaryVariantId ? { variantId: primaryVariantId } : {}),
        quantity: 1,
      },
    ];

    for (const addon of addonProducts) {
      const qty = addonQuantities[addon.id] ?? 0;
      if (qty > 0) {
        const av = addonVariants[addon.id];
        itemsPayload.push({
          productId: addon.id,
          ...(av ? { variantId: av } : {}),
          quantity: qty,
        });
      }
    }

    const parsedHeight = heightCm.trim() ? Number.parseInt(heightCm.trim(), 10) : undefined;
    const parsedWeight = weightKg.trim() ? Number.parseInt(weightKg.trim(), 10) : undefined;
    const parsedShoe = shoeSize.trim() ? Number.parseInt(shoeSize.trim(), 10) : undefined;
    const hasMeasurements =
      parsedHeight !== undefined || parsedWeight !== undefined || parsedShoe !== undefined;

    const measurements = hasMeasurements
      ? {
          ...(Number.isFinite(parsedHeight) ? { heightCm: parsedHeight } : {}),
          ...(Number.isFinite(parsedWeight) ? { weightKg: parsedWeight } : {}),
          ...(Number.isFinite(parsedShoe) ? { shoeSize: parsedShoe } : {}),
        }
      : undefined;

    const cleanCoupon = couponCode.trim().toUpperCase();

    setSubmitting(true);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: trimmedName,
          customerPhone: trimmedPhone,
          isStudent,
          kvkkConsent: true,
          marketingConsent,
          days,
          items: itemsPayload,
          ...(measurements && Object.keys(measurements).length > 0 ? { measurements } : {}),
          ...(cleanCoupon ? { couponCode: cleanCoupon } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        token?: string;
        error?: string;
      };

      if (!res.ok || !data.id || !data.token) {
        if (res.status === 429) {
          setErrorMsg(dict.errRateLimited);
        } else if (res.status === 403 && data.error === 'turnstile_failed') {
          setErrorMsg(dict.errTurnstile);
          if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
            setTurnstileToken('');
          }
        } else if (res.status === 403) {
          setErrorMsg(dict.errFeatureDisabled);
        } else {
          setErrorMsg(dict.errValidation);
        }
        return;
      }

      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }

      window.location.assign(`/${lang}/talep/${data.id}?t=${encodeURIComponent(data.token)}`);
    } catch {
      setErrorMsg(dict.errGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabel =
    step === 1 ? dict.wizardStep1 : step === 2 ? dict.wizardStep2 : dict.wizardStep3;

  return (
    <div class="mx-auto w-full max-w-3xl flex flex-col gap-6">
      {/* Progress Header */}
      <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                aria-label={dict.wizardBack}
                class="touch-target rounded-xl border border-[var(--color-border)]/70 bg-[var(--color-surface-low)] text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
              >
                <Icon name="arrow-left" size={18} />
              </button>
            ) : (
              <span class="h-11 w-11 rounded-xl bg-[var(--color-surface-low)] border border-[var(--color-border)]/50 flex items-center justify-center text-[var(--color-accent)]">
                <Icon name="package" size={20} />
              </span>
            )}
            <div>
              <p class="text-xs font-semibold text-[var(--color-accent)]">
                {formatNumber(step, lang)} / {formatNumber(3, lang)}
              </p>
              <h2 class="font-display text-lg sm:text-xl font-bold text-[var(--color-text)]">
                {stepLabel}
              </h2>
            </div>
          </div>
        </div>

        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={step}
          aria-label={dict.wizardTitle}
          class="grid grid-cols-3 gap-2"
        >
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              class={`h-1.5 rounded-full sp-transition ${
                idx <= step ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-surface-highest)]'
              }`}
            />
          ))}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          class="rounded-xl border border-[var(--color-danger)]/50 bg-[var(--color-error-container)]/40 px-4 py-3 text-sm text-[var(--color-on-error-container)] flex items-center gap-2.5"
        >
          <Icon name="alert" size={18} class="text-[var(--color-danger)]" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step 1: Equipment Selection */}
      {step === 1 && (
        <section class="flex flex-col gap-5 sp-reveal">
          {rentalProducts.length === 0 ? (
            <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-6 text-center text-sm text-[var(--color-muted)]">
              {dict.outOfStock}
            </div>
          ) : (
            <div role="radiogroup" aria-label={dict.wizardStep1} class="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rentalProducts.map((product) => {
                const selected = product.id === primaryProductId;
                const isBoard = product.title.toLowerCase().includes('board');
                return (
                  <FrostMeltCard
                    key={product.id}
                    featured={selected || product.isFeatured}
                    snowDusted={product.isFeatured}
                    topoLines
                    className={`!p-0 ${
                      selected
                        ? 'ring-1 ring-[#38BDF8]/70'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={(e) => {
                        setPrimaryProductId(product.id);
                        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        triggerSnowPuff({
                          x: rect.left + rect.width / 2,
                          y: rect.top + 14,
                          count: 6,
                        });
                      }}
                      class="relative w-full h-full text-start p-5 sm:p-6 flex flex-col justify-between gap-4 min-h-40 cursor-pointer"
                    >
                      <div class="flex items-start justify-between gap-3 w-full">
                        <div
                          class={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 border ${
                            selected
                              ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
                              : 'border-white/10 bg-[#050811]/80 text-slate-400'
                          }`}
                        >
                          <Icon name={isBoard ? 'snowboard' : 'ski'} size={22} />
                        </div>
                        <div class="flex items-center gap-2">
                          {product.isFeatured && (
                            <span class="rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase text-[#38BDF8]">
                              PRO PICK
                            </span>
                          )}
                          {selected && (
                            <span class="inline-flex items-center gap-1 rounded-full bg-[#38BDF8]/20 border border-[#38BDF8]/50 px-2.5 py-1 text-xs font-semibold text-[#38BDF8]">
                              <Icon name="check" size={14} />
                            </span>
                          )}
                        </div>
                      </div>

                      <div class="flex flex-col gap-1.5">
                        <h3 class="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#F8FAFC]">
                          {product.title}
                        </h3>
                        {product.description && (
                          <p class="text-sm text-slate-400 leading-snug">
                            {product.description}
                          </p>
                        )}
                      </div>

                      <div class="pt-2 border-t border-white/10 w-full">
                        {showPrices && product.priceDaily !== null ? (
                          <span class="font-display text-xl font-extrabold tabular-nums text-[#F8FAFC]">
                            {formatCurrencyTRY(product.priceDaily, lang)}{' '}
                            <span class="text-xs font-normal text-slate-400">
                              {dict.perDay}
                            </span>
                          </span>
                        ) : (
                          <span class="text-xs text-slate-400">{dict.priceOnRequest}</span>
                        )}
                      </div>
                    </button>
                  </FrostMeltCard>
                );
              })}
            </div>
          )}

          {primaryVariants.length > 0 && (
            <div class="sp-glass-card rounded-2xl border border-[var(--color-border)]/70 p-5 flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="text-sm font-bold text-[var(--color-text)]">
                  {lang === 'en'
                    ? 'Select Size / Length (Live Stock)'
                    : lang === 'ru'
                      ? 'Выберите размер / длину (наличие)'
                      : lang === 'ar'
                        ? 'اختر المقاس (المخزون المباشر)'
                        : 'Beden / Boy Seçimi (Canlı Stok)'}
                </p>
                <span class="text-xs text-[var(--color-muted)]">
                  {lang === 'en'
                    ? 'Free size swap in shop'
                    : lang === 'ru'
                      ? 'Бесплатная замена размера в прокате'
                      : lang === 'ar'
                        ? 'تبديل المقاس مجاناً بالمتجر'
                        : 'Dükkanda ücretsiz değişim'}
                </span>
              </div>
              <div class="flex flex-wrap gap-2">
                {primaryVariants.map((variant) => {
                  const active = variant.id === primaryVariantId;
                  const unitLabel =
                    lang === 'en'
                      ? 'left'
                      : lang === 'ru'
                        ? 'шт.'
                        : lang === 'ar'
                          ? 'متوفر'
                          : 'adet';
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      aria-pressed={active}
                      data-selected={active ? 'true' : 'false'}
                      onClick={() => setPrimaryVariantId(variant.id)}
                      class="sp-size-chip sp-transition"
                    >
                      <span>{variant.sizeLabel}</span>
                      <span class="rounded-md bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                        {formatNumber(variant.stockCount, lang)} {unitLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div class="flex items-center justify-between gap-4 pt-2">
            <span class="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
              <Icon name="shield" size={15} class="text-[var(--color-accent)]" />
              <span>{dict.trustNoPrepayment}</span>
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={!primaryProduct}
              class="sp-cta-glow inline-flex items-center justify-center gap-2 min-h-12 rounded-xl px-6 font-display text-base font-bold disabled:opacity-50 sp-transition"
            >
              <span>{dict.wizardNext}</span>
              <Icon name="arrow-right" size={18} />
            </button>
          </div>
        </section>
      )}

      {/* Step 2: Days, Add-ons, Fit & Coupon */}
      {step === 2 && (
        <section class="flex flex-col gap-5 sp-reveal">
          {/* Days */}
          <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-3">
              <div class="h-11 w-11 rounded-xl bg-[var(--color-surface-low)] flex items-center justify-center text-[var(--color-accent)]">
                <Icon name="calendar" size={20} />
              </div>
              <label for="wizard-days" class="font-display text-base font-bold text-[var(--color-text)]">
                {dict.wizardDaysLabel}
              </label>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                aria-label="-"
                onClick={() => setDays((d) => Math.max(1, d - 1))}
                class="touch-target rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
              >
                <Icon name="minus" size={18} />
              </button>
              <input
                id="wizard-days"
                name="days"
                type="number"
                min={1}
                max={60}
                value={days}
                onInput={(e) => {
                  const v = Number.parseInt((e.currentTarget as HTMLInputElement).value, 10);
                  if (Number.isFinite(v)) setDays(Math.min(60, Math.max(1, v)));
                }}
                class="h-11 w-20 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-center font-display text-lg font-bold text-[var(--color-text)]"
              />
              <button
                type="button"
                aria-label="+"
                onClick={() => setDays((d) => Math.min(60, d + 1))}
                class="touch-target rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
              >
                <Icon name="plus" size={18} />
              </button>
            </div>
          </div>

          {/* Add-ons */}
          {addonProducts.length > 0 && (
            <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-3.5">
              <h3 class="font-display text-base font-bold text-[var(--color-text)]">
                {dict.wizardAddonsLabel}
              </h3>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addonProducts.map((addon) => {
                  const checked = (addonQuantities[addon.id] ?? 0) > 0;
                  const addonVars = variants.filter(
                    (v) => v.productId === addon.id && v.stockCount > 0
                  );
                  return (
                    <div
                      key={addon.id}
                      class={`rounded-xl border p-4 flex flex-col gap-3 sp-transition ${
                        checked
                          ? 'border-[var(--color-accent)] bg-[var(--color-surface-elevated)]'
                          : 'border-[var(--color-border)]/60 bg-[var(--color-surface-low)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleAddon(addon.id)}
                        class="flex items-center justify-between gap-3 w-full min-h-11 text-start"
                      >
                        <div class="flex items-center gap-3">
                          <Icon name="helmet" size={20} class="text-[var(--color-accent)]" />
                          <div>
                            <p class="text-sm font-bold text-[var(--color-text)]">{addon.title}</p>
                            {showPrices && addon.priceDaily !== null && (
                              <p class="text-xs text-[var(--color-muted)]">
                                {formatCurrencyTRY(addon.priceDaily, lang)} {dict.perDay}
                              </p>
                            )}
                          </div>
                        </div>
                        <span
                          class={`h-6 w-6 rounded-lg border flex items-center justify-center ${
                            checked
                              ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-cta-text)]'
                              : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                          }`}
                        >
                          {checked && <Icon name="check" size={14} />}
                        </span>
                      </button>

                      {checked && addonVars.length > 0 && (
                        <div class="flex flex-wrap gap-2">
                          {addonVars.map((v) => {
                            const active = addonVariants[addon.id] === v.id;
                            return (
                              <button
                                key={v.id}
                                type="button"
                                aria-pressed={active}
                                data-selected={active ? 'true' : 'false'}
                                onClick={() =>
                                  setAddonVariants((prev) => ({ ...prev, [addon.id]: v.id }))
                                }
                                class="sp-size-chip sp-transition"
                              >
                                <span>{v.sizeLabel}</span>
                                <span class="rounded-md bg-[var(--color-accent)]/15 px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-accent)]">
                                  {formatNumber(v.stockCount, lang)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Optional Fit Measurements */}
          <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-3.5">
            <div class="flex items-center gap-2">
              <Icon name="ruler" size={18} class="text-[var(--color-accent)]" />
              <h3 class="font-display text-base font-bold text-[var(--color-text)]">
                {dict.wizardMeasurementsLabel}
              </h3>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <label class="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
                <span>{dict.wizardHeightLabel}</span>
                <input
                  id="wizard-height"
                  name="heightCm"
                  type="number"
                  min={80}
                  max={230}
                  placeholder="175"
                  value={heightCm}
                  onInput={(e) => setHeightCm((e.currentTarget as HTMLInputElement).value)}
                  class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm tabular-nums text-[#F4F6FA]"
                />
              </label>
              <label class="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
                <span>{dict.wizardWeightLabel}</span>
                <input
                  id="wizard-weight"
                  name="weightKg"
                  type="number"
                  min={15}
                  max={200}
                  placeholder="72"
                  value={weightKg}
                  onInput={(e) => setWeightKg((e.currentTarget as HTMLInputElement).value)}
                  class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm tabular-nums text-[#F4F6FA]"
                />
              </label>
              <label class="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
                <span>{dict.wizardShoeLabel}</span>
                <input
                  id="wizard-shoe"
                  name="shoeSize"
                  type="number"
                  min={20}
                  max={52}
                  placeholder="42"
                  value={shoeSize}
                  onInput={(e) => setShoeSize((e.currentTarget as HTMLInputElement).value)}
                  class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm tabular-nums text-[#F4F6FA]"
                />
              </label>
              <div class="flex flex-col gap-1.5">
                <span class="text-xs font-medium text-slate-400">
                  {lang === 'en' ? 'Skill' : lang === 'ru' ? 'Уровень' : lang === 'ar' ? 'المستوى' : 'Seviye'}
                </span>
                <div class="grid grid-cols-3 gap-1">
                  {(['beginner', 'intermediate', 'advanced'] as const).map((sk) => (
                    <button
                      key={sk}
                      type="button"
                      onClick={() => setSkillLevel(sk)}
                      class={`min-h-11 rounded-xl border text-[10px] font-bold uppercase cursor-pointer ${
                        skillLevel === sk
                          ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                          : 'border-white/10 bg-[#06080D] text-slate-400'
                      }`}
                    >
                      {sk === 'beginner' ? '1' : sk === 'intermediate' ? '2' : '3'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {(() => {
              const bootNum = Number(shoeSize) || 42;
              const rec = calculateAlpineSizing({
                heightCm: Number(heightCm) || 175,
                weightKg: Number(weightKg) || 72,
                bootEu: bootNum,
                skill: skillLevel,
                discipline: 'ski',
              });
              const mp = euToMondoPoint(bootNum);
              return (
                <div class="mt-1 flex flex-col gap-2.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-[11px] font-mono text-slate-400">
                        {lang === 'en' ? 'Helmet:' : lang === 'ru' ? 'Шлем:' : lang === 'ar' ? 'الخوذة:' : 'Kask:'}
                      </span>
                      {HELMET_SIZES.map((h) => (
                        <button
                          key={h.code}
                          type="button"
                          onClick={() => setHelmetCode(h.code)}
                          class={`rounded-lg border px-2 py-1 font-mono text-[10px] font-bold cursor-pointer ${
                            helmetCode === h.code
                              ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                              : 'border-white/10 bg-[#06080D] text-slate-400'
                          }`}
                        >
                          {h.label}
                        </button>
                      ))}
                    </div>
                    <div class="flex items-center gap-1.5">
                      <span class="text-[11px] font-mono text-slate-400">
                        {lang === 'en' ? 'Riders:' : lang === 'ru' ? 'Гостей:' : lang === 'ar' ? 'عدد:' : 'Kişi:'}
                      </span>
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setRiderCount(n)}
                          class={`h-7 w-7 rounded-lg border font-mono text-[11px] font-bold cursor-pointer ${
                            riderCount === n
                              ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                              : 'border-white/10 bg-[#06080D] text-slate-400'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/25 bg-[#06080D] px-4 py-2.5 font-mono text-xs tabular-nums">
                    <span class="text-slate-400">
                      {lang === 'en'
                        ? 'Recommended Fit:'
                        : lang === 'ru'
                          ? 'Рекомендация:'
                          : lang === 'ar'
                            ? 'المقاس المقترح:'
                            : 'Önerilen Kurulum:'}
                    </span>
                    <div class="flex flex-wrap items-center gap-4 text-[#F4F6FA]">
                      <span>Ski: <strong class="text-[#38BDF8]">{rec.skiLengthCm} cm</strong></span>
                      <span>Board: <strong class="text-[#38BDF8]">{rec.boardLengthCm}{rec.wideBoardAlert ? 'W' : ''} cm</strong></span>
                      <span>Boot: <strong class="text-[#38BDF8]">{bootNum} EU / {mp} MP</strong></span>
                      <span>Flex: <strong class="text-[#38BDF8]">{getLocalizedBootFlex(skillLevel, 'ski', rec.wideBoardAlert, lang)}</strong></span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Optional Coupon Code */}
          <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-2">
            <label for="wizard-coupon" class="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
              <Icon name="ticket" size={17} class="text-[var(--color-accent)]" />
              <span>{dict.wizardCouponLabel}</span>
            </label>
            <input
              id="wizard-coupon"
              name="couponCode"
              type="text"
              maxLength={32}
              placeholder={dict.wizardCouponPlaceholder}
              value={couponCode}
              onInput={(e) =>
                setCouponCode((e.currentTarget as HTMLInputElement).value.toUpperCase())
              }
              class="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 text-sm font-mono uppercase text-[var(--color-text)]"
            />
          </div>

          <div class="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleBack}
              class="inline-flex items-center justify-center gap-2 min-h-12 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
            >
              <Icon name="arrow-left" size={17} />
              <span>{dict.wizardBack}</span>
            </button>
            <button
              type="button"
              onClick={handleNext}
              class="inline-flex items-center justify-center gap-2 min-h-12 rounded-xl bg-[var(--color-cta)] px-6 font-display text-base font-bold text-[var(--color-cta-text)] hover:brightness-110 sp-transition"
            >
              <span>{dict.wizardNext}</span>
              <Icon name="arrow-right" size={18} />
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Contact, KVKK & Submit */}
      {step === 3 && (
        <form onSubmit={handleSubmit} class="flex flex-col gap-5 sp-reveal" noValidate>
          {/* Summary */}
          <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-3">
            <h3 class="font-display text-base font-bold text-[var(--color-text)]">
              {dict.wizardSummaryTitle}
            </h3>
            <div class="flex flex-col gap-1.5 text-sm text-[var(--color-muted)]">
              {primaryProduct && (
                <div class="flex items-center justify-between gap-2 text-[var(--color-text)]">
                  <span>
                    {primaryProduct.title} × {formatNumber(days, lang)}
                  </span>
                  {showPrices && primaryProduct.priceDaily !== null && (
                    <span>{formatCurrencyTRY(primaryProduct.priceDaily * days, lang)}</span>
                  )}
                </div>
              )}
              {addonProducts
                .filter((a) => (addonQuantities[a.id] ?? 0) > 0)
                .map((addon) => (
                  <div key={addon.id} class="flex items-center justify-between gap-2">
                    <span>
                      + {addon.title} × {formatNumber(days, lang)}
                    </span>
                    {showPrices && addon.priceDaily !== null && (
                      <span>{formatCurrencyTRY(addon.priceDaily * days, lang)}</span>
                    )}
                  </div>
                ))}
            </div>

            <div class="border-t border-[var(--color-border)]/40 pt-3 flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-[var(--color-text)]">
                {dict.wizardEstimatedTotal}
              </span>
              {showPrices && pricing ? (
                <span class="font-display text-xl font-extrabold text-[var(--color-accent)]">
                  {formatCurrencyTRY(pricing.finalTotal, lang)}
                </span>
              ) : (
                <span class="text-xs font-medium text-[var(--color-muted)]">
                  {dict.priceOnRequest}
                </span>
              )}
            </div>
            {showPrices && <p class="text-xs text-[var(--color-muted)]">{dict.demoDisclaimer}</p>}
          </div>

          {/* Customer Fields (NO T.C. Kimlik No) */}
          <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label class="flex flex-col gap-1.5 text-sm font-medium text-[var(--color-text)]">
                <span>{dict.wizardNameLabel} *</span>
                <input
                  id="wizard-full-name"
                  name="customerName"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  value={customerName}
                  onInput={(e) => setCustomerName((e.currentTarget as HTMLInputElement).value)}
                  class="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 text-sm text-[var(--color-text)]"
                />
              </label>

              <label class="flex flex-col gap-1.5 text-sm font-medium text-[var(--color-text)]">
                <span>{dict.wizardPhoneLabel} *</span>
                <input
                  id="wizard-phone"
                  name="customerPhone"
                  type="tel"
                  required
                  minLength={10}
                  maxLength={20}
                  autoComplete="tel"
                  placeholder="05XX XXX XX XX"
                  value={customerPhone}
                  onInput={(e) => setCustomerPhone((e.currentTarget as HTMLInputElement).value)}
                  class="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 text-sm text-[var(--color-text)]"
                />
              </label>
            </div>

            <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)]/50 bg-[var(--color-surface-low)] p-3">
              <input
                id="wizard-student"
                name="isStudent"
                type="checkbox"
                checked={isStudent}
                onChange={(e) => setIsStudent((e.currentTarget as HTMLInputElement).checked)}
                class="mt-1 h-5 w-5 rounded accent-[var(--color-accent)] shrink-0"
              />
              <span class="text-sm text-[var(--color-text)]">{dict.wizardStudentLabel}</span>
            </label>

            {/* KVKK Mandatory Consent */}
            <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)] p-3">
              <input
                id="wizard-kvkk"
                name="kvkkConsent"
                type="checkbox"
                required
                checked={kvkkConsent}
                onChange={(e) => setKvkkConsent((e.currentTarget as HTMLInputElement).checked)}
                class="mt-1 h-5 w-5 rounded accent-[var(--color-accent)] shrink-0"
              />
              <span class="text-xs sm:text-sm text-[var(--color-text)] leading-relaxed">
                {dict.kvkkConsentLabel} *
              </span>
            </label>

            {/* Separate Optional Marketing Consent */}
            <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)]/40 bg-[var(--color-surface-low)]/60 p-3">
              <input
                id="wizard-marketing"
                name="marketingConsent"
                type="checkbox"
                checked={marketingConsent}
                onChange={(e) =>
                  setMarketingConsent((e.currentTarget as HTMLInputElement).checked)
                }
                class="mt-1 h-5 w-5 rounded accent-[var(--color-accent)] shrink-0"
              />
              <span class="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                {dict.marketingConsentLabel}
              </span>
            </label>

            <p class="text-xs text-[var(--color-muted)] flex items-center gap-1.5">
              <Icon name="shield" size={14} class="text-[var(--color-accent)]" />
              <span>{dict.noTcNote}</span>
            </p>

            {turnstileSiteKey && (
              <div class="pt-1">
                <div ref={turnstileRef} />
              </div>
            )}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleBack}
              class="inline-flex items-center justify-center gap-2 min-h-12 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
            >
              <Icon name="arrow-left" size={17} />
              <span>{dict.wizardBack}</span>
            </button>

            <div class="flex flex-wrap items-center gap-2.5">
              {(() => {
                const waDigits = normalizeWhatsAppPhone(shopWhatsapp);
                if (!waDigits) return null;
                const prodTitle = rentalProducts.find((p) => p.id === primaryProductId)?.title ?? 'Ski/Board';
                const unitDay = lang === 'en' ? 'days' : lang === 'ru' ? 'дн.' : lang === 'ar' ? 'أيام' : 'gün';
                const unitRider = lang === 'en' ? 'riders' : lang === 'ru' ? 'чел.' : lang === 'ar' ? 'أشخاص' : 'kişi';
                const quickMsg = `${shopName}: ${prodTitle} (${days} ${unitDay}, ${riderCount} ${unitRider}, ${heightCm || '175'}cm, ${weightKg || '72'}kg, ${shoeSize || '42'} EU, ${helmetCode})`;
                return (
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(quickMsg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center justify-center gap-2 min-h-12 rounded-full border border-white/15 bg-[#06080D] px-4 text-xs font-bold text-[#F4F6FA] hover:border-[#38BDF8]/55 sp-transition"
                  >
                    <Icon name="message" size={15} class="text-[#38BDF8]" />
                    <span>WhatsApp</span>
                  </a>
                );
              })()}
              <SnowCapButton
                type="submit"
                disabled={submitting}
                variant="primary"
                icon="ski"
                label={submitting ? dict.wizardSubmitting : dict.wizardSubmit}
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
