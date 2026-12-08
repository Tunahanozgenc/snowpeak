import { useMemo, useState } from 'preact/hooks';
import { formatCurrencyTRY, formatDateTime, pickLocalized, sanitizeText } from '../../lib/i18n.ts';
import type {
  LeadRentalRecord,
  LeadSelectedItem,
  LeadSelectedItemsPayload,
  LeadStatus,
} from '../../lib/types.ts';
import { buildAdminReplyWhatsAppUrl, normalizeWhatsAppPhone } from '../../lib/whatsapp.ts';
import AdminIcon from './AdminIcon.tsx';

export interface LeadsPanelProps {
  shopName: string;
  showPrices: boolean;
  initialLeads: LeadRentalRecord[];
}

type StatusFilter = 'all' | LeadStatus;

const STATUS_META: Record<
  LeadStatus,
  { label: string; badgeClass: string; next?: LeadStatus; nextLabel?: string }
> = {
  pending: {
    label: 'Bekliyor',
    badgeClass: 'bg-[var(--color-warning)]/15 text-[var(--color-warning)] border-[var(--color-warning)]/30',
    next: 'contacted',
    nextLabel: 'İletişimde İşaretle',
  },
  contacted: {
    label: 'İletişimde',
    badgeClass: 'bg-[var(--color-accent)]/15 text-[var(--color-accent)] border-[var(--color-accent)]/30',
    next: 'active',
    nextLabel: 'Kiraya Ver',
  },
  active: {
    label: 'Kirada',
    badgeClass: 'bg-[var(--color-cta)]/15 text-[var(--color-cta)] border-[var(--color-cta)]/30',
    next: 'returned',
    nextLabel: 'İade Al',
  },
  returned: {
    label: 'İade Edildi',
    badgeClass: 'bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/30',
  },
  cancelled: {
    label: 'İptal',
    badgeClass: 'bg-[var(--color-danger)]/15 text-[var(--color-danger)] border-[var(--color-danger)]/30',
  },
};

const FILTER_ORDER: StatusFilter[] = [
  'all',
  'pending',
  'contacted',
  'active',
  'returned',
  'cancelled',
];

function extractItems(raw: LeadRentalRecord['selected_items']): LeadSelectedItem[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object' && Array.isArray((raw as LeadSelectedItemsPayload).items)) {
    return (raw as LeadSelectedItemsPayload).items;
  }
  return [];
}

