import { useMemo, useState } from 'preact/hooks';
import { formatCurrencyTRY } from '../../lib/i18n.ts';
import type { LeadSource } from '../../lib/types.ts';

export interface ShelfVariantItem {
  id: string;
  product_id: string;
  size_label: string;
  productTitle: string;
  productCategory: string;
  totalStock: number;
  availableStock: number;
  shelf_location?: string | null;
}

export interface WalkInDrawerProps {
  open: boolean;
  onClose: () => void;
  variants: ShelfVariantItem[];
  onSaved: () => Promise<void> | void;
}

interface SelectedSlot {
  productId: string;
  variantId: string;
  quantity: number;
  serialNo: string;
}

export default function WalkInDrawer({
  open,
  onClose,
  variants,
  onSaved,
}: WalkInDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [source, setSource] = useState<LeadSource>('walk_in');
  const [days, setDays] = useState(1);
  const [expectedReturnAt, setExpectedReturnAt] = useState(() => {
    const d = new Date();
    d.setHours(18, 0, 0, 0);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [shoeSize, setShoeSize] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [estimatedTotal, setEstimatedTotal] = useState('1500');
  const [paidAmountTry, setPaidAmountTry] = useState('0');
  const [shelfSearch, setShelfSearch] = useState('');
  const [slots, setSlots] = useState<SelectedSlot[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredVariants = useMemo(() => {
    const q = shelfSearch.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter(
      (v) =>
        v.productTitle.toLowerCase().includes(q) ||
        v.size_label.toLowerCase().includes(q) ||
        (v.shelf_location ?? '').toLowerCase().includes(q)
    );
  }, [variants, shelfSearch]);

  if (!open) return null;

  const remainingTry = Math.max(
    0,
    (Number(estimatedTotal) || 0) - (Number(paidAmountTry) || 0)
  );

  const toggleVariant = (v: ShelfVariantItem) => {
    if (v.availableStock <= 0) return;
    setSlots((prev) => {
      const idx = prev.findIndex((s) => s.variantId === v.id);
      if (idx >= 0) {
        return prev.filter((s) => s.variantId !== v.id);
      }
      return [
        ...prev,
        {
          productId: v.product_id,
          variantId: v.id,
          quantity: 1,
          serialNo: '',
        },
      ];
    });
  };

  const updateSlotSerial = (variantId: string, serialNo: string) => {
    setSlots((prev) =>
      prev.map((s) => (s.variantId === variantId ? { ...s, serialNo } : s))
    );
  };

  const submitWalkIn = async (checkoutNow: boolean) => {
    setErrorMsg(null);
    if (customerName.trim().length < 2 || customerPhone.trim().length < 7) {
      setErrorMsg('Ad Soyad ve geçerli telefon numarası zorunludur.');
      return;
    }
    if (slots.length === 0) {
      setErrorMsg('En az bir raf ürünü/bedeni seçmelisiniz.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'walk_in',
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          source,
          days,
          expectedReturnAt: expectedReturnAt || null,
          heightCm: heightCm ? Number.parseInt(heightCm, 10) : undefined,
          weightKg: weightKg ? Number.parseInt(weightKg, 10) : undefined,
          shoeSize: shoeSize ? Number.parseInt(shoeSize, 10) : undefined,
          depositNote: depositNote.trim() || null,
          customerNotes: customerNotes.trim() || null,
          estimatedTotal: Number(estimatedTotal) || 0,
          paidAmountTry: Number(paidAmountTry) || 0,
          checkoutNow,
          allocations: slots.map((s) => ({
            productId: s.productId,
            variantId: s.variantId,
            quantity: s.quantity,
            serialNo: s.serialNo.trim() || null,
          })),
        }),
      });

      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        if (body.error === 'insufficient_stock') {
          setErrorMsg('Seçilen ürünlerden birinde rafta yeterli stok kalmadı!');
        } else {
          setErrorMsg('Kayıt oluşturulamadı. Alanları kontrol edin.');
        }
        return;
      }

      setCustomerName('');
      setCustomerPhone('');
      setSlots([]);
      setDepositNote('');
      setCustomerNotes('');
      await onSaved();
      onClose();
    } catch {
      setErrorMsg('Bağlantı hatası.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kapıdan Müşteri Ekle"
    >
      <div class="w-full sm:max-w-3xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4 shadow-2xl">
        <div class="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 class="font-display text-lg font-extrabold text-[#F4F6FA]">
              10 Saniyede Kapıdan Müşteri &amp; Raf Çıkışı
            </h2>
            <p class="text-xs text-slate-400">
              Raftaki mevcut ürünlerden seçin; teslim ettiğiniz anda stok otomatik düşer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            class="min-h-10 rounded-xl border border-white/15 bg-[#06080D] px-3 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            Kapat
          </button>
        </div>

        {errorMsg && (
          <div class="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        )}

        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Ad Soyad *</span>
            <input
              type="text"
              value={customerName}
              onInput={(e) => setCustomerName((e.currentTarget as HTMLInputElement).value)}
              placeholder="Örn. Mehmet Kaya"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Telefon *</span>
            <input
              type="tel"
              value={customerPhone}
              onInput={(e) => setCustomerPhone((e.currentTarget as HTMLInputElement).value)}
              placeholder="+90 5xx xxx xx xx"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Geliş Kaynağı</span>
            <select
              value={source}
              onChange={(e) => setSource((e.currentTarget as HTMLSelectElement).value as LeadSource)}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            >
              <option value="walk_in">Kapıdan (Walk-In)</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="instagram">Instagram</option>
              <option value="web">Web</option>
            </select>
          </label>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Gün</span>
            <input
              type="number"
              min={1}
              max={60}
              value={days}
              onInput={(e) => setDays(Math.max(1, Number.parseInt((e.currentTarget as HTMLInputElement).value, 10) || 1))}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
            <span>Beklenen İade Tarihi/Saati</span>
            <input
              type="datetime-local"
              value={expectedReturnAt}
              onInput={(e) => setExpectedReturnAt((e.currentTarget as HTMLInputElement).value)}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Depozito / Otel Notu</span>
            <input
              type="text"
              value={depositNote}
              onInput={(e) => setDepositNote((e.currentTarget as HTMLInputElement).value)}
              placeholder="Sway Otel / 2000₺"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
        </div>

        <div class="grid grid-cols-3 sm:grid-cols-5 gap-3">
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Boy (cm)</span>
            <input
              type="number"
              value={heightCm}
              onInput={(e) => setHeightCm((e.currentTarget as HTMLInputElement).value)}
              placeholder="176"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Kilo (kg)</span>
            <input
              type="number"
              value={weightKg}
              onInput={(e) => setWeightKg((e.currentTarget as HTMLInputElement).value)}
              placeholder="74"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Bot (EU)</span>
            <input
              type="number"
              value={shoeSize}
              onInput={(e) => setShoeSize((e.currentTarget as HTMLInputElement).value)}
              placeholder="42"
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Toplam (TRY)</span>
            <input
              type="number"
              min={0}
              value={estimatedTotal}
              onInput={(e) => setEstimatedTotal((e.currentTarget as HTMLInputElement).value)}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Alınan Kapora</span>
            <input
              type="number"
              min={0}
              value={paidAmountTry}
              onInput={(e) => setPaidAmountTry((e.currentTarget as HTMLInputElement).value)}
              class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
            />
          </label>
        </div>

        <div class="flex items-center justify-between text-xs text-slate-300 px-1">
          <span>Müşteri Notu (opsiyonel)</span>
          <span class="font-mono font-bold text-[#38BDF8]">
            Kalan Bakiye: {formatCurrencyTRY(remainingTry, 'tr')}
          </span>
        </div>
        <input
          type="text"
          value={customerNotes}
          onInput={(e) => setCustomerNotes((e.currentTarget as HTMLInputElement).value)}
          placeholder="Özel din ayarı, sağ/sol ayak tercihi, ekstra bilgi..."
          class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-base sm:text-sm text-[#F4F6FA]"
        />

        {/* Live Shelf Picker */}
        <div class="rounded-2xl border border-white/10 bg-[#06080D] p-3.5 flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-display text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
              Canlı Raf Seçici ({slots.length} seçildi)
            </span>
            <input
              type="search"
              value={shelfSearch}
              onInput={(e) => setShelfSearch((e.currentTarget as HTMLInputElement).value)}
              placeholder="Ürün, beden veya raf ara..."
              class="min-h-9 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-xs text-[#F4F6FA] w-full sm:w-56"
            />
          </div>

          <div class="max-h-52 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filteredVariants.map((v) => {
              const selected = slots.find((s) => s.variantId === v.id);
              const out = v.availableStock <= 0;
              return (
                <div
                  key={v.id}
                  class={`rounded-xl border p-2.5 flex flex-col gap-2 ${
                    selected
                      ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                      : out
                        ? 'border-rose-500/25 bg-rose-950/15 opacity-60'
                        : 'border-white/10 bg-[#0D111A]'
                  }`}
                >
                  <button
                    type="button"
                    disabled={out}
                    onClick={() => toggleVariant(v)}
                    class="flex items-center justify-between gap-2 text-start w-full cursor-pointer disabled:cursor-not-allowed"
                  >
                    <div class="min-w-0">
                      <p class="min-w-0 whitespace-normal break-words leading-snug text-xs font-bold text-[#F4F6FA]">{v.productTitle}</p>
                      <p class="font-mono text-[11px] text-slate-400">
                        Beden: <strong class="text-white">{v.size_label}</strong>
                        {v.shelf_location ? ` · ${v.shelf_location}` : ''}
                      </p>
                    </div>
                    <span
                      class={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        out
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {out ? 'Rafta Yok (Tümü Kirada)' : `Rafta: ${v.availableStock}`}
                    </span>
                  </button>

                  {selected && (
                    <input
                      type="text"
                      value={selected.serialNo}
                      onInput={(e) =>
                        updateSlotSerial(v.id, (e.currentTarget as HTMLInputElement).value)
                      }
                      placeholder="Seri No / Barkod (opsiyonel)"
                      class="min-h-8 rounded-lg border border-white/15 bg-[#06080D] px-2.5 text-xs text-[#F4F6FA]"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-white/10">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitWalkIn(false)}
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-4 text-xs font-bold text-slate-200 hover:border-[#38BDF8]/50 cursor-pointer disabled:opacity-60"
          >
            Sadece Ön Kayıt Oluştur
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitWalkIn(true)}
            class="min-h-11 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-5 text-xs font-extrabold text-[#F4F6FA] hover:bg-[#38BDF8]/30 cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Kaydediliyor...' : 'Kaydet & Raftan Düş (Kiraya Ver)'}
          </button>
        </div>
      </div>
    </div>
  );
}
