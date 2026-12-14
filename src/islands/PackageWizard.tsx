import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { HotelDeliveryInfo, Lang, ProductCategory } from '../lib/types';
import { formatNumber, t } from '../lib/i18n';
import { trackStorefrontEvent } from '../lib/analytics-client';
import { useCurrency } from '../lib/currency-client';
import { calculatePackageQuote, DEFAULT_DAMAGE_PROTECTION_FEE_PER_RIDER } from '../lib/pricing';
import { renderQrSvg } from '../lib/qr';
import {
  calculateAlpineSizing,
  euToMondoPoint,
  getLocalizedBootFlex,
  HELMET_SIZES,
  type AlpineSkillLevel,
} from '../lib/sizing';
import { triggerSnowPuff } from '../lib/snowPhysics';
import { buildWhatsAppBookingUrl, normalizeWhatsAppPhone } from '../lib/whatsapp';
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
  isDemo?: boolean;
  initialProductId?: string;
  initialVariantId?: string;
  initialPackageSlug?: string;
  initialHeight?: string;
  initialWeight?: string;
  initialBoot?: string;
  initialHelmet?: string;
  initialSkill?: string;
  initialDiscipline?: string;
  initialPiste?: 'blue' | 'red' | 'black';
  initialDays?: number;
  initialStep?: 1 | 2 | 3;
  peakModeEnabled?: boolean;
  peakMultiplierPercent?: number;
  peakModeNote?: string | null;
  groupDiscountPercent?: number;
  hotelDeliveryEnabled?: boolean;
  hotelDeliveryFee?: number;
  damageProtectionFee?: number;
}

interface WizardDraft {
  step: 1 | 2 | 3;
  primaryProductId: string;
  primaryVariantId: string;
  days: number;
  riderCount: number;
  addonQuantities: Record<string, number>;
  addonVariants: Record<string, string>;
  heightCm: string;
  weightKg: string;
  shoeSize: string;
  helmetCode: string;
  skillLevel: AlpineSkillLevel;
  selectedPiste?: 'blue' | 'red' | 'black';
  damageProtection: boolean;
  hotelDelivery: boolean;
  hotelChoice: string;
  customHotelName: string;
  hotelRoomNote: string;
  hotelWindow: 'morning' | 'evening';
  couponCode: string;
}

type EquipmentType = 'ski' | 'snowboard' | 'kids';

interface ParticipantDraft {
  heightCm: number;
  equipmentType: EquipmentType;
  productId: string;
  variantId: string;
  addonProductIds: string[];
}

function inferEquipmentType(title: string): EquipmentType {
  const value = title.toLowerCase();
  if (value.includes('snowboard') || value.includes('burton') || value.includes('сноуборд') || value.includes('سنوبورد')) {
    return 'snowboard';
  }
  if (value.includes('kid') || value.includes('child') || value.includes('junior') || value.includes('çocuk') || value.includes('дет') || value.includes('أطفال')) {
    return 'kids';
  }
  return 'ski';
}

function matchesEquipmentType(product: WizardProductItem, type: EquipmentType): boolean {
  return inferEquipmentType(product.title) === type;
}

function recommendVariantForMember(
  heightCm: number,
  productId: string,
  variants: WizardVariantItem[]
): WizardVariantItem | undefined {
  const available = variants.filter((variant) => variant.productId === productId && variant.stockCount > 0);
  const numeric = available
    .map((variant) => {
      const match = variant.sizeLabel.match(/(\d{2,3})/);
      return match ? { variant, value: Number.parseInt(match[1]!, 10) } : null;
    })
    .filter((item): item is { variant: WizardVariantItem; value: number } => Boolean(item));
  if (numeric.length) {
    const target = Math.max(80, Math.min(185, heightCm - 15));
    numeric.sort((a, b) => Math.abs(a.value - target) - Math.abs(b.value - target));
    return numeric[0]?.variant;
  }
  const letter = heightCm < 168 ? 's' : heightCm <= 182 ? 'm' : 'l';
  return available.find((variant) => variant.sizeLabel.trim().toLowerCase() === letter) ?? available[0];
}

const PALANDOKEN_HOTELS = [
  'Sway Hotels',
  'Polat Palandöken',
  'Dedeman Palandöken',
  'Xanadu Snow White',
  'Palan Hotel',
] as const;

const PASS_STORAGE_KEY = 'sp_saved_passes_v1';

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

