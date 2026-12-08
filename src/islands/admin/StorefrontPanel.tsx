import { useRef, useState } from 'preact/hooks';
import type { PisteStatusCode, ShopPublic, ShopRole } from '../../lib/types.ts';
import { EDITORIAL_IMAGES } from '../../lib/media.ts';
import { PALANDOKEN_PISTES, PISTE_STATUS_LABELS } from '../../lib/pistes.ts';

export interface StorefrontPanelProps {
  shop: ShopPublic;
  role: ShopRole;
}

const DEFAULT_LAT = 39.8528;
const DEFAULT_LNG = 41.2836;
const LAT_SPAN = 0.03;
const LNG_SPAN = 0.04;

export default function StorefrontPanel({ shop, role }: StorefrontPanelProps) {
  const isOwner = role === 'owner';
  const tc = shop.theme_config ?? {};

  const [lat, setLat] = useState<number>(typeof tc.latitude === 'number' ? tc.latitude : DEFAULT_LAT);
  const [lng, setLng] = useState<number>(typeof tc.longitude === 'number' ? tc.longitude : DEFAULT_LNG);
  const [address, setAddress] = useState<string>(tc.address ?? 'Palandöken Kayak Merkezi Yolu, Erzurum');
  const [whatsapp, setWhatsapp] = useState<string>(shop.whatsapp_number ?? '');
  const [instagram, setInstagram] = useState<string>(tc.instagramHandle ?? 'snowpeakpalandoken');
  const [hours, setHours] = useState<string>(tc.workingHours ?? '08:00 – 19:00');
  const [heroUrl, setHeroUrl] = useState<string>(tc.heroImageUrl ?? '');
  const [atelierUrl, setAtelierUrl] = useState<string>(tc.atelierImageUrl ?? '');
  const [announcementEnabled, setAnnouncementEnabled] = useState<boolean>(Boolean(tc.announcementEnabled));
  const [announcementText, setAnnouncementText] = useState<string>(
    tc.announcementText ?? 'Palandöken Ejder Pisti Açık • Online Ön Kayıtta %10 İndirim'
  );
  const [outOfStockText, setOutOfStockText] = useState<string>((tc.outOfStockSizes ?? []).join(', '));
  const [pisteStatuses, setPisteStatuses] = useState<Record<string, PisteStatusCode>>(() => {
    const initial: Record<string, PisteStatusCode> = {};
    for (const p of PALANDOKEN_PISTES) {
      initial[p.id] = tc.pisteStatuses?.[p.id] ?? p.defaultStatus;
    }
    return initial;
  });

  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<'hero' | 'atelier' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3000);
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
        showToast(data.error === 'file_too_large' ? 'Dosya en fazla 3 MB olabilir.' : 'Görsel yüklenemedi (JPG/PNG/WebP).');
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
          whatsappNumber: whatsapp || null,
          instagramHandle: instagram,
          workingHours: hours,
          heroImageUrl: heroUrl.trim() || null,
          atelierImageUrl: atelierUrl.trim() || null,
          announcementEnabled,
          announcementText,
          outOfStockSizes: outOfStockText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          pisteStatuses,
        }),
      });
      if (!res.ok) {
        showToast('Ayarlar kaydedilemedi.');
        return;
      }
      showToast('Mağaza konum & medya ayarları güncellendi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSaving(false);
    }
  };

  const mapsPreviewUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <form onSubmit={handleSave} class="flex flex-col gap-6">
      {toast && (
        <div
          role="status"
          class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-3 text-xs font-semibold text-[#38BDF8]"
        >
          {toast}
        </div>
      )}

      {!isOwner && (
        <div class="rounded-xl border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
          Salt okunur görünüm: Mağaza ayarlarını yalnızca Patron (owner) hesabı değiştirebilir.
        </div>
      )}

      {/* 1. Interactive Palandöken Map Pin Picker */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-display text-lg font-extrabold text-[#F4F6FA]">
              Konum & Harita Pin Seçici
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
          {/* Dark topographic grid & Palandöken reference landmarks */}
          <svg viewBox="0 0 600 260" preserveAspectRatio="none" class="pointer-events-none absolute inset-0 h-full w-full opacity-45">
            <path d="M0,210 Q150,150 320,175 T600,120" fill="none" stroke="#38BDF8" stroke-opacity="0.35" stroke-width="1.2" />
            <path d="M0,150 Q180,95 360,120 T600,65" fill="none" stroke="#F4F6FA" stroke-opacity="0.2" stroke-width="1" />
            <path d="M0,90 Q200,45 410,65 T600,25" fill="none" stroke="#38BDF8" stroke-opacity="0.22" stroke-width="0.9" />
            <line x1="300" y1="0" x2="300" y2="260" stroke="#FFFFFF" stroke-opacity="0.06" />
            <line x1="0" y1="130" x2="600" y2="130" stroke="#FFFFFF" stroke-opacity="0.06" />
          </svg>
          <span class="pointer-events-none absolute top-3 start-3 rounded-lg bg-[#06080D]/80 px-2.5 py-1 font-mono text-[10px] text-slate-400">
            EJDER 3,176M · GONDOLA AXIS
          </span>

          {/* Draggable / Clickable Pin */}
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
          <label class="flex flex-col gap-1 text-xs text-slate-400">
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
          <label class="flex flex-col gap-1 text-xs text-slate-400">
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
        <label class="flex flex-col gap-1.5 text-xs text-slate-400 sm:col-span-2">
          <span>Mağaza Adresi</span>
          <input
            type="text"
            disabled={!isOwner}
            value={address}
            onInput={(e) => setAddress((e.currentTarget as HTMLInputElement).value)}
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-sm text-[#F4F6FA]"
          />
        </label>
        <label class="flex flex-col gap-1.5 text-xs text-slate-400">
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
        <label class="flex flex-col gap-1.5 text-xs text-slate-400">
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
        <label class="flex flex-col gap-1.5 text-xs text-slate-400">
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
            {/* 4. Live Announcement Bar & Out-of-Stock Size Flags */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-base font-bold text-[#F4F6FA]">Canlı Üst Duyuru Bandı &amp; Stok Bayrakları</h2>
            <p class="text-xs text-slate-400">
              Vitrindeki en üst duyuru şeridini açıp kapatın ve geçici olarak tükenen bedenleri işaretleyin.
            </p>
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>Duyuru Aktif</span>
          </label>
        </div>

        <input
          type="text"
          disabled={!isOwner}
          value={announcementText}
          onInput={(e) => setAnnouncementText((e.currentTarget as HTMLInputElement).value)}
          placeholder="Palandöken Ejder Pisti Açık..."
          class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-sm text-[#F4F6FA]"
        />

        <label class="flex flex-col gap-1.5 text-xs text-slate-400">
          <span>Geçici Stok Dışı Bedenler (virgülle ayırın: ör. 44 EU Bot, L (59-61 cm) Kask)</span>
          <input
            type="text"
            disabled={!isOwner}
            value={outOfStockText}
            onInput={(e) => setOutOfStockText((e.currentTarget as HTMLInputElement).value)}
            placeholder="44 EU Bot, L Kask"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-sm text-[#F4F6FA]"
          />
        </label>
      </section>

      {/* 5. Live Palandoken Piste & Lift Status Control */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div>
          <h2 class="font-display text-base font-bold text-[#F4F6FA]">Palandöken Pist &amp; Lift Durumu</h2>
          <p class="text-xs text-slate-400">
            Vitrin ana sayfasındaki canlı havalimanı tarzı pist panosunu tek tıkla güncelleyin.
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
                <div>
                  <p class="text-xs font-bold text-[#F4F6FA]">{piste.name.tr}</p>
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

      {/* 4. Live Announcement Bar & Out-of-Stock Size Flags */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-base font-bold text-[#F4F6FA]">Canlı Üst Duyuru Bandı &amp; Stok Bayrakları</h2>
            <p class="text-xs text-slate-400">
              Vitrindeki en üst duyuru şeridini açıp kapatın ve geçici olarak tükenen bedenleri işaretleyin.
            </p>
          </div>
          <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
            <input
              type="checkbox"
              disabled={!isOwner}
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled((e.currentTarget as HTMLInputElement).checked)}
            />
            <span>Duyuru Aktif</span>
          </label>
        </div>

        <input
          type="text"
          disabled={!isOwner}
          value={announcementText}
          onInput={(e) => setAnnouncementText((e.currentTarget as HTMLInputElement).value)}
          placeholder="Palandöken Ejder Pisti Açık..."
          class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-sm text-[#F4F6FA]"
        />

        <label class="flex flex-col gap-1.5 text-xs text-slate-400">
          <span>Geçici Stok Dışı Bedenler (virgülle ayırın: ör. 44 EU Bot, L (59-61 cm) Kask)</span>
          <input
            type="text"
            disabled={!isOwner}
            value={outOfStockText}
            onInput={(e) => setOutOfStockText((e.currentTarget as HTMLInputElement).value)}
            placeholder="44 EU Bot, L Kask"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-sm text-[#F4F6FA]"
          />
        </label>
      </section>

      {/* 5. Live Palandoken Piste & Lift Status Control */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div>
          <h2 class="font-display text-base font-bold text-[#F4F6FA]">Palandöken Pist &amp; Lift Durumu</h2>
          <p class="text-xs text-slate-400">
            Vitrin ana sayfasındaki canlı havalimanı tarzı pist panosunu tek tıkla güncelleyin.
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
                <div>
                  <p class="text-xs font-bold text-[#F4F6FA]">{piste.name.tr}</p>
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
