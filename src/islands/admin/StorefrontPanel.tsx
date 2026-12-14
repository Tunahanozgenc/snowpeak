import { useMemo, useRef, useState } from 'preact/hooks';
import type { AnnouncementMessageItem, PisteStatusCode, ShopPublic, ShopRole } from '../../lib/types.ts';
import { EDITORIAL_IMAGES } from '../../lib/media.ts';
import { PALANDOKEN_PISTES, PISTE_STATUS_LABELS } from '../../lib/pistes.ts';
import { renderQrSvg } from '../../lib/qr.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';

export interface StorefrontPanelProps {
  shop: ShopPublic;
  role: ShopRole;
  manualSnowDepthCm?: number | null;
  peakModeEnabled?: boolean;
  peakMultiplierPercent?: number;
  peakModeNote?: string | null;
  hotelDeliveryEnabled?: boolean;
  hotelDeliveryFee?: number;
  damageProtectionFee?: number;
  googleReviewUrl?: string | null;
  isDemo?: boolean;
  googleRating?: number;
  googleReviewCount?: number;
}

const DEFAULT_LAT = 39.852;
const DEFAULT_LNG = 41.283;
const LAT_SPAN = 0.03;
const LNG_SPAN = 0.04;

export default function StorefrontPanel({
  shop,
  role,
  manualSnowDepthCm,
  peakModeEnabled: peakProp,
  peakMultiplierPercent: peakMultProp,
  peakModeNote: peakNoteProp,
  hotelDeliveryEnabled: hotelEnabledProp,
  hotelDeliveryFee: hotelFeeProp,
  damageProtectionFee: damageFeeProp,
  googleReviewUrl: reviewUrlProp,
  isDemo = false,
  googleRating: ratingProp,
  googleReviewCount: reviewCountProp,
}: StorefrontPanelProps) {
  const isOwner = role === 'owner';
  const tc = shop.theme_config ?? {};

  const initialSnow = manualSnowDepthCm !== undefined ? manualSnowDepthCm : (shop.manual_snow_depth_cm ?? null);
  const initialPeakEnabled = peakProp !== undefined ? peakProp : Boolean(shop.peak_mode_enabled);
  const initialPeakMult = peakMultProp !== undefined ? peakMultProp : (shop.peak_multiplier_percent ?? 15);
  const initialPeakNote = peakNoteProp !== undefined ? (peakNoteProp ?? '') : (shop.peak_mode_note ?? '');
  const initialHotelEnabled =
    hotelEnabledProp !== undefined ? hotelEnabledProp : (shop.hotel_delivery_enabled ?? true);
  const initialHotelFee = hotelFeeProp !== undefined ? hotelFeeProp : (shop.hotel_delivery_fee ?? 0);
  const initialDamageFee =
    damageFeeProp !== undefined ? damageFeeProp : (shop.damage_protection_fee ?? 150);
  const demoReviewUrl = 'https://www.google.com/maps/search/?api=1&query=SnowPeak+Palandoken+Erzurum';
  const initialReviewUrl =
    reviewUrlProp !== undefined
      ? (reviewUrlProp ?? (isDemo ? demoReviewUrl : ''))
      : (shop.google_review_url ?? (isDemo ? demoReviewUrl : ''));
  const initialRating = ratingProp !== undefined ? ratingProp : (shop.google_rating ?? 4.9);
  const initialReviewCount =
    reviewCountProp !== undefined ? reviewCountProp : (shop.google_review_count ?? 128);

  const [lat, setLat] = useState<number>(typeof tc.latitude === 'number' ? tc.latitude : DEFAULT_LAT);
  const [lng, setLng] = useState<number>(typeof tc.longitude === 'number' ? tc.longitude : DEFAULT_LNG);
  const [address, setAddress] = useState<string>(tc.address ?? 'Palandöken Kayak Merkezi Yolu, Erzurum');
  const [whatsapp, setWhatsapp] = useState<string>(shop.whatsapp_number ?? '');
  const [instagram, setInstagram] = useState<string>(tc.instagramHandle ?? 'snowpeakpalandoken');
  const [hours, setHours] = useState<string>(tc.workingHours ?? '08:00 – 19:00');
  const [heroUrl, setHeroUrl] = useState<string>(tc.heroImageUrl ?? '');
  const [atelierUrl, setAtelierUrl] = useState<string>(tc.atelierImageUrl ?? '');
  const [announcementEnabled, setAnnouncementEnabled] = useState<boolean>(Boolean(tc.announcementEnabled));
  const [announcementBadge, setAnnouncementBadge] = useState<string>(tc.announcementBadge ?? '');
  const [announcementLink, setAnnouncementLink] = useState<string>(tc.announcementLink ?? '');
  const [announcementMessages, setAnnouncementMessages] = useState<AnnouncementMessageItem[]>(() => {
    if (Array.isArray(tc.announcementMessages) && tc.announcementMessages.length > 0) {
      return tc.announcementMessages;
    }
    return tc.announcementText ? [{ tr: tc.announcementText }] : [{ tr: '' }];
  });
  const [announcementText, setAnnouncementText] = useState<string>(tc.announcementText ?? '');
  const [outOfStockText, setOutOfStockText] = useState<string>((tc.outOfStockSizes ?? []).join(', '));
  const [pisteStatuses, setPisteStatuses] = useState<Record<string, PisteStatusCode>>(() => {
    const initial: Record<string, PisteStatusCode> = {};
    for (const p of PALANDOKEN_PISTES) {
      initial[p.id] = tc.pisteStatuses?.[p.id] ?? p.defaultStatus;
    }
    return initial;
  });

  // Operational, Peak-Season, Concierge & Google Trust fields
  const [manualSnowDepthText, setManualSnowDepthText] = useState<string>(
    initialSnow !== null && initialSnow !== undefined ? String(initialSnow) : ''
  );
  const [peakModeEnabled, setPeakModeEnabled] = useState<boolean>(initialPeakEnabled);
  const [peakMultiplierPercent, setPeakMultiplierPercent] = useState<number>(initialPeakMult);
  const [peakModeNote, setPeakModeNote] = useState<string>(initialPeakNote);
  const [hotelDeliveryEnabled, setHotelDeliveryEnabled] = useState<boolean>(initialHotelEnabled);
  const [hotelDeliveryFee, setHotelDeliveryFee] = useState<number>(initialHotelFee);
  const [damageProtectionFee, setDamageProtectionFee] = useState<number>(initialDamageFee);
  const [groupDiscountPercent, setGroupDiscountPercent] = useState<number>(
    typeof tc.groupDiscountPercent === 'number' ? tc.groupDiscountPercent : 10
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState<string>(initialReviewUrl);
  const [googleRating, setGoogleRating] = useState<number>(initialRating);
  const [googleReviewCount, setGoogleReviewCount] = useState<number>(initialReviewCount);
  const [depositEnabled, setDepositEnabled] = useState<boolean>(Boolean(shop.deposit_enabled));
  const [depositBankName, setDepositBankName] = useState<string>(shop.deposit_bank_name ?? '');
  const [depositAccountHolder, setDepositAccountHolder] = useState<string>(shop.deposit_account_holder ?? '');
  const [depositIban, setDepositIban] = useState<string>(shop.deposit_iban ?? '');
  const [depositNote, setDepositNote] = useState<string>(shop.deposit_note ?? '');
  const reviewQr = useMemo(() => {
    const url = googleReviewUrl.trim();
    if (!/^https:\/\//i.test(url)) return null;
    try {
      return renderQrSvg(url, {
        size: 220,
        fg: '#000000',
        bg: '#FFFFFF',
        ariaLabel: 'Google review QR code',
      });
    } catch {
      return null;
    }
  }, [googleReviewUrl]);

  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<'hero' | 'atelier' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3200);
  };

  const pinPercentX = Math.max(4, Math.min(96, ((lng - (DEFAULT_LNG - LNG_SPAN / 2)) / LNG_SPAN) * 100));
  const pinPercentY = Math.max(4, Math.min(96, ((DEFAULT_LAT + LAT_SPAN / 2 - lat) / LAT_SPAN) * 100));

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (!isOwner || !mapRef.current) return;
    const rect = mapRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(rect.height, 1)));
    const nextLng = DEFAULT_LNG - LNG_SPAN / 2 + nx * LNG_SPAN;
    const nextLat = DEFAULT_LAT + LAT_SPAN / 2 - ny * LAT_SPAN;
    setLat(Number(nextLat.toFixed(6)));
    setLng(Number(nextLng.toFixed(6)));
  };

  const handleUpload = async (slot: 'hero' | 'atelier', file: File | undefined) => {
    if (!file || !isOwner) return;
    setUploadingSlot(slot);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        credentials: 'same-origin',
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showToast(
          data.error === 'file_too_large'
            ? 'Dosya en fazla 3 MB olabilir.'
            : 'Görsel yüklenemedi (JPG/PNG/WebP).'
        );
        return;
      }
      if (slot === 'hero') setHeroUrl(data.url);
      else setAtelierUrl(data.url);
      showToast('Görsel yüklendi — kaydetmeyi unutmayın.');
    } catch {
      showToast('Yükleme sırasında bağlantı hatası.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSave = async (e: Event) => {
    e.preventDefault();
    if (!isOwner || saving) return;

    const trimmedSnow = manualSnowDepthText.trim();
    let parsedSnow: number | null = null;
    if (trimmedSnow !== '') {
      const num = Number(trimmedSnow);
      if (!Number.isInteger(num) || num < 0 || num > 1000) {
        showToast('Manuel kar kalınlığı 0–1000 cm arası tam sayı olmalıdır.');
        return;
      }
      parsedSnow = num;
    }

    const trimmedReviewUrl = googleReviewUrl.trim();
    if (trimmedReviewUrl !== '' && !trimmedReviewUrl.startsWith('https://')) {
      showToast('Google yorum bağlantısı https:// ile başlamalıdır.');
      return;
    }

    const safePeakMult = Math.max(0, Math.min(100, Math.round(Number(peakMultiplierPercent) || 0)));
    const safeHotelFee = Math.max(0, Math.min(10000, Number(hotelDeliveryFee) || 0));
    const safeDamageFee = Math.max(0, Math.min(10000, Number(damageProtectionFee) || 0));
    const safeRating = Math.max(1, Math.min(5, Math.round((Number(googleRating) || 4.9) * 10) / 10));
    const safeReviewCount = Math.max(0, Math.min(100000, Math.round(Number(googleReviewCount) || 0)));

    setSaving(true);
    try {
      const res = await fetch('/api/admin/storefront', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          address,
          whatsappNumber: whatsapp.trim() || null,
          instagramHandle: instagram,
          workingHours: hours,
          heroImageUrl: heroUrl.trim() || null,
          atelierImageUrl: atelierUrl.trim() || null,
          announcementEnabled,
          announcementBadge: announcementBadge.trim() || null,
          announcementLink: announcementLink.trim() || null,
          announcementMessages: announcementMessages.filter((m) => m.tr.trim().length > 0),
          announcementText: (announcementMessages[0]?.tr || announcementText).trim(),
          outOfStockSizes: outOfStockText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          pisteStatuses,
          manualSnowDepthCm: parsedSnow,
          peakModeEnabled,
          peakMultiplierPercent: safePeakMult,
          peakModeNote: peakModeNote.trim() || null,
          hotelDeliveryEnabled,
          hotelDeliveryFee: safeHotelFee,
          damageProtectionFee: safeDamageFee,
          groupDiscountPercent: Math.max(0, Math.min(50, Math.round(groupDiscountPercent))),
          googleReviewUrl: trimmedReviewUrl || null,
          googleRating: safeRating,
          googleReviewCount: safeReviewCount,
          depositEnabled,
          depositBankName: depositBankName.trim() || null,
          depositAccountHolder: depositAccountHolder.trim() || null,
          depositIban: depositIban.trim() || null,
          depositNote: depositNote.trim() || null,
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Ayarlar kaydedilemedi.');
        return;
      }
      showToast('Mağaza, tarife ve pist ayarları güncellendi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintReviewCard = () => {
    if (!reviewQr) {
      showToast('QR üretilemedi. Kısa bir https://g.page/ yorum bağlantısı kullanın.');
      return;
    }
    document.body.classList.add('sp-print-review-card');
    window.addEventListener(
      'afterprint',
      () => document.body.classList.remove('sp-print-review-card'),
      { once: true }
    );
    window.print();
  };

  const mapsPreviewUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <form onSubmit={handleSave} class="flex flex-col gap-6">
      <style>{`
        #sp-review-print { display: none; }
        @media print {
          @page { size: A5; margin: 12mm; }
          body.sp-print-review-card * { visibility: hidden !important; }
          body.sp-print-review-card #sp-review-print,
          body.sp-print-review-card #sp-review-print * { visibility: visible !important; }
          body.sp-print-review-card #sp-review-print {
            display: flex !important;
            position: fixed;
            inset: 0;
            z-index: 9999;
            min-height: 180mm;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 12px;
            border: 2px solid #38bdf8;
            border-radius: 20px;
            padding: 18mm;
            background: #FFFFFF;
            color: #10212c;
            font-family: Arial, sans-serif;
            text-align: center;
          }
          body.sp-print-review-card #sp-review-print h1 { margin: 0; font-size: 27px; }
          body.sp-print-review-card #sp-review-print p { margin: 0; font-size: 16px; }
          body.sp-print-review-card #sp-review-print svg { width: 75mm; height: 75mm; }
        }
      `}</style>
      {toast && (
        <div
          role="status"
          class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-3 text-xs font-semibold text-[#38BDF8] text-start"
        >
          {toast}
        </div>
      )}

      {!isOwner && (
        <div class="rounded-xl border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-xs text-amber-200 text-start">
          Salt okunur görünüm: Mağaza ayarlarını yalnızca Patron (owner) hesabı değiştirebilir.
        </div>
      )}

      {/* 1. Interactive Palandöken Map Pin Picker */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-start">
            <h2 class="font-display text-lg font-extrabold text-[#F4F6FA]">
              Konum &amp; Harita Pin Seçici
            </h2>
            <p class="text-xs text-slate-400">
              Palandöken haritasında dükkân noktanızı tıklayarak veya sürükleyerek işaretleyin.
            </p>
          </div>
          <a
            href={mapsPreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-[11px] font-semibold text-[#38BDF8] hover:border-[#38BDF8]/60"
          >
            Google Maps Önizle →
          </a>
        </div>

        <div
          ref={mapRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerLeave={() => {
            draggingRef.current = false;
          }}
          class="relative h-64 w-full select-none overflow-hidden rounded-2xl border border-white/15 bg-[#06080D] cursor-crosshair"
        >
          <svg viewBox="0 0 600 260" preserveAspectRatio="none" class="pointer-events-none absolute inset-0 h-full w-full opacity-45">
            <path d="M0,210 Q150,150 320,175 T600,120" fill="none" stroke="#38BDF8" stroke-opacity="0.35" stroke-width="1.2" />
            <path d="M0,150 Q180,95 360,120 T600,65" fill="none" stroke="#F4F6FA" stroke-opacity="0.2" stroke-width="1" />
            <path d="M0,90 Q200,45 410,65 T600,25" fill="none" stroke="#38BDF8" stroke-opacity="0.22" stroke-width="0.9" />
            <line x1="300" y1="0" x2="300" y2="260" stroke="#FFFFFF" stroke-opacity="0.06" />
            <line x1="0" y1="130" x2="600" y2="130" stroke="#FFFFFF" stroke-opacity="0.06" />
          </svg>
          <span class="pointer-events-none absolute top-3 start-3 rounded-lg bg-[#06080D]/80 px-2.5 py-1 font-mono text-[10px] text-slate-400">
            EJDER 3.176 m · GONDOLA AXIS
          </span>

          <div
            class="pointer-events-none absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
            style={{ left: `${pinPercentX}%`, top: `${pinPercentY}%` }}
          >
            <span class="rounded-full bg-[#38BDF8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#06080D] shadow-lg">
              {shop.name}
            </span>
            <span class="mt-1 h-4 w-4 rounded-full border-2 border-[#F4F6FA] bg-[#38BDF8] shadow-[0_0_14px_#38BDF8]" />
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Enlem (Latitude)</span>
            <input
              type="number"
              step="0.000001"
              disabled={!isOwner}
              value={lat}
              onInput={(e) => setLat(Number((e.currentTarget as HTMLInputElement).value))}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm tabular-nums text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Boylam (Longitude)</span>
            <input
              type="number"
              step="0.000001"
              disabled={!isOwner}
              value={lng}
              onInput={(e) => setLng(Number((e.currentTarget as HTMLInputElement).value))}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm tabular-nums text-[#F4F6FA]"
            />
          </label>
        </div>
      </section>

      {/* 2. Contact, Hours & Social */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label class="flex flex-col gap-1.5 text-xs text-slate-400 sm:col-span-2 text-start">
          <span>Mağaza Adresi</span>
          <input
            type="text"
            disabled={!isOwner}
            value={address}
            onInput={(e) => setAddress((e.currentTarget as HTMLInputElement).value)}
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-sm text-[#F4F6FA]"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-xs text-slate-400 text-start">
          <span>WhatsApp / Telefon</span>
          <input
            type="text"
            disabled={!isOwner}
            value={whatsapp}
            onInput={(e) => setWhatsapp((e.currentTarget as HTMLInputElement).value)}
            placeholder="05XX XXX XX XX"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm text-[#F4F6FA]"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-xs text-slate-400 text-start">
          <span>Instagram Kullanıcı Adı</span>
          <input
            type="text"
            disabled={!isOwner}
            value={instagram}
            onInput={(e) => setInstagram((e.currentTarget as HTMLInputElement).value)}
            placeholder="snowpeakpalandoken"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm text-[#F4F6FA]"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-xs text-slate-400 text-start">
          <span>Çalışma Saatleri</span>
          <input
            type="text"
            disabled={!isOwner}
            value={hours}
            onInput={(e) => setHours((e.currentTarget as HTMLInputElement).value)}
            placeholder="08:00 – 19:00"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm text-[#F4F6FA]"
          />
        </label>
      </section>

      {/* 3. Visual Media Manager (Hero & Atelier) */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
        {(
          [
            ['hero', 'Ana Sayfa Hero Görseli', heroUrl, setHeroUrl, EDITORIAL_IMAGES.heroRidge],
            ['atelier', 'Atölye / Showroom Görseli', atelierUrl, setAtelierUrl, EDITORIAL_IMAGES.loungeAtelier],
          ] as const
        ).map(([slot, title, val, setter, fallback]) => (
          <div key={slot} class="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#06080D] p-4">
            <div class="flex items-center justify-between gap-2">
              <span class="font-display text-sm font-bold text-[#F4F6FA]">{title}</span>
              <button
                type="button"
                disabled={!isOwner}
                onClick={() => setter('')}
                class="text-[11px] font-semibold text-slate-400 hover:text-[#38BDF8] cursor-pointer"
              >
                Varsayılana Sıfırla
              </button>
            </div>
            <div class="aspect-[16/9] w-full overflow-hidden rounded-lg border border-white/10 bg-[#0D111A]">
              <img
                src={val || fallback}
                alt={title}
                class="h-full w-full object-cover"
              />
            </div>
            <input
              type="url"
              disabled={!isOwner}
              value={val}
              onInput={(e) => setter((e.currentTarget as HTMLInputElement).value)}
              placeholder={fallback}
              class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-xs text-[#F4F6FA]"
            />
            {/* Kapora & IBAN Bilgileri */}
      <section data-sp-snow-roof="inset" class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-start">
            <h2 class="font-display text-base font-bold text-[#F4F6FA]">
              Kapora &amp; IBAN Bilgileri
            </h2>
            <p class="text-xs text-slate-400">
              Aktif edildiğinde müşterilerin Dijital Rezervasyon Kartında tek tıkla kopyalanabilir IBAN kutusu gösterilir.
            </p>
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={depositEnabled}
              onChange={(e) => setDepositEnabled((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>IBAN Kutusu Aktif</span>
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Banka Adı</span>
            <input
              type="text"
              maxLength={80}
              disabled={!isOwner}
              value={depositBankName}
              onInput={(e) => setDepositBankName((e.currentTarget as HTMLInputElement).value)}
              placeholder="Örn. Garanti BBVA"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Hesap Sahibi</span>
            <input
              type="text"
              maxLength={120}
              disabled={!isOwner}
              value={depositAccountHolder}
              onInput={(e) => setDepositAccountHolder((e.currentTarget as HTMLInputElement).value)}
              placeholder="Firma veya Yetkili Adı"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start sm:col-span-2">
            <span>IBAN</span>
            <input
              type="text"
              maxLength={42}
              disabled={!isOwner}
              value={depositIban}
              onInput={(e) => setDepositIban((e.currentTarget as HTMLInputElement).value)}
              placeholder="TR00 0000 0000 0000 0000 0000 00"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start sm:col-span-2">
            <span>Kapora Açıklaması (Opsiyonel)</span>
            <input
              type="text"
              maxLength={240}
              disabled={!isOwner}
              value={depositNote}
              onInput={(e) => setDepositNote((e.currentTarget as HTMLInputElement).value)}
              placeholder="Yoğun dönemlerde rezervasyon kesinleşmesi için %20 kapora"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
        </div>
      </section>

      {isOwner && (
              <label class="inline-flex items-center justify-center min-h-10 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/20 cursor-pointer">
                <span>
                  {uploadingSlot === slot ? 'Yükleniyor...' : 'Dosya Yükle (JPG/PNG/WebP ≤ 3MB)'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="hidden"
                  onChange={(e) => handleUpload(slot, (e.currentTarget as HTMLInputElement).files?.[0])}
                />
              </label>
            )}
          </div>
        ))}
      </section>

      {/* 4. Peak Season, Concierge Delivery, Damage Protection, Snow Depth & Google Reviews */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-5">
        <div class="text-start">
          <h2 class="font-display text-base font-bold text-[#F4F6FA]">
            Sezon Tarifesi, Kar Kalınlığı, Otel Teslimat &amp; Google İtibarı
          </h2>
          <p class="text-xs text-slate-400">
            Yoğun dönem aciliyet rozeti, ek hizmet ücretleri ve canlı vitrin verilerini yönetin.
          </p>
        </div>

        {/* Peak Season / Sömestir Mode */}
        <div class="rounded-xl border border-amber-400/25 bg-[#06080D]/80 p-4 flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="text-start">
              <h3 class="font-display text-sm font-bold text-[#F4F6FA]">
                Yoğun Dönem / Sömestir Modu
              </h3>
              <p class="text-xs text-slate-400">
                Aktif edildiğinde rezervasyon sayfasında yoğunluk rozeti gösterilir ve fiyat çarpanı uygulanır.
              </p>
            </div>
            <label class="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isOwner}
                checked={peakModeEnabled}
                onChange={(e) => setPeakModeEnabled((e.currentTarget as HTMLInputElement).checked)}
                class="h-4 w-4 accent-[var(--color-cta)]"
              />
              <span>Sömestir Modu Aktif</span>
            </label>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
              <span>Yoğun Dönem Artış (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                disabled={!isOwner}
                value={peakMultiplierPercent}
                onInput={(e) => setPeakMultiplierPercent(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
              />
            </label>
            <label class="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2 text-start">
              <span>Yoğun Dönem Notu (Opsiyonel)</span>
              <input
                type="text"
                maxLength={180}
                disabled={!isOwner}
                value={peakModeNote}
                onInput={(e) => setPeakModeNote((e.currentTarget as HTMLInputElement).value)}
                placeholder="Sömestir yoğunluğu — önceden ekipman ayırmanız önerilir"
                class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-3 text-sm text-[#F4F6FA]"
              />
            </label>
          </div>
        </div>

        {/* Hotel Concierge & Damage Protection & Snow Depth */}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label class="rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3.5 flex flex-col justify-between gap-2 text-xs text-slate-400 text-start">
            <span class="font-semibold text-[#F4F6FA]">Grup İndirimi (%3+ kişi)</span>
            <input
              type="number"
              min={0}
              max={50}
              step={1}
              disabled={!isOwner}
              value={groupDiscountPercent}
              onInput={(e) => setGroupDiscountPercent(Number((e.currentTarget as HTMLInputElement).value))}
              class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
            />
          </label>
          <div class="rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3.5 flex flex-col justify-between gap-2">
            <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isOwner}
                checked={hotelDeliveryEnabled}
                onChange={(e) => setHotelDeliveryEnabled((e.currentTarget as HTMLInputElement).checked)}
                class="h-4 w-4 accent-[var(--color-accent)]"
              />
              <span>Otel Concierge Teslimat</span>
            </label>
            <label class="flex flex-col gap-1 text-[11px] text-slate-400 text-start">
              <span>Teslimat Ücreti (TRY)</span>
              <input
                type="number"
                min={0}
                max={10000}
                step={1}
                disabled={!isOwner}
                value={hotelDeliveryFee}
                onInput={(e) => setHotelDeliveryFee(Number((e.currentTarget as HTMLInputElement).value))}
                class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
              />
            </label>
          </div>

          <label class="rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3.5 flex flex-col justify-between gap-2 text-xs text-slate-400 text-start">
            <span class="font-semibold text-[#F4F6FA]">Hasar Güvencesi (TRY / Kişi)</span>
            <input
              type="number"
              min={0}
              max={10000}
              step={1}
              disabled={!isOwner}
              value={damageProtectionFee}
              onInput={(e) => setDamageProtectionFee(Number((e.currentTarget as HTMLInputElement).value))}
              class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
            />
          </label>

          <label class="rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3.5 flex flex-col justify-between gap-2 text-xs text-slate-400 sm:col-span-2 text-start">
            <span class="font-semibold text-[#F4F6FA]">
              Manuel Kar Kalınlığı (cm — boş bırakılırsa gösterilmez)
            </span>
            <input
              type="number"
              min={0}
              max={1000}
              step={1}
              disabled={!isOwner}
              value={manualSnowDepthText}
              onInput={(e) => setManualSnowDepthText((e.currentTarget as HTMLInputElement).value)}
              placeholder="Otomatik (ör. 185)"
              class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
            />
          </label>
        </div>

        {/* Google Review URL & Rating */}
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-4">
          <label class="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2 text-start">
            <span>Google Yorum Bağlantısı (https://...)</span>
            <input
              type="url"
              maxLength={500}
              disabled={!isOwner}
              value={googleReviewUrl}
              onInput={(e) => setGoogleReviewUrl((e.currentTarget as HTMLInputElement).value)}
              placeholder="https://g.page/r/.../review (boş = sıfırla)"
              class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-3 text-xs text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Google Puanı (1.0 – 5.0)</span>
            <input
              type="number"
              min={1}
              max={5}
              step={0.1}
              disabled={!isOwner}
              value={googleRating}
              onInput={(e) => setGoogleRating(Number((e.currentTarget as HTMLInputElement).value))}
              class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Google Yorum Sayısı</span>
            <input
              type="number"
              min={0}
              max={100000}
              step={1}
              disabled={!isOwner}
              value={googleReviewCount}
              onInput={(e) => setGoogleReviewCount(Number((e.currentTarget as HTMLInputElement).value))}
              class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-3 font-mono text-sm text-[#F4F6FA]"
            />
          </label>
          <div class="sm:col-span-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
            <div class="flex items-center gap-4">
              {reviewQr ? (
                <div
                  class="rounded-xl bg-[#FFFFFF] p-4"
                  dangerouslySetInnerHTML={{ __html: reviewQr }}
                />
              ) : (
                <p class="max-w-sm rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
                  Google yorum bağlantısını girin. Bağlantı boş veya desteklenenden uzunsa QR oluşturulmaz.
                </p>
              )}
              {reviewQr && (
                <div id="sp-review-print" class="hidden">
                  <p class="font-bold text-[#087da8]">{shop.name}</p>
                  <h1>Bizi Google’da Değerlendirin</h1>
                  <p>Rate Us · Оцените нас · قيّمنا على Google</p>
                  <p class="text-amber-600">★★★★★</p>
                  <div class="bg-[#FFFFFF] p-4" dangerouslySetInnerHTML={{ __html: reviewQr }} />
                  <p>Kameranızı QR koda yöneltin</p>
                </div>
              )}
              <div class="text-start">
                <p class="font-display text-sm font-bold text-[#F4F6FA]">Google Yorum QR Kartı</p>
                <p class="mt-1 text-xs text-slate-400">A5 yazdırılabilir, çok dilli masa kartı.</p>
              </div>
            </div>
            <button
              type="button"
              disabled={!isOwner || !reviewQr}
              onClick={handlePrintReviewCard}
              class="min-h-11 rounded-xl border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-4 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/25 disabled:opacity-40"
            >
              Yazdır / PDF Kaydet
            </button>
          </div>
        </div>
      </section>

      {/* 5. Upgraded Top Campaign Ribbon Manager & Out-of-Stock Size Flags */}
      <section data-sp-snow-roof="inset" class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <div class="text-start">
            <h2 class="font-display text-base font-bold text-[#F4F6FA]">
              Üst Kampanya Şeridi Yöneticisi &amp; Stok Bayrakları
            </h2>
            <p class="text-xs text-slate-400">
              Rozet, hedef link ve dönen 4 dilli kampanya mesajlarını yönetin; tükenen bedenleri işaretleyin.
            </p>
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>Şerit Aktif</span>
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Kısa Rozet (Opsiyonel)</span>
            <input
              type="text"
              maxLength={40}
              disabled={!isOwner}
              value={announcementBadge}
              onInput={(e) => setAnnouncementBadge((e.currentTarget as HTMLInputElement).value)}
              placeholder="SEZON FIRSATI"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Tıklama Hedef Linki (Opsiyonel)</span>
            <input
              type="text"
              maxLength={240}
              disabled={!isOwner}
              value={announcementLink}
              onInput={(e) => setAnnouncementLink((e.currentTarget as HTMLInputElement).value)}
              placeholder="/paket veya https://..."
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
        </div>

        <div class="flex flex-col gap-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-300">Dönen Kampanya Mesajları</span>
            {isOwner && announcementMessages.length < 8 && (
              <button
                type="button"
                onClick={() => setAnnouncementMessages((prev) => [...prev, { tr: '' }])}
                class="min-h-9 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 text-xs font-bold text-[#F4F6FA] cursor-pointer"
              >
                + Mesaj Ekle
              </button>
            )}
          </div>
          {announcementMessages.map((msg, idx) => (
            <div key={idx} class="rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3 flex flex-col gap-2">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  disabled={!isOwner}
                  value={msg.tr}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    setAnnouncementMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, tr: val } : m)));
                    if (idx === 0) setAnnouncementText(val);
                  }}
                  placeholder="Türkçe mesaj *"
                  class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-base sm:text-xs text-[#F4F6FA]"
                />
                <input
                  type="text"
                  disabled={!isOwner}
                  value={msg.en ?? ''}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    setAnnouncementMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, en: val } : m)));
                  }}
                  placeholder="English (EN)"
                  class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-base sm:text-xs text-[#F4F6FA]"
                />
                <input
                  type="text"
                  disabled={!isOwner}
                  value={msg.ru ?? ''}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    setAnnouncementMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, ru: val } : m)));
                  }}
                  placeholder="Русский (RU)"
                  class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-base sm:text-xs text-[#F4F6FA]"
                />
                <input
                  type="text"
                  disabled={!isOwner}
                  value={msg.ar ?? ''}
                  onInput={(e) => {
                    const val = (e.currentTarget as HTMLInputElement).value;
                    setAnnouncementMessages((prev) => prev.map((m, i) => (i === idx ? { ...m, ar: val } : m)));
                  }}
                  placeholder="العربية (AR)"
                  class="min-h-10 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-base sm:text-xs text-[#F4F6FA]"
                />
              </div>
              {isOwner && announcementMessages.length > 1 && (
                <div class="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setAnnouncementMessages((prev) => prev.filter((_, i) => i !== idx))}
                    class="text-[11px] font-semibold text-rose-300 hover:underline cursor-pointer"
                  >
                    Mesajı Kaldır
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <label class="flex flex-col gap-1.5 text-xs text-slate-400 text-start">
          <span>Geçici Stok Dışı Bedenler (virgülle ayırın: ör. 44 EU Bot, L (59-61 cm) Kask)</span>
          <input
            type="text"
            disabled={!isOwner}
            value={outOfStockText}
            onInput={(e) => setOutOfStockText((e.currentTarget as HTMLInputElement).value)}
            placeholder="44 EU Bot, L Kask"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
          />
        </label>
      </section>

      {/* 6. Live Palandoken Piste & Lift Status Control (All 7 Lifts) */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="text-start">
          <h2 class="font-display text-base font-bold text-[#F4F6FA]">
            Palandöken Pist &amp; Lift Durumu ({PALANDOKEN_PISTES.length} Hat)
          </h2>
          <p class="text-xs text-slate-400">
            Vitrin ana sayfasındaki ve /go sayfasındaki canlı pist panosunu tek tıkla güncelleyin.
          </p>
        </div>

        <div class="flex flex-col gap-2.5">
          {PALANDOKEN_PISTES.map((piste) => {
            const current = pisteStatuses[piste.id] ?? piste.defaultStatus;
            const opts: PisteStatusCode[] = ['open', 'windy', 'maintenance', 'night'];
            return (
              <div
                key={piste.id}
                class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-3"
              >
                <div class="text-start">
                  <p class="text-xs font-bold text-[#F4F6FA]">
                    <span class="me-2 font-mono text-[10px] text-[#38BDF8]">{piste.code}</span>
                    {piste.name.tr}
                  </p>
                  <p class="text-[11px] font-mono text-slate-400">
                    {piste.elevation} · {piste.hours}
                  </p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  {opts.map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={!isOwner}
                      onClick={() => setPisteStatuses((prev) => ({ ...prev, [piste.id]: st }))}
                      class={`min-h-8 rounded-lg border px-2.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors duration-150 ${
                        current === st
                          ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#F4F6FA]'
                          : 'border-white/10 bg-[#0D111A] text-slate-400 hover:border-white/25'
                      }`}
                    >
                      {PISTE_STATUS_LABELS[st].tr}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Kapora & IBAN Bilgileri */}
      <section data-sp-snow-roof="inset" class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-start">
            <h2 class="font-display text-base font-bold text-[#F4F6FA]">
              Kapora &amp; IBAN Bilgileri
            </h2>
            <p class="text-xs text-slate-400">
              Aktif edildiğinde müşterilerin Dijital Rezervasyon Kartında tek tıkla kopyalanabilir IBAN kutusu gösterilir.
            </p>
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={depositEnabled}
              onChange={(e) => setDepositEnabled((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>IBAN Kutusu Aktif</span>
          </label>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Banka Adı</span>
            <input
              type="text"
              maxLength={80}
              disabled={!isOwner}
              value={depositBankName}
              onInput={(e) => setDepositBankName((e.currentTarget as HTMLInputElement).value)}
              placeholder="Örn. Garanti BBVA"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
            <span>Hesap Sahibi</span>
            <input
              type="text"
              maxLength={120}
              disabled={!isOwner}
              value={depositAccountHolder}
              onInput={(e) => setDepositAccountHolder((e.currentTarget as HTMLInputElement).value)}
              placeholder="Firma veya Yetkili Adı"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start sm:col-span-2">
            <span>IBAN</span>
            <input
              type="text"
              maxLength={42}
              disabled={!isOwner}
              value={depositIban}
              onInput={(e) => setDepositIban((e.currentTarget as HTMLInputElement).value)}
              placeholder="TR00 0000 0000 0000 0000 0000 00"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 text-start sm:col-span-2">
            <span>Kapora Açıklaması (Opsiyonel)</span>
            <input
              type="text"
              maxLength={240}
              disabled={!isOwner}
              value={depositNote}
              onInput={(e) => setDepositNote((e.currentTarget as HTMLInputElement).value)}
              placeholder="Yoğun dönemlerde rezervasyon kesinleşmesi için %20 kapora"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
        </div>
      </section>

      {isOwner && (
        <div class="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            class="transition-colors duration-150 min-h-12 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-6 font-display text-sm font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/30 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Kaydediliyor...' : 'Mağaza Ayarlarını Kaydet'}
          </button>
        </div>
      )}
    </form>
  );
}