function matchProductBySlug(
  rentalProducts: WizardProductItem[],
  slugRaw: string
): WizardProductItem | undefined {
  const slug = slugRaw.toLowerCase().trim();
  if (!slug) return undefined;

  if (slug === 'economy-kayak' || slug.includes('economy') || slug.includes('ekonomi')) {
    return rentalProducts.find((p) => {
      const t = p.title.toLowerCase();
      return (
        t.includes('rossignol') ||
        t.includes('ekonomi') ||
        t.includes('economy') ||
        t.includes('эконом') ||
        p.title.includes('اقتصادي')
      );
    });
  }
  if (slug === 'performance-kayak' || slug.includes('performance') || slug.includes('performans')) {
    return rentalProducts.find((p) => {
      const t = p.title.toLowerCase();
      return (
        t.includes('salomon') ||
        t.includes('performans') ||
        t.includes('performance') ||
        t.includes('перформанс') ||
        p.title.includes('أداء')
      );
    });
  }
  if (slug === 'pro-vip-head' || slug.includes('vip') || slug.includes('head')) {
    return rentalProducts.find((p) => {
      const t = p.title.toLowerCase();
      return t.includes('head') || t.includes('supershape') || t.includes('vip');
    });
  }
  if (slug === 'burton-snowboard' || slug.includes('board') || slug.includes('burton')) {
    return rentalProducts.find((p) => {
      const t = p.title.toLowerCase();
      return (
        t.includes('burton') ||
        t.includes('snowboard') ||
        t.includes('board') ||
        t.includes('сноуборд') ||
        p.title.includes('سنوبورد')
      );
    });
  }
  if (slug === 'cocuk-set' || slug.includes('cocuk') || slug.includes('junior') || slug.includes('kid')) {
    return rentalProducts.find((p) => {
      const t = p.title.toLowerCase();
      return (
        t.includes('junior') ||
        t.includes('çocuk') ||
        t.includes('kid') ||
        t.includes('детск') ||
        p.title.includes('أطفال')
      );
    });
  }
  return undefined;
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
  isDemo = false,
  initialProductId,
  initialVariantId,
  initialPackageSlug,
  initialHeight,
  initialWeight,
  initialBoot,
  initialHelmet,
  initialSkill,
  initialDiscipline,
  initialPiste,
  initialDays = 2,
  initialStep = 1,
  peakModeEnabled = false,
  peakMultiplierPercent = 15,
  peakModeNote = null,
  groupDiscountPercent = 10,
  hotelDeliveryEnabled = true,
  hotelDeliveryFee = 0,
  damageProtectionFee = DEFAULT_DAMAGE_PROTECTION_FEE_PER_RIDER,
}: PackageWizardProps) {
  const dict = t(lang);
  const currency = useCurrency(lang);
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
      const matched = matchProductBySlug(rentalProducts, initialPackageSlug);
      if (matched) return matched.id;
    }
    if (initialDiscipline) {
      const d = initialDiscipline.toLowerCase();
      if (d === 'snowboard') {
        const board = matchProductBySlug(rentalProducts, 'burton-snowboard');
        if (board) return board.id;
      } else if (d === 'kids') {
        const kids = matchProductBySlug(rentalProducts, 'cocuk-set');
        if (kids) return kids.id;
      } else if (d === 'ski') {
        const perf = matchProductBySlug(rentalProducts, 'performance-kayak');
        if (perf) return perf.id;
      }
    }
    const featured = rentalProducts.find((p) => p.isFeatured);
    return featured?.id ?? rentalProducts[0]?.id ?? '';
  }, [initialProductId, initialPackageSlug, initialDiscipline, rentalProducts]);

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
  const [riderCount, setRiderCount] = useState<number>(1);
  const [participants, setParticipants] = useState<ParticipantDraft[]>(() => [{
    heightCm: Number(initialHeight) || 175,
    equipmentType: inferEquipmentType(rentalProducts.find((product) => product.id === defaultPrimaryId)?.title ?? ''),
    productId: defaultPrimaryId,
    variantId: defaultVariantId,
    addonProductIds: [],
  }]);
  const [addonQuantities, setAddonQuantities] = useState<Record<string, number>>(initialAddons);
  const [addonVariants, setAddonVariants] = useState<Record<string, string>>({});
  const [heightCm, setHeightCm] = useState<string>(initialHeight ?? '');
  const [weightKg, setWeightKg] = useState<string>(initialWeight ?? '');
  const [shoeSize, setShoeSize] = useState<string>(initialBoot ?? '');
  const [helmetCode, setHelmetCode] = useState<string>(initialHelmet ?? 'M');
  const [skillLevel, setSkillLevel] = useState<AlpineSkillLevel>(
    initialSkill === 'beginner' || initialSkill === 'advanced' ? initialSkill : 'intermediate'
  );
  const [selectedPiste, setSelectedPiste] = useState<'blue' | 'red' | 'black' | undefined>(
    initialPiste
  );
  const [damageProtection, setDamageProtection] = useState<boolean>(false);
  const [hotelDelivery, setHotelDelivery] = useState<boolean>(false);
  const [hotelChoice, setHotelChoice] = useState<string>(PALANDOKEN_HOTELS[0]);
  const [customHotelName, setCustomHotelName] = useState<string>('');
  const [hotelRoomNote, setHotelRoomNote] = useState<string>('');
  const [hotelWindow, setHotelWindow] = useState<'morning' | 'evening'>('morning');
  const [couponCode, setCouponCode] = useState<string>('');

  useEffect(() => {
    setParticipants((current) => {
      const next = current.slice(0, riderCount);
      while (next.length < riderCount) {
        const type = inferEquipmentType(rentalProducts.find((product) => product.id === primaryProductId)?.title ?? '');
        next.push({
          heightCm: 175,
          equipmentType: type,
          productId: primaryProductId,
          variantId: '',
          addonProductIds: [],
        });
      }
      return next;
    });
  }, [riderCount, primaryProductId, rentalProducts]);

  useEffect(() => {
    const parsedHeight = Number.parseInt(heightCm, 10);
    if (!Number.isFinite(parsedHeight)) return;
    setParticipants((current) => current.map((person, index) =>
      index === 0 && person.heightCm !== parsedHeight
        ? { ...person, heightCm: parsedHeight, variantId: '' }
        : person
    ));
  }, [heightCm]);

  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [isStudent, setIsStudent] = useState<boolean>(false);
  const [kvkkConsent, setKvkkConsent] = useState<boolean>(false);
  const [marketingConsent, setMarketingConsent] = useState<boolean>(false);

  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [whatsappPreview, setWhatsappPreview] = useState<{ url: string; message: string } | null>(null);
  const [draftRestored, setDraftRestored] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      // Remove legacy sessionStorage draft if present
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }

      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<WizardDraft>;
        const search = new URLSearchParams(window.location.search);
        const hasUrlProduct = Boolean(
          initialProductId || initialPackageSlug || initialDiscipline
        );
        const hasUrlVariant = Boolean(initialVariantId);
        const hasUrlDays = search.has('days');
        const hasUrlStep = search.has('step');
        const hasUrlSkill = Boolean(initialSkill);
        const hasUrlHeight = Boolean(initialHeight);
        const hasUrlWeight = Boolean(initialWeight);
        const hasUrlBoot = Boolean(initialBoot);
        const hasUrlHelmet = Boolean(initialHelmet);
        const hasUrlPiste = Boolean(initialPiste);

        let restoredAny = false;

        if (
          !hasUrlProduct &&
          parsed.primaryProductId &&
          rentalProducts.some((p) => p.id === parsed.primaryProductId)
        ) {
          setPrimaryProductId(parsed.primaryProductId);
          restoredAny = true;
        }
        if (!hasUrlVariant && !hasUrlProduct && parsed.primaryVariantId) {
          setPrimaryVariantId(parsed.primaryVariantId);
        }
        if (!hasUrlDays && typeof parsed.days === 'number' && parsed.days >= 1 && parsed.days <= 60) {
          setDays(parsed.days);
          restoredAny = true;
        }
        if (typeof parsed.riderCount === 'number' && parsed.riderCount >= 1 && parsed.riderCount <= 10) {
          setRiderCount(parsed.riderCount);
          restoredAny = true;
        }
        if (!initialProductId && parsed.addonQuantities && typeof parsed.addonQuantities === 'object') {
          setAddonQuantities(parsed.addonQuantities);
        }
        if (parsed.addonVariants && typeof parsed.addonVariants === 'object') {
          setAddonVariants(parsed.addonVariants);
        }
        if (!hasUrlHeight && typeof parsed.heightCm === 'string' && parsed.heightCm) {
          setHeightCm(parsed.heightCm);
        }
        if (!hasUrlWeight && typeof parsed.weightKg === 'string' && parsed.weightKg) {
          setWeightKg(parsed.weightKg);
        }
        if (!hasUrlBoot && typeof parsed.shoeSize === 'string' && parsed.shoeSize) {
          setShoeSize(parsed.shoeSize);
        }
        if (!hasUrlHelmet && typeof parsed.helmetCode === 'string' && parsed.helmetCode) {
          setHelmetCode(parsed.helmetCode);
        }
        if (
          !hasUrlSkill &&
          (parsed.skillLevel === 'beginner' ||
            parsed.skillLevel === 'intermediate' ||
            parsed.skillLevel === 'advanced')
        ) {
          setSkillLevel(parsed.skillLevel);
        }
        if (
          !hasUrlPiste &&
          (parsed.selectedPiste === 'blue' ||
            parsed.selectedPiste === 'red' ||
            parsed.selectedPiste === 'black')
        ) {
          setSelectedPiste(parsed.selectedPiste);
        }
        if (typeof parsed.damageProtection === 'boolean') {
          setDamageProtection(parsed.damageProtection);
        }
        if (hotelDeliveryEnabled && typeof parsed.hotelDelivery === 'boolean') {
          setHotelDelivery(parsed.hotelDelivery);
        }
        if (typeof parsed.hotelChoice === 'string' && parsed.hotelChoice) {
          setHotelChoice(parsed.hotelChoice);
        }
        if (typeof parsed.customHotelName === 'string') {
          setCustomHotelName(parsed.customHotelName);
        }
        if (typeof parsed.hotelRoomNote === 'string') {
          setHotelRoomNote(parsed.hotelRoomNote);
        }
        if (parsed.hotelWindow === 'morning' || parsed.hotelWindow === 'evening') {
          setHotelWindow(parsed.hotelWindow);
        }
        if (typeof parsed.couponCode === 'string') {
          setCouponCode(parsed.couponCode);
        }
        if (!hasUrlStep && (parsed.step === 1 || parsed.step === 2 || parsed.step === 3)) {
          setStep(parsed.step);
        }

        if (restoredAny && !hasUrlProduct) {
          setDraftRestored(true);
        }
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);
  }, [
    storageKey,
    initialProductId,
    initialVariantId,
    initialPackageSlug,
    initialDiscipline,
    initialSkill,
    initialHeight,
    initialWeight,
    initialBoot,
    initialHelmet,
    initialPiste,
    hotelDeliveryEnabled,
    rentalProducts,
  ]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const draft: WizardDraft = {
        step,
        primaryProductId,
        primaryVariantId,
        days,
        riderCount,
        addonQuantities,
        addonVariants,
        heightCm,
        weightKg,
        shoeSize,
        helmetCode,
        skillLevel,
        selectedPiste,
        damageProtection,
        hotelDelivery,
        hotelChoice,
        customHotelName,
        hotelRoomNote,
        hotelWindow,
        couponCode,
      };
      localStorage.setItem(storageKey, JSON.stringify(draft));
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
    riderCount,
    addonQuantities,
    addonVariants,
    heightCm,
    weightKg,
    shoeSize,
    helmetCode,
    skillLevel,
    selectedPiste,
    damageProtection,
    hotelDelivery,
    hotelChoice,
    customHotelName,
    hotelRoomNote,
    hotelWindow,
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
    const groupCounts = new Map<string, number>();
    for (const person of participants) {
      if (person.productId) {
        groupCounts.set(person.productId, (groupCounts.get(person.productId) ?? 0) + 1);
      }
      for (const addonId of person.addonProductIds) {
        groupCounts.set(addonId, (groupCounts.get(addonId) ?? 0) + 1);
      }
    }
    for (const [productId, quantity] of groupCounts) {
      const product = products.find((item) => item.id === productId);
      if (product) items.push({ productId, quantity, unitPriceDaily: product.priceDaily ?? 0 });
    }
    if (primaryProduct && participants.length === 0) {
      items.push({
        productId: primaryProduct.id,
        quantity: riderCount,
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
  }, [primaryProduct, riderCount, addonProducts, addonQuantities, participants, products]);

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

  const activeHotelDelivery = hotelDeliveryEnabled && hotelDelivery;
  const resolvedHotelName =
    hotelChoice === '__custom__' ? customHotelName.trim() : hotelChoice;

  const quote = useMemo(() => {
    if (!showPrices || selectedItemsForPricing.length === 0) return null;
    return calculatePackageQuote({
      items: selectedItemsForPricing,
      days,
      riderCount,
      campaignDiscountPercent: bestCampaignDiscount,
      groupDiscountPercent,
      damageProtection,
      damageProtectionFeePerRider: damageProtectionFee,
      hotelDelivery: activeHotelDelivery,
      hotelDeliveryFee,
      peakModeEnabled,
      peakMultiplierPercent,
    });
  }, [
    showPrices,
    selectedItemsForPricing,
    days,
    riderCount,
    bestCampaignDiscount,
    groupDiscountPercent,
    damageProtection,
    damageProtectionFee,
    activeHotelDelivery,
    hotelDeliveryFee,
    peakModeEnabled,
    peakMultiplierPercent,
  ]);

  const directWhatsappUrl = useMemo(() => {
    const waDigits = normalizeWhatsAppPhone(shopWhatsapp);
    if (!waDigits) return null;

    const items: Array<{ title: string; size?: string; quantity: number }> = [];
    if (primaryProduct) {
      const vLabel = primaryVariants.find((v) => v.id === primaryVariantId)?.sizeLabel;
      items.push({
        title: primaryProduct.title,
        size: vLabel,
        quantity: riderCount,
      });
    }
    for (const addon of addonProducts) {
      const qty = addonQuantities[addon.id] ?? 0;
      if (qty > 0) {
        const avId = addonVariants[addon.id];
        const avLabel = variants.find((v) => v.id === avId)?.sizeLabel;
        items.push({
          title: addon.title,
          size: avLabel,
          quantity: qty,
        });
      }
    }

    const parsedHeight = heightCm.trim() ? Number.parseInt(heightCm.trim(), 10) : undefined;
    const parsedWeight = weightKg.trim() ? Number.parseInt(weightKg.trim(), 10) : undefined;
    const parsedShoe = shoeSize.trim() ? Number.parseInt(shoeSize.trim(), 10) : undefined;

    return buildWhatsAppBookingUrl({
      shopWhatsapp,
      shopName,
      lang,
      leadId: 'DRAFT',
      customerName: customerName.trim() || '-',
      items,
      days,
      estimatedTotal: showPrices && quote ? quote.finalTotal : null,
      riderCount,
      discountPercent: quote?.discountPercent,
      discountAmount: quote?.discountAmount,
      damageProtection,
      hotelDelivery:
        activeHotelDelivery && resolvedHotelName.length >= 2
          ? {
              hotelName: resolvedHotelName,
              roomOrNote: hotelRoomNote.trim() || undefined,
              window: hotelWindow,
            }
          : null,
      measurements: {
        ...(Number.isFinite(parsedHeight) ? { heightCm: parsedHeight } : {}),
        ...(Number.isFinite(parsedWeight) ? { weightKg: parsedWeight } : {}),
        ...(Number.isFinite(parsedShoe) ? { shoeSize: parsedShoe } : {}),
        skillLevel,
        groupCount: riderCount,
      },
    });
  }, [
    shopWhatsapp,
    shopName,
    lang,
    primaryProduct,
    primaryVariants,
    primaryVariantId,
    riderCount,
    addonProducts,
    addonQuantities,
    addonVariants,
    variants,
    heightCm,
    weightKg,
    shoeSize,
    customerName,
    days,
    showPrices,
    quote,
    damageProtection,
    activeHotelDelivery,
    resolvedHotelName,
    hotelRoomNote,
    hotelWindow,
    skillLevel,
  ]);

  const wizardRef = useRef<HTMLDivElement>(null);
  const hasUserSteppedRef = useRef(false);

  const navigateToStep = (nextStep: 1 | 2 | 3) => {
    hasUserSteppedRef.current = true;
    setStep(nextStep);
  };

  useEffect(() => {
    if (!hasUserSteppedRef.current) return;
    hasUserSteppedRef.current = false;
    window.requestAnimationFrame(() => {
      wizardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [step]);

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
      navigateToStep(2);
    } else if (step === 2) {
      if (activeHotelDelivery && resolvedHotelName.length < 2) {
        setErrorMsg(dict.errValidation);
        return;
      }
      navigateToStep(3);
    }
  };

  const handleBack = () => {
    setErrorMsg('');
    if (step === 2) navigateToStep(1);
    else if (step === 3) navigateToStep(2);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setErrorMsg('');

    if (!primaryProduct) {
      setErrorMsg(dict.errValidation);
      navigateToStep(1);
      return;
    }

    if (activeHotelDelivery && resolvedHotelName.length < 2) {
      setErrorMsg(dict.errValidation);
      navigateToStep(2);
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

    const itemsPayload: Array<{ productId: string; variantId?: string; quantity: number }> = [];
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
    const participantPayload = participants.map((person) => {
      const recommended = recommendVariantForMember(person.heightCm, person.productId, variants);
      const selected = variants.find((variant) =>
        variant.id === person.variantId &&
        variant.productId === person.productId &&
        variant.stockCount > 0
      );
      return {
        heightCm: person.heightCm,
        equipmentType: person.equipmentType,
        productId: person.productId,
        ...((selected ?? recommended) ? { variantId: (selected ?? recommended)!.id } : {}),
        addonProductIds: person.addonProductIds,
      };
    });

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

    const hotelPayload =
      activeHotelDelivery && resolvedHotelName.length >= 2
        ? {
            enabled: true,
            hotelName: resolvedHotelName,
            ...(hotelRoomNote.trim() ? { roomOrNote: hotelRoomNote.trim() } : {}),
            window: hotelWindow,
          }
        : undefined;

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
          riderCount: participantPayload.length,
          participants: participantPayload,
          groupDiscountPercent:
            quote?.groupDiscountPercent ??
            (participantPayload.length >= 3 ? groupDiscountPercent : 0),
          damageProtection,
          items: itemsPayload,
          ...(hotelPayload ? { hotelDelivery: hotelPayload } : {}),
          ...(selectedPiste ? { selectedPiste } : {}),
          ...(measurements && Object.keys(measurements).length > 0 ? { measurements } : {}),
          ...(cleanCoupon ? { couponCode: cleanCoupon } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        token?: string;
        reservationCode?: string;
        estimatedTotal?: number | null;
        passSummary?: {
          items?: Array<{ title: string; size?: string | null; quantity: number }>;
          hotelDelivery?: HotelDeliveryInfo | null;
          damageProtection?: boolean;
          riderCount?: number;
          days?: number;
        };
        whatsappUrl?: string | null;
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

      const reservationCode =
        data.reservationCode || `SP-${data.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
      trackStorefrontEvent('whatsapp_order_click', lang, {
        estimatedTotal: data.estimatedTotal ?? 0,
      });

      // Persist signed pass summary + scannable inline SVG QR into localStorage before redirect
      try {
        const primaryVariantLabel =
          primaryVariants.find((v) => v.id === primaryVariantId)?.sizeLabel ?? null;
        const passItems = data.passSummary?.items ?? [
          {
            title: primaryProduct.title,
            size: primaryVariantLabel,
            quantity: riderCount,
          },
          ...addonProducts
            .filter((a) => (addonQuantities[a.id] ?? 0) > 0)
            .map((a) => ({
              title: a.title,
              size: variants.find((v) => v.id === addonVariants[a.id])?.sizeLabel ?? null,
              quantity: addonQuantities[a.id] ?? 1,
            })),
        ];

        const qrSvg = renderQrSvg(reservationCode, { size: 160 });
        const passRecord = {
          id: data.id,
          token: data.token,
          reservationCode,
          createdAt: new Date().toISOString(),
          shopName,
          days,
          riderCount,
          estimatedTotal:
            data.estimatedTotal !== undefined
              ? data.estimatedTotal
              : showPrices && quote
                ? quote.finalTotal
                : null,
          items: passItems,
          hotelDelivery:
            data.passSummary?.hotelDelivery ??
            (hotelPayload
              ? {
                  ...hotelPayload,
                  fee: hotelDeliveryFee,
                }
              : null),
          damageProtection,
          qrSvg,
          lang,
        };

        const existingRaw = localStorage.getItem(PASS_STORAGE_KEY);
        const existing = existingRaw ? (JSON.parse(existingRaw) as Array<{ id: string }>) : [];
        const filtered = Array.isArray(existing)
          ? existing.filter((entry) => entry && entry.id !== passRecord.id)
          : [];
        localStorage.setItem(
          PASS_STORAGE_KEY,
          JSON.stringify([passRecord, ...filtered].slice(0, 5))
        );
      } catch {
        // Ignore storage errors
      }

      try {
        localStorage.removeItem(storageKey);
        sessionStorage.removeItem(storageKey);
      } catch {
        // Ignore
      }

      if (isDemo && data.whatsappUrl && /^https:\/\/wa\.me\/\d+(?:\?.*)?$/.test(data.whatsappUrl)) {
        const url = new URL(data.whatsappUrl);
        setWhatsappPreview({
          url: data.whatsappUrl,
          message: url.searchParams.get('text') ?? '',
        });
        return;
      }

      if (data.whatsappUrl && /^https:\/\/wa\.me\/\d+(?:\?.*)?$/.test(data.whatsappUrl)) {
        window.location.assign(data.whatsappUrl);
        return;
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
    <div ref={wizardRef} class="package-wizard-root mx-auto w-full min-w-0 max-w-3xl scroll-mt-24 flex flex-col gap-6 pb-20 sm:pb-6">
      {/* Peak Season Scarcity Banner */}
      {peakModeEnabled && (
        <div class="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-200">
            <span class="h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span>{peakModeNote?.trim() || dict.peakModeDefaultBadge}</span>
          </div>
          {peakMultiplierPercent > 0 && (
            <span class="rounded-full border border-amber-400/35 bg-[#06080D]/80 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
              +{formatNumber(peakMultiplierPercent, lang)}%
            </span>
          )}
        </div>
      )}

      {/* Draft Restored Notice */}
      {draftRestored && (
        <div class="rounded-2xl border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-slate-200">
          <span>{dict.wizardDraftRestoredNote}</span>
          <button
            type="button"
            onClick={() => setDraftRestored(false)}
            aria-label="Close"
            class="text-slate-400 hover:text-[#F4F6FA]"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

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
          class="rounded-2xl border border-[var(--color-danger)]/50 bg-[var(--color-error-container)]/40 px-4 py-3.5 text-sm text-[var(--color-on-error-container)] flex flex-col gap-3"
        >
          <div class="flex items-center gap-2.5">
            <Icon name="alert" size={18} class="text-[var(--color-danger)] shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {directWhatsappUrl && (
            <a
              href={directWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 sp-transition"
            >
              <Icon name="message" size={15} class="text-emerald-300" />
              <span>{dict.wizardInstantWhatsapp}</span>
            </a>
          )}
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
                const titleLower = product.title.toLowerCase();
                const isBoard =
                  titleLower.includes('board') ||
                  titleLower.includes('burton') ||
                  titleLower.includes('сноуборд') ||
                  product.title.includes('سنوبورد');
                return (
                  <FrostMeltCard
                    key={product.id}
                    featured={selected || product.isFeatured}
                    snowDusted={product.isFeatured}
                    topoLines
                    className={`!p-0 ${selected ? 'ring-1 ring-[#38BDF8]/70' : ''}`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={(e) => {
                        setPrimaryProductId(product.id);
                        setParticipants((current) => current.map((person, index) =>
                          index === 0
                            ? {
                                ...person,
                                productId: product.id,
                                equipmentType: inferEquipmentType(product.title),
                                variantId: '',
                              }
                            : person
                        ));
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
                            {currency.format(product.priceDaily)}{' '}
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
                      onClick={() => {
                        setPrimaryVariantId(variant.id);
                        setParticipants((current) => current.map((person, index) =>
                          index === 0 ? { ...person, variantId: variant.id } : person
                        ));
                      }}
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

      {/* Step 2: Days, Riders, Add-ons, Protection, Hotel Delivery, Fit & Coupon */}
      {step === 2 && (
        <section class="flex flex-col gap-5 sp-reveal">
          {/* Days & Group Rider Count */}
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="h-11 w-11 rounded-xl bg-[var(--color-surface-low)] flex items-center justify-center text-[var(--color-accent)] shrink-0">
                  <Icon name="calendar" size={20} />
                </div>
                <div>
                  <label for="wizard-days" class="font-display text-base font-bold text-[var(--color-text)]">
                    {dict.wizardDaysLabel}
                  </label>
                  <p class="text-[11px] text-[#38BDF8]">{dict.wizardMultiDayDiscountNote}</p>
                </div>
              </div>

              <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)] items-center gap-2 pt-1">
                <button
                  type="button"
                  aria-label="-"
                  onClick={() => setDays((d) => Math.max(1, d - 1))}
                  class="touch-target inline-flex min-h-11 w-full min-w-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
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
                  class="h-11 w-full min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-center font-display text-base font-bold text-[var(--color-text)]"
                />
                <button
                  type="button"
                  aria-label="+"
                  onClick={() => setDays((d) => Math.min(60, d + 1))}
                  class="touch-target inline-flex min-h-11 w-full min-w-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
                >
                  <Icon name="plus" size={18} />
                </button>
              </div>
            </div>

            <div class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col justify-between gap-3">
              <div class="flex items-center gap-3">
                <div class="h-11 w-11 rounded-xl bg-[var(--color-surface-low)] flex items-center justify-center text-[var(--color-accent)] shrink-0">
                  <Icon name="user" size={20} />
                </div>
                <div>
                  <label for="wizard-riders" class="font-display text-base font-bold text-[var(--color-text)]">
                    {dict.wizardRidersLabel}
                  </label>
                  <p class="text-[11px] text-[#38BDF8]">{dict.wizardGroupDiscountNote}</p>
                </div>
              </div>

              <div class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 pt-1">
                <button
                  type="button"
                  aria-label="-"
                  onClick={() => setRiderCount((r) => Math.max(1, r - 1))}
                  class="touch-target inline-flex min-h-11 w-full min-w-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
                >
                  <Icon name="minus" size={18} />
                </button>
                <div class="flex min-w-0 items-center justify-end gap-2">
                  <input
                    id="wizard-riders"
                    name="riderCount"
                    type="number"
                    min={1}
                    max={10}
                    value={riderCount}
                    onInput={(e) => {
                      const v = Number.parseInt((e.currentTarget as HTMLInputElement).value, 10);
                      if (Number.isFinite(v)) setRiderCount(Math.min(10, Math.max(1, v)));
                    }}
                    class="h-11 w-16 min-w-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] text-center font-display text-base font-bold text-[var(--color-text)]"
                  />
                  <span class="text-xs font-semibold text-slate-400">{dict.wizardRidersUnit}</span>
                </div>
              </div>
              <button
                type="button"
                disabled={riderCount >= 10}
                onClick={() => setRiderCount((r) => Math.min(10, r + 1))}
                class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-accent)]/45 bg-[var(--color-accent)]/10 text-sm font-bold text-[var(--color-accent)] hover:bg-[var(--color-accent)]/15 disabled:opacity-50"
              >
                <Icon name="plus" size={17} />
                <span>
                  {lang === 'tr' ? '+ Kişi Ekle' : lang === 'ru' ? '+ Добавить человека' : lang === 'ar' ? '+ أضف شخصًا' : '+ Add Person'}
                </span>
              </button>
            </div>
          </div>

          <section class="rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-5 flex flex-col gap-4">
            <div>
              <h3 class="font-display text-base font-bold text-[var(--color-text)]">
                {lang === 'tr' ? 'Aile / Grup Katılımcıları' : lang === 'ru' ? 'Участники группы' : lang === 'ar' ? 'أفراد المجموعة' : 'Family / Group Members'}
              </h3>
              <p class="mt-1 text-xs text-[var(--color-muted)]">
                {lang === 'tr' ? `3+ kişide %${groupDiscountPercent} grup indirimi uygulanır.` : lang === 'ru' ? `Скидка ${groupDiscountPercent}% для группы от 3 человек.` : lang === 'ar' ? `خصم ${groupDiscountPercent}% للمجموعات من 3 أشخاص.` : `${groupDiscountPercent}% group discount applies to 3 or more people.`}
              </p>
            </div>
            <div class="grid gap-3 lg:grid-cols-2">
              {participants.map((person, index) => {
                const typedProducts = rentalProducts.filter((product) =>
                  matchesEquipmentType(product, person.equipmentType)
                );
                const memberProducts = typedProducts.length ? typedProducts : rentalProducts;
                const selectedMemberProduct =
                  memberProducts.find((product) => product.id === person.productId) ?? memberProducts[0];
                const memberVariants = selectedMemberProduct
                  ? variants.filter((variant) => variant.productId === selectedMemberProduct.id && variant.stockCount > 0)
                  : [];
                const recommendedVariant = selectedMemberProduct
                  ? recommendVariantForMember(person.heightCm, selectedMemberProduct.id, memberVariants)
                  : undefined;
                const selectedMemberVariant = memberVariants.find((variant) => variant.id === person.variantId);
                const activeVariant = selectedMemberVariant ?? recommendedVariant;
                return (
                  <article key={`member-${index}`} class="w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-white/10 bg-[#06080D]/70 p-4 flex flex-col gap-3">
                    <h4 class="text-sm font-bold text-[#F4F6FA]">
                      {lang === 'tr' ? `Kişi ${index + 1}` : lang === 'ru' ? `Участник ${index + 1}` : lang === 'ar' ? `الشخص ${index + 1}` : `Person ${index + 1}`}
                    </h4>
                    <div class="grid min-w-0 grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label class="flex min-w-0 flex-col gap-1 text-[11px] text-slate-400">
                        <span>{lang === 'tr' ? 'Boy (cm)' : lang === 'ru' ? 'Рост (см)' : lang === 'ar' ? 'الطول (سم)' : 'Height (cm)'}</span>
                        <input
                          type="number"
                          min={80}
                          max={230}
                          value={person.heightCm}
                          onInput={(event) => {
                            const value = Number.parseInt((event.currentTarget as HTMLInputElement).value, 10);
                            if (!Number.isInteger(value) || value < 80 || value > 230) return;
                            setParticipants((current) => current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, heightCm: value, variantId: '' } : item
                            ));
                            if (index === 0) setHeightCm(String(value));
                          }}
                          class="box-border min-h-11 w-full min-w-0 max-w-full rounded-lg border border-white/15 bg-[#0D111A] px-2 text-sm text-[#F4F6FA]"
                        />
                      </label>
                      <label class="flex min-w-0 flex-col gap-1 text-[11px] text-slate-400">
                        <span>{lang === 'tr' ? 'Ekipman' : lang === 'ru' ? 'Снаряжение' : lang === 'ar' ? 'المعدات' : 'Equipment'}</span>
                        <select
                          value={person.equipmentType}
                          onChange={(event) => {
                            const type = (event.currentTarget as HTMLSelectElement).value as EquipmentType;
                            const nextProduct = rentalProducts.find((product) => matchesEquipmentType(product, type));
                            setParticipants((current) => current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, equipmentType: type, productId: nextProduct?.id ?? item.productId, variantId: '' }
                                : item
                            ));
                          }}
                          class="box-border min-h-11 w-full min-w-0 max-w-full rounded-lg border border-white/15 bg-[#0D111A] px-2 text-sm text-[#F4F6FA]"
                        >
                          <option value="ski">{lang === 'tr' ? 'Kayak' : lang === 'ru' ? 'Лыжи' : lang === 'ar' ? 'تزلج' : 'Ski'}</option>
                          <option value="snowboard">Snowboard</option>
                          <option value="kids">{lang === 'tr' ? 'Çocuk' : lang === 'ru' ? 'Детское' : lang === 'ar' ? 'أطفال' : 'Kids'}</option>
                        </select>
                      </label>
                    </div>
                    {memberProducts.length > 1 && (
                      <label class="flex min-w-0 flex-col gap-1 text-[11px] text-slate-400">
                        <span>{lang === 'tr' ? 'Ekipman modeli' : lang === 'ru' ? 'Модель' : lang === 'ar' ? 'نوع المعدات' : 'Equipment model'}</span>
                        <select
                          value={selectedMemberProduct?.id ?? ''}
                          onChange={(event) => {
                            const productId = (event.currentTarget as HTMLSelectElement).value;
                            setParticipants((current) => current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, productId, variantId: '' } : item
                            ));
                          }}
                          class="box-border min-h-11 w-full min-w-0 max-w-full rounded-lg border border-white/15 bg-[#0D111A] px-2 text-sm text-[#F4F6FA]"
                        >
                          {memberProducts.map((product) => <option value={product.id}>{product.title}</option>)}
                        </select>
                      </label>
                    )}
                    {activeVariant && (
                      <label class="flex min-w-0 flex-col gap-1 text-[11px] text-slate-400">
                        <span>{lang === 'tr' ? 'Önerilen beden / boy' : lang === 'ru' ? 'Рекомендуемый размер' : lang === 'ar' ? 'المقاس المقترح' : 'Recommended size / length'}</span>
                        <select
                          value={activeVariant.id}
                          onChange={(event) => {
                            const variantId = (event.currentTarget as HTMLSelectElement).value;
                            setParticipants((current) => current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, variantId } : item
                            ));
                          }}
                          class="box-border min-h-11 w-full min-w-0 max-w-full rounded-lg border border-white/15 bg-[#0D111A] px-2 text-sm text-[#F4F6FA]"
                        >
                          {memberVariants.map((variant) => <option value={variant.id}>{variant.sizeLabel}</option>)}
                        </select>
                      </label>
                    )}
                    {addonProducts.length > 0 && (
                      <fieldset class="flex flex-col gap-2">
                        <legend class="text-[11px] text-slate-400">{lang === 'tr' ? 'Ekstralar' : lang === 'ru' ? 'Дополнительно' : lang === 'ar' ? 'إضافات' : 'Extras'}</legend>
                        <div class="flex flex-wrap gap-2">
                          {addonProducts.map((addon) => {
                            const checked = person.addonProductIds.includes(addon.id);
                            return (
                              <label key={addon.id} class="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 px-2 text-xs text-slate-200">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => setParticipants((current) => current.map((item, itemIndex) => {
                                    if (itemIndex !== index) return item;
                                    return {
                                      ...item,
                                      addonProductIds: checked
                                        ? item.addonProductIds.filter((id) => id !== addon.id)
                                        : [...item.addonProductIds, addon.id],
                                    };
                                  }))}
                                />
                                {addon.title}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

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
                                {currency.format(addon.priceDaily)} {dict.perDay}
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

          {/* Damage Protection & Unlimited Same-Day Size Swap */}
          <div
            class={`rounded-2xl border p-5 flex items-start justify-between gap-4 sp-transition ${
              damageProtection
                ? 'border-[#38BDF8]/65 bg-[#38BDF8]/[0.07]'
                : 'border-[var(--color-border)]/60 bg-[var(--color-surface)]'
            }`}
          >
            <button
              type="button"
              role="switch"
              aria-checked={damageProtection}
              onClick={() => setDamageProtection((v) => !v)}
              class="flex items-start justify-between gap-4 w-full text-start cursor-pointer"
            >
              <div class="flex items-start gap-3">
                <span class="h-11 w-11 rounded-xl bg-[#06080D] border border-white/10 flex items-center justify-center text-[#38BDF8] shrink-0">
                  <Icon name="shield" size={20} />
                </span>
                <div class="flex flex-col gap-1">
                  <span class="font-display text-sm sm:text-base font-bold text-[#F4F6FA]">
                    {dict.wizardProtectionLabel}
                  </span>
                  <span class="text-xs text-slate-400 leading-relaxed">
                    {dict.wizardProtectionSub}
                  </span>
                  {showPrices && (
                    <span class="font-mono text-xs font-bold text-[#38BDF8]">
                      +{currency.format(damageProtectionFee)} {dict.wizardProtectionPerRider}
                    </span>
                  )}
                </div>
              </div>
              <span
                class={`mt-1 h-7 w-12 rounded-full p-1 transition-colors shrink-0 ${
                  damageProtection ? 'bg-[#38BDF8]' : 'bg-white/15'
                }`}
              >
                <span
                  class={`block h-5 w-5 rounded-full bg-[#06080D] transition-transform ${
                    damageProtection ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Hotel Concierge Delivery & Pickup */}
          {hotelDeliveryEnabled && (
            <div
              class={`rounded-2xl border p-5 flex flex-col gap-4 sp-transition ${
                hotelDelivery
                  ? 'border-[#38BDF8]/65 bg-[#0D111A]'
                  : 'border-[var(--color-border)]/60 bg-[var(--color-surface)]'
              }`}
            >
              <button
                type="button"
                role="switch"
                aria-checked={hotelDelivery}
                onClick={() => setHotelDelivery((v) => !v)}
                class="flex items-start justify-between gap-4 w-full text-start cursor-pointer"
              >
                <div class="flex items-start gap-3">
                  <span class="h-11 w-11 rounded-xl bg-[#06080D] border border-white/10 flex items-center justify-center text-[#38BDF8] shrink-0">
                    <Icon name="map-pin" size={20} />
                  </span>
                  <div class="flex flex-col gap-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-display text-sm sm:text-base font-bold text-[#F4F6FA]">
                        {dict.wizardHotelToggleLabel}
                      </span>
                      <span class="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                        {hotelDeliveryFee > 0 && showPrices
                          ? `+${currency.format(hotelDeliveryFee)}`
                          : dict.wizardHotelFreeBadge}
                      </span>
                    </div>
                    <span class="text-xs text-slate-400 leading-relaxed">
                      {dict.wizardHotelToggleSub}
                    </span>
                  </div>
                </div>
                <span
                  class={`mt-1 h-7 w-12 rounded-full p-1 transition-colors shrink-0 ${
                    hotelDelivery ? 'bg-[#38BDF8]' : 'bg-white/15'
                  }`}
                >
                  <span
                    class={`block h-5 w-5 rounded-full bg-[#06080D] transition-transform ${
                      hotelDelivery ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {hotelDelivery && (
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.08]">
                  <label class="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
                    <span>{dict.wizardHotelSelectLabel}</span>
                    <select
                      value={hotelChoice}
                      onChange={(e) => setHotelChoice((e.currentTarget as HTMLSelectElement).value)}
                      class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
                    >
                      {PALANDOKEN_HOTELS.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                      <option value="__custom__">{dict.wizardHotelCustomLabel}</option>
                    </select>
                  </label>

                  {hotelChoice === '__custom__' ? (
                    <label class="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
                      <span>{dict.wizardHotelCustomLabel} *</span>
                      <input
                        type="text"
                        maxLength={120}
                        placeholder={dict.wizardHotelCustomPlaceholder}
                        value={customHotelName}
                        onInput={(e) => setCustomHotelName((e.currentTarget as HTMLInputElement).value)}
                        class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
                      />
                    </label>
                  ) : (
                    <label class="flex flex-col gap-1.5 text-xs font-medium text-slate-300">
                      <span>{dict.wizardHotelRoomLabel}</span>
                      <input
                        type="text"
                        maxLength={200}
                        placeholder={dict.wizardHotelRoomPlaceholder}
                        value={hotelRoomNote}
                        onInput={(e) => setHotelRoomNote((e.currentTarget as HTMLInputElement).value)}
                        class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
                      />
                    </label>
                  )}

                  {hotelChoice === '__custom__' && (
                    <label class="sm:col-span-2 flex flex-col gap-1.5 text-xs font-medium text-slate-300">
                      <span>{dict.wizardHotelRoomLabel}</span>
                      <input
                        type="text"
                        maxLength={200}
                        placeholder={dict.wizardHotelRoomPlaceholder}
                        value={hotelRoomNote}
                        onInput={(e) => setHotelRoomNote((e.currentTarget as HTMLInputElement).value)}
                        class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
                      />
                    </label>
                  )}

                  <div class="sm:col-span-2 flex flex-col gap-1.5">
                    <span class="text-xs font-medium text-slate-300">{dict.wizardHotelWindowLabel}</span>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'morning', label: dict.wizardHotelWindowMorning },
                          { id: 'evening', label: dict.wizardHotelWindowEvening },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHotelWindow(opt.id)}
                          class={`min-h-11 rounded-xl border px-3 text-xs font-semibold text-start cursor-pointer sp-transition ${
                            hotelWindow === opt.id
                              ? 'border-[#38BDF8]/70 bg-[#38BDF8]/15 text-[#F4F6FA]'
                              : 'border-white/10 bg-[#06080D] text-slate-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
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
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="font-display text-base font-bold text-[var(--color-text)]">
                {dict.wizardSummaryTitle}
              </h3>
              {quote && quote.discountPercent > 0 && (
                <span class="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 font-mono text-xs font-bold text-emerald-300">
                  {dict.wizardSavingsBadgePrefix}: -{quote.discountPercent}% (-{currency.format(quote.discountAmount)})
                </span>
              )}
            </div>

            <div class="flex flex-col gap-1.5 text-sm text-[var(--color-muted)]">
              {participants.map((person, index) => {
                const product = products.find((item) => item.id === person.productId);
                const memberAddons = person.addonProductIds
                  .map((id) => addonProducts.find((addon) => addon.id === id))
                  .filter((addon): addon is WizardProductItem => Boolean(addon));
                const selectedSize = variants.find((variant) => variant.id === person.variantId)?.sizeLabel;
                const memberTotal =
                  ((product?.priceDaily ?? 0) +
                    memberAddons.reduce((sum, addon) => sum + (addon.priceDaily ?? 0), 0)) *
                  days;
                return (
                  <div key={`summary-member-${index}`} class="flex min-w-0 flex-wrap items-start justify-between gap-2 text-[var(--color-text)]">
                    <span class="min-w-0 break-words leading-snug">
                      {lang === 'tr' ? `Kişi ${index + 1}` : lang === 'ru' ? `Участник ${index + 1}` : lang === 'ar' ? `الشخص ${index + 1}` : `Person ${index + 1}`}:
                      {' '}{product?.title ?? primaryProduct?.title ?? ''} · {formatNumber(person.heightCm, lang)} cm
                      {selectedSize ? ` · ${selectedSize}` : ''}
                      {memberAddons.length > 0 ? ` · ${memberAddons.map((addon) => addon.title).join(', ')}` : ''}
                    </span>
                    {showPrices && <span class="shrink-0">{currency.format(memberTotal)}</span>}
                  </div>
                );
              })}
              {addonProducts
                .filter((a) => (addonQuantities[a.id] ?? 0) > 0)
                .map((addon) => (
                  <div key={addon.id} class="flex items-center justify-between gap-2">
                    <span>
                      + {addon.title} × {formatNumber(addonQuantities[addon.id] ?? 1, lang)} × {formatNumber(days, lang)}
                    </span>
                    {showPrices && addon.priceDaily !== null && (
                      <span>
                        {currency.format(
                          addon.priceDaily * (addonQuantities[addon.id] ?? 1) * days
                        )}
                      </span>
                    )}
                  </div>
                ))}
              {damageProtection && (
                <div class="flex items-center justify-between gap-2 text-slate-200">
                  <span>+ {dict.wizardProtectionLabel} (×{formatNumber(riderCount, lang)})</span>
                  {showPrices && quote && (
                    <span>{currency.format(quote.damageProtectionFee)}</span>
                  )}
                </div>
              )}
              {activeHotelDelivery && resolvedHotelName && (
                <div class="flex items-center justify-between gap-2 text-slate-200">
                  <span>
                    + {dict.wizardHotelToggleLabel}: {resolvedHotelName}
                  </span>
                  <span>
                    {showPrices && quote && quote.hotelDeliveryFee > 0
                      ? currency.format(quote.hotelDeliveryFee)
                      : dict.wizardHotelFreeBadge}
                  </span>
                </div>
              )}

              {whatsappPreview && (
                <div
                  class="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
                  role="presentation"
                  onClick={(event) => {
                    if (event.target === event.currentTarget) setWhatsappPreview(null);
                  }}
                >
                  <section
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="whatsapp-preview-title"
                    class="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-emerald-400/40 bg-[#0D111A] p-5 pb-[env(safe-area-inset-bottom)] shadow-2xl sm:rounded-3xl sm:p-6"
                  >
                    <div class="flex items-start justify-between gap-4">
                      <div>
                        <p class="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                          {lang === 'tr' ? 'DEMO SİPARİŞ ÖNİZLEMESİ' : lang === 'ru' ? 'ПРЕДПРОСМОТР ЗАКАЗА' : lang === 'ar' ? 'معاينة الطلب' : 'DEMO ORDER PREVIEW'}
                        </p>
                        <h2 id="whatsapp-preview-title" class="mt-1 font-display text-xl font-bold text-[#F4F6FA]">
                          {lang === 'tr' ? 'WhatsApp Sipariş Önizlemesi' : lang === 'ru' ? 'Предпросмотр заказа WhatsApp' : lang === 'ar' ? 'معاينة طلب واتساب' : 'WhatsApp Order Preview'}
                        </h2>
                      </div>
                      <button
                        type="button"
                        aria-label={lang === 'tr' ? 'Kapat' : lang === 'ru' ? 'Закрыть' : lang === 'ar' ? 'إغلاق' : 'Close'}
                        onClick={() => setWhatsappPreview(null)}
                        class="min-h-11 rounded-xl border border-white/15 px-3 text-sm text-slate-200"
                      >
                        ×
                      </button>
                    </div>
                    <pre class="mt-5 max-h-72 overflow-auto whitespace-pre-wrap rounded-2xl border border-white/10 bg-[#06080D] p-4 text-sm leading-relaxed text-slate-200">{whatsappPreview.message}</pre>
                    <div class="mt-5 flex flex-wrap justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setWhatsappPreview(null)}
                        class="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-semibold text-slate-200"
                      >
                        {lang === 'tr' ? 'Kapat' : lang === 'ru' ? 'Закрыть' : lang === 'ar' ? 'إغلاق' : 'Close'}
                      </button>
                      <a
                        href={whatsappPreview.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex min-h-11 items-center rounded-xl bg-emerald-500 px-5 text-sm font-bold text-[#062016] hover:bg-emerald-400"
                      >
                        {lang === 'tr' ? 'WhatsApp’ta Aç' : lang === 'ru' ? 'Открыть WhatsApp' : lang === 'ar' ? 'افتح واتساب' : 'Open WhatsApp'}
                      </a>
                    </div>
                  </section>
                </div>
              )}
            </div>

            <div class="border-t border-[var(--color-border)]/40 pt-3 flex items-center justify-between gap-2">
              <span class="text-sm font-semibold text-[var(--color-text)]">
                {dict.wizardEstimatedTotal}
              </span>
              {showPrices && quote ? (
                <span class="font-display text-xl font-extrabold text-[var(--color-accent)]">
                  {currency.format(quote.finalTotal)}
                </span>
              ) : (
                <span class="text-xs font-medium text-[var(--color-muted)]">
                  {dict.priceOnRequest}
                </span>
              )}
            </div>
            {showPrices && currency.currency !== 'TRY' && (
              <p class="text-xs text-[var(--color-muted)]">{currency.note}</p>
            )}
            {showPrices && isDemo && (
              <p class="text-xs text-[var(--color-muted)]">{dict.demoDisclaimer}</p>
            )}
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
              {directWhatsappUrl && (
                <a
                  href={directWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center justify-center gap-2 min-h-12 rounded-full border border-emerald-400/45 bg-emerald-950/35 px-4 text-xs font-bold text-emerald-200 hover:bg-emerald-950/55 sp-transition"
                >
                  <Icon name="message" size={15} class="text-emerald-300" />
                  <span>{dict.wizardInstantWhatsapp}</span>
                </a>
              )}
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

      {/* Sticky Live Pricing & Savings Bar */}
      {primaryProduct && (
        <div class="sticky bottom-3 z-30 min-w-0 rounded-2xl border border-[#38BDF8]/35 bg-[#0D111A]/95 px-4 py-3 backdrop-blur-xl shadow-2xl flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-col gap-0.5 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="min-w-0 break-words whitespace-normal leading-snug text-xs font-bold text-[#F4F6FA]">
                {primaryProduct.title}
              </span>
              <span class="font-mono text-[11px] text-slate-400">
                {formatNumber(riderCount, lang)} {dict.wizardRidersUnit} · {formatNumber(days, lang)}
              </span>
            </div>
            {quote && quote.discountPercent > 0 && (
              <span class="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                {dict.wizardSavingsBadgePrefix}: -{quote.discountPercent}% (-{currency.format(quote.discountAmount)})
              </span>
            )}
          </div>

          <div class="flex items-center gap-3 ms-auto">
            <div class="text-end">
              <p class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                {dict.wizardEstimatedTotal}
              </p>
              <p class="font-display text-lg sm:text-xl font-extrabold tabular-nums text-[#38BDF8]">
                {showPrices && quote ? currency.format(quote.finalTotal) : dict.priceOnRequest}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