export default function LeadsPanel({
  shopName,
  showPrices,
  initialLeads,
}: LeadsPanelProps) {
  const [leads, setLeads] = useState<LeadRentalRecord[]>(initialLeads);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showQuote, setShowQuote] = useState(false);
  const [quoteTier, setQuoteTier] = useState<'Ekonomi' | 'Performans' | 'Pro VIP' | 'Snowboard'>('Performans');
  const [quoteDays, setQuoteDays] = useState(3);
  const [quoteRiders, setQuoteRiders] = useState(1);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      all: leads.length,
      pending: 0,
      contacted: 0,
      active: 0,
      returned: 0,
      cancelled: 0,
    };
    for (const lead of leads) {
      if (lead.status in map) {
        map[lead.status] += 1;
      }
    }
    return map;
  }, [leads]);

  const filteredLeads = useMemo(() => {
    if (filter === 'all') return leads;
    return leads.filter((l) => l.status === filter);
  }, [leads, filter]);

  async function refreshLeads() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/leads', { credentials: 'same-origin' });
      if (res.status === 401) {
        window.location.href = '/admin';
        return;
      }
      if (!res.ok) {
        showToast('Talepler yenilenemedi.');
        return;
      }
      const data = (await res.json()) as { leads?: LeadRentalRecord[] };
      if (Array.isArray(data.leads)) {
        setLeads(data.leads);
        showToast('Talepler güncellendi.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setRefreshing(false);
    }
  }

  async function changeLeadStatus(id: string, nextStatus: LeadStatus) {
    setUpdatingId(id);
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: nextStatus }),
      });

      if (res.status === 401) {
        window.location.href = '/admin';
        return;
      }

      if (!res.ok) {
        showToast('Durum güncellenemedi.');
        return;
      }

      const data = (await res.json()) as { lead?: LeadRentalRecord };
      if (data.lead) {
        setLeads((prev) => prev.map((item) => (item.id === id ? data.lead! : item)));
        showToast(`Durum "${STATUS_META[nextStatus].label}" olarak güncellendi.`);
      }
    } catch {
      showToast('Durum güncelleme hatası.');
    } finally {
      setUpdatingId(null);
    }
  }

  const estimatedPipeline = useMemo(() => {
    let total = 0;
    for (const l of leads) {
      if (l.status !== 'cancelled' && typeof l.estimated_total === 'number') {
        total += l.estimated_total;
      }
    }
    return total;
  }, [leads]);

  return (
    <div class="flex flex-col gap-5">
      {/* Executive Command Center KPI Strip */}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
            TOPLAM TALEP
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {counts.all}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-400">
            BEKLEYEN ONAY
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {counts.pending}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-[#38BDF8]">
            AKTİF KİRADA
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#38BDF8]">
            {counts.active}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
            TAHMİNİ HACİM
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {showPrices ? formatCurrencyTRY(estimatedPipeline, 'tr') : '—'}
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2">
        <div class="flex flex-wrap items-center gap-2">
          {FILTER_ORDER.map((key) => {
            const active = filter === key;
            const label = key === 'all' ? 'Tümü' : STATUS_META[key].label;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                class={[
                  'sp-transition inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 py-2 text-xs font-semibold whitespace-nowrap',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-container)]/40 text-[var(--color-accent-on-container)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-text)]',
                ].join(' ')}
              >
                <span>{label}</span>
                <span class="rounded-[var(--radius-full)] bg-[var(--color-surface-highest)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-text)]">
                  {counts[key]}
                </span>
              </button>
            );
          })}
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowQuote((v) => !v)}
            class="transition-colors duration-150 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-2 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/20 cursor-pointer"
          >
            <AdminIcon name="tag" size={14} className="text-[#38BDF8]" />
            <span>Hızlı Teklif</span>
          </button>
          <button
            type="button"
            onClick={refreshLeads}
            disabled={refreshing}
            class="sp-transition inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] disabled:opacity-60"
          >
            <AdminIcon name="refresh" size={16} className={refreshing ? 'animate-spin' : ''} />
            <span class="hidden sm:inline">Yenile</span>
          </button>
        </div>
      </div>

      {showQuote && (
        <div class="rounded-2xl border border-[#38BDF8]/35 bg-[#0D111A] p-4 sm:p-5 flex flex-col gap-3">
          <div class="flex items-center justify-between">
            <span class="font-display text-sm font-bold text-[#F4F6FA]">Instagram DM / WhatsApp Hızlı Teklif</span>
            <button type="button" onClick={() => setShowQuote(false)} class="text-xs text-slate-400 cursor-pointer">Kapat</button>
          </div>
          <div class="grid grid-cols-3 gap-2.5">
            <select
              value={quoteTier}
              onChange={(e) => setQuoteTier((e.currentTarget as HTMLSelectElement).value as 'Ekonomi' | 'Performans' | 'Pro VIP' | 'Snowboard')}
              class="min-h-10 rounded-xl border border-white/15 bg-[#06080D] px-2.5 text-xs text-[#F4F6FA]"
            >
              <option value="Ekonomi">Ekonomi (900 TL/g)</option>
              <option value="Performans">Performans (1.300 TL/g)</option>
              <option value="Pro VIP">Pro VIP (1.750 TL/g)</option>
              <option value="Snowboard">Snowboard (1.350 TL/g)</option>
            </select>
            <input
              type="number"
              min={1}
              max={14}
              value={quoteDays}
              onInput={(e) => setQuoteDays(Math.max(1, Number((e.currentTarget as HTMLInputElement).value)))}
              class="min-h-10 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-xs text-[#F4F6FA]"
              aria-label="Gün"
            />
            <input
              type="number"
              min={1}
              max={10}
              value={quoteRiders}
              onInput={(e) => setQuoteRiders(Math.max(1, Number((e.currentTarget as HTMLInputElement).value)))}
              class="min-h-10 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-xs text-[#F4F6FA]"
              aria-label="Kişi"
            />
          </div>
          {(() => {
            const unit = quoteTier === 'Ekonomi' ? 900 : quoteTier === 'Pro VIP' ? 1750 : quoteTier === 'Snowboard' ? 1350 : 1300;
            const total = unit * quoteDays * quoteRiders;
            const origin = typeof window !== 'undefined' ? window.location.origin : '';
            const quoteText = `${shopName} — ${quoteTier} Set (${quoteDays} Gün × ${quoteRiders} Kişi): ${formatCurrencyTRY(total, 'tr')}. Ön kayıt için: ${origin}/tr/paket?days=${quoteDays}`;
            return (
              <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#06080D] px-3.5 py-2.5">
                <span class="text-xs text-slate-300 truncate">{quoteText}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(quoteText).catch(() => {});
                    showToast('Teklif mesajı panoya kopyalandı.');
                  }}
                  class="shrink-0 rounded-lg border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 py-1.5 text-xs font-bold text-[#F4F6FA] cursor-pointer"
                >
                  Kopyala
                </button>
              </div>
            );
          })()}
        </div>
      )}

      {toast && (
        <div
          role="status"
          class="rounded-[var(--radius-md)] border border-[var(--color-accent)]/40 bg-[var(--color-surface-elevated)] px-4 py-2.5 text-start text-xs font-semibold text-[var(--color-accent)]"
        >
          {toast}
        </div>
      )}

      {filteredLeads.length === 0 ? (
        <div class="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p class="text-sm font-medium text-[var(--color-muted)]">
            Bu filtrede henüz kiralama talebi yok.
          </p>
        </div>
      ) : (
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredLeads.map((lead) => {
            const meta = STATUS_META[lead.status] ?? STATUS_META.pending;
            const items = extractItems(lead.selected_items);
            const itemSummary =
              items.length > 0
                ? items
                    .map((it) => {
                      const title = pickLocalized(it.title, 'tr', 'Ekipman');
                      const size = it.size ? ` (${sanitizeText(it.size)})` : '';
                      return `${title}${size} ×${it.quantity}`;
                    })
                    .join(', ')
                : 'Ekipman seçimi';

            const waUrl = buildAdminReplyWhatsAppUrl({
              customerPhone: lead.customer_phone,
              customerName: lead.customer_name,
              shopName,
              leadId: lead.id,
              lang: 'tr',
            });

            const isBusy = updatingId === lead.id;

            return (
              <article
                key={lead.id}
                class="flex flex-col justify-between gap-3.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
              >
                <div class="flex flex-col gap-2.5">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0 text-start">
                      <h2 class="font-display truncate text-base font-bold text-[var(--color-text)]">
                        {sanitizeText(lead.customer_name)}
                      </h2>
                      <p class="mt-0.5 text-xs text-[var(--color-muted)]">
                        {itemSummary} · {lead.days} gün
                      </p>
                    </div>
                    <span
                      class={`inline-flex shrink-0 items-center rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-muted)]">
                    <div class="flex flex-wrap items-center gap-2">
                      {lead.ref_source && (
                        <span class="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--color-surface-elevated)] px-2 py-1 font-medium text-[var(--color-accent)]">
                          <AdminIcon name="tag" size={12} />
                          <span>?ref={sanitizeText(lead.ref_source)}</span>
                        </span>
                      )}
                      {showPrices && (
                        <span class="font-semibold text-[var(--color-text)]">
                          {formatCurrencyTRY(Number(lead.estimated_total) || 0, 'tr')}
                        </span>
                      )}
                    </div>
                    <span>{formatDateTime(lead.created_at, 'tr')}</span>
                  </div>

                  {lead.measurements &&
                    (lead.measurements.heightCm ||
                      lead.measurements.weightKg ||
                      lead.measurements.shoeSize) && (
                      <div class="flex flex-wrap items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-low)] px-2.5 py-1.5 text-xs text-[var(--color-muted)]">
                        <AdminIcon name="ruler" size={14} className="text-[var(--color-accent)]" />
                        <span>
                          {[
                            lead.measurements.heightCm ? `${lead.measurements.heightCm} cm` : null,
                            lead.measurements.weightKg ? `${lead.measurements.weightKg} kg` : null,
                            lead.measurements.shoeSize ? `EU ${lead.measurements.shoeSize}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </div>
                    )}
                </div>

                <div class="flex flex-col gap-2 border-t border-[var(--color-border)]/50 pt-3">
                  <div class="grid grid-cols-2 gap-2">
                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="sp-transition inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-highest)]"
                      >
                        <AdminIcon name="message" size={16} className="text-[var(--color-accent)]" />
                        <span>WhatsApp&apos;a Yaz</span>
                      </a>
                    ) : (
                      <span class="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-surface-low)] px-3 py-2 text-xs text-[var(--color-muted)]">
                        Geçersiz No
                      </span>
                    )}

                    {meta.next ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => changeLeadStatus(lead.id, meta.next!)}
                        class="sp-transition inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-3 py-2 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60"
                      >
                        <AdminIcon name="check" size={16} />
                        <span>{isBusy ? '...' : meta.nextLabel}</span>
                      </button>
                    ) : (
                      <span class="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)]/60 bg-[var(--color-surface-low)] px-3 py-2 text-xs font-medium text-[var(--color-muted)]">
                        {meta.label}
                      </span>
                    )}
                  </div>

                  {(() => {
                    const digits = normalizeWhatsAppPhone(lead.customer_phone);
                    if (!digits) return null;
                    const shortRef = lead.id.slice(0, 6).toUpperCase();
                    const templates = [
                      {
                        label: 'Ekipman Hazır ✅',
                        msg: `Merhaba ${sanitizeText(lead.customer_name)}, ${shopName} olarak #${shortRef} numaralı ekipmanlarınızı ölçülerinize göre hazırladık. Mağazamızda 2 dakikada teslim alabilirsiniz.`,
                      },
                      {
                        label: 'Müsaitlik Onayı 🎿',
                        msg: `Merhaba ${sanitizeText(lead.customer_name)}, #${shortRef} talebiniz onaylandı. Seçtiğiniz setler sizin için ayrılmıştır.`,
                      },
                      {
                        label: 'Konum Gönder 📍',
                        msg: `Merhaba ${sanitizeText(lead.customer_name)}, ${shopName} Palandöken Gondola istasyonuna 350m mesafededir: https://maps.google.com/?q=39.8528,41.2836`,
                      },
                    ];
                    return (
                      <div class="flex flex-wrap gap-1.5">
                        {templates.map((tpl) => (
                          <a
                            key={tpl.label}
                            href={`https://wa.me/${digits}?text=${encodeURIComponent(tpl.msg)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="rounded-lg border border-white/10 bg-[#06080D] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-[#38BDF8]/50 hover:text-[#F4F6FA]"
                          >
                            {tpl.label}
                          </a>
                        ))}
                      </div>
                    );
                  })()}

                  <div class="flex items-center justify-between gap-2">
                    <label
                      for={`lead-status-${lead.id}`}
                      class="text-[11px] font-medium text-[var(--color-muted)]"
                    >
                      Durum Değiştir:
                    </label>
                    <select
                      id={`lead-status-${lead.id}`}
                      disabled={isBusy}
                      value={lead.status}
                      onChange={(e) =>
                        changeLeadStatus(
                          lead.id,
                          (e.currentTarget as HTMLSelectElement).value as LeadStatus
                        )
                      }
                      class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text)]"
                    >
                      <option value="pending">Bekliyor</option>
                      <option value="contacted">İletişimde</option>
                      <option value="active">Kirada</option>
                      <option value="returned">İade Edildi</option>
                      <option value="cancelled">İptal</option>
                    </select>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
