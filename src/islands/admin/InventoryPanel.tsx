import { useMemo, useRef, useState } from 'preact/hooks';
import { formatCurrencyTRY, formatDateTime } from '../../lib/i18n.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import { updateRecordById } from '../../lib/inventory-state.ts';
import type { LeadRentalRecord, RentalAllocationRecord, ShopRole } from '../../lib/types.ts';
import { normalizeWhatsAppPhone } from '../../lib/whatsapp.ts';
import WalkInDrawer, { type ShelfVariantItem } from './WalkInDrawer.tsx';

export interface ActiveCustodyItem {
  allocationId: string;
  productId: string;
  variantId: string;
  productTitle: string;
  sizeLabel: string;
  quantity: number;
  serialNo: string | null;
}

export interface ActiveCustodyLead extends LeadRentalRecord {
  custodyItems: ActiveCustodyItem[];
  returnState: 'overdue' | 'today' | 'ontime';
}

export interface EnrichedVariant extends ShelfVariantItem {
  rentedOut: number;
  sku_code?: string | null;
  activeRenters: Array<{
    leadId: string;
    customerName: string;
    customerPhone: string;
    quantity: number;
    serialNo: string | null;
    expectedReturnAt: string | null;
  }>;
}

export interface InventorySnapshot {
  products: Array<{
    id: string;
    category: string;
    title: string;
    priceDaily: number;
    isAvailable: boolean;
  }>;
  variants: EnrichedVariant[];
  activeCustody: ActiveCustodyLead[];
  allocations: RentalAllocationRecord[];
  leads: LeadRentalRecord[];
  kpis: {
    activeSetsCount: number;
    dueTodayCount: number;
    overdueCount: number;
    pendingLeadsCount: number;
    collectedTry: number;
    remainingTry: number;
  };
}

export interface InventoryPanelProps {
  shopName: string;
  role: ShopRole;
  initialSnapshot: InventorySnapshot;
}

type InventoryTab = 'custody' | 'shelves' | 'vault';

const SOURCE_LABELS: Record<string, string> = {
  walk_in: 'Kapıdan',
  web: 'Web',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
};

export default function InventoryPanel({
  shopName,
  role,
  initialSnapshot,
}: InventoryPanelProps) {
  const isOwner = role === 'owner';
  const [snapshot, setSnapshot] = useState<InventorySnapshot>(initialSnapshot);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const [tab, setTab] = useState<InventoryTab>('custody');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingVariantById, setSavingVariantById] = useState<Record<string, boolean>>({});
  const [variantErrorById, setVariantErrorById] = useState<Record<string, string>>({});
  const savingVariantIdsRef = useRef<Record<string, boolean>>({});
  const [expandedVariantId, setExpandedVariantId] = useState<string | null>(null);
  const [shelfFilter, setShelfFilter] = useState('');
  const [vaultQuery, setVaultQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  };

  const refreshSnapshot = async () => {
    try {
      const res = await fetch('/api/admin/inventory', { credentials: 'same-origin' });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as InventorySnapshot;
      snapshotRef.current = data;
      setSnapshot(data);
    } catch {
      showToast('Envanter yenilenemedi.');
    }
  };

  const handleReturnLead = async (leadId: string) => {
    if (busyId) return;
    setBusyId(leadId);
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'return', leadId }),
      });
      if (!res.ok) {
        showToast('İade işlemi başarısız.');
        return;
      }
      await refreshSnapshot();
      showToast('Ekipman teslim alındı ve rafa eklendi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setBusyId(null);
    }
  };

  const adjustVariantStock = async (variantId: string, delta: number) => {
    if (!isOwner || savingVariantIdsRef.current[variantId]) return;
    const variant = snapshotRef.current.variants.find((item) => item.id === variantId);
    if (!variant) return;
    const nextTotal = Math.max(variant.rentedOut, variant.totalStock + delta);
    if (nextTotal === variant.totalStock) return;

    savingVariantIdsRef.current = { ...savingVariantIdsRef.current, [variantId]: true };
    setSavingVariantById((previous) => ({ ...previous, [variantId]: true }));
    setVariantErrorById((previous) => {
      const next = { ...previous };
      delete next[variantId];
      return next;
    });
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, totalStock: nextTotal }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        variant?: {
          id: string;
          total_stock?: number | null;
          available_stock?: number | null;
          stock_count?: number | null;
          shelf_location?: string | null;
          sku_code?: string | null;
        } | null;
      };
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok || !data.variant || data.variant.id !== variantId) {
        throw new Error('stock_update_failed');
      }
      const updated = data.variant;
      const totalStock = Number(updated.total_stock ?? updated.stock_count ?? 0);
      const availableStock = Number(updated.available_stock ?? updated.stock_count ?? 0);
      setSnapshot((previous) => {
        const next = {
          ...previous,
          variants: updateRecordById(previous.variants, variantId, (current) => ({
            ...current,
            totalStock,
            availableStock,
            rentedOut: Math.max(0, totalStock - availableStock),
          })),
        };
        snapshotRef.current = next;
        return next;
      });
      showToast('Raf stoku güncellendi.');
    } catch {
      setVariantErrorById((previous) => ({ ...previous, [variantId]: 'Stok güncellenemedi. Yeniden deneyin.' }));
    } finally {
      const nextSaving = { ...savingVariantIdsRef.current };
      delete nextSaving[variantId];
      savingVariantIdsRef.current = nextSaving;
      setSavingVariantById((previous) => {
        const next = { ...previous };
        delete next[variantId];
        return next;
      });
    }
  };

  const handleKvkkDelete = async (lead: LeadRentalRecord) => {
    if (!isOwner || busyId) return;
    if (!window.confirm(`${lead.customer_name} kaydı KVKK kapsamında kalıcı olarak silinsin mi?`)) {
      return;
    }
    setBusyId(lead.id);
    try {
      const res = await fetch(`/api/admin/inventory?leadId=${encodeURIComponent(lead.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        showToast(body.message || 'Silme işlemi engellendi (üzerinde ekipman olabilir).');
        return;
      }
      await refreshSnapshot();
      showToast('Kayıt KVKK kapsamında kalıcı olarak silindi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredVariants = useMemo(() => {
    const q = shelfFilter.trim().toLowerCase();
    if (!q) return snapshot.variants;
    return snapshot.variants.filter(
      (v) =>
        v.productTitle.toLowerCase().includes(q) ||
        v.size_label.toLowerCase().includes(q) ||
        (v.shelf_location ?? '').toLowerCase().includes(q)
    );
  }, [snapshot.variants, shelfFilter]);

  const checkedOutLeadIds = useMemo(() => {
    const s = new Set<string>();
    for (const a of snapshot.allocations) {
      if (a.status === 'checked_out') s.add(a.lead_id);
    }
    return s;
  }, [snapshot.allocations]);

  const filteredVaultLeads = useMemo(() => {
    const q = vaultQuery.trim().toLowerCase();
    if (!q) return snapshot.leads;
    return snapshot.leads.filter(
      (l) =>
        l.customer_name.toLowerCase().includes(q) ||
        l.customer_phone.toLowerCase().includes(q) ||
        (l.reservation_code ?? '').toLowerCase().includes(q) ||
        (l.deposit_note ?? '').toLowerCase().includes(q) ||
        (l.equipment_serial_no ?? '').toLowerCase().includes(q)
    );
  }, [snapshot.leads, vaultQuery]);

  return (
    <div class="flex flex-col gap-5">
      {toast && (
        <div
          role="status"
          class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-3 text-xs font-semibold text-[#38BDF8]"
        >
          {toast}
        </div>
      )}

      {/* KPI Bar */}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-slate-400">Şu An Kirada</p>
          <p class="font-display text-2xl font-extrabold text-[#38BDF8] tabular-nums">
            {snapshot.kpis.activeSetsCount} <span class="text-xs font-normal text-slate-400">Set</span>
          </p>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-slate-400">Bugün İade / Geciken</p>
          <p class="font-display text-2xl font-extrabold text-amber-300 tabular-nums">
            {snapshot.kpis.dueTodayCount} /{' '}
            <span class={snapshot.kpis.overdueCount > 0 ? 'text-rose-400' : 'text-slate-400'}>
              {snapshot.kpis.overdueCount}
            </span>
          </p>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-slate-400">Bugünkü Tahsilat</p>
          <p class="font-display text-xl font-extrabold text-emerald-300 tabular-nums">
            {formatCurrencyTRY(snapshot.kpis.collectedTry, 'tr')}
          </p>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-slate-400">Kalan Bakiye</p>
          <p class="font-display text-xl font-extrabold text-[#F4F6FA] tabular-nums">
            {formatCurrencyTRY(snapshot.kpis.remainingTry, 'tr')}
          </p>
        </div>
      </div>

      {/* Header Action Bar & Tabs */}
      <div class="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={() => setTab('custody')}
            class={`min-h-11 w-full rounded-xl border px-4 text-xs font-bold cursor-pointer sm:w-auto ${
              tab === 'custody'
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                : 'border-white/10 bg-[#0D111A] text-slate-300'
            }`}
          >
            Kimde Ne Var? ({snapshot.activeCustody.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('shelves')}
            class={`min-h-11 w-full rounded-xl border px-4 text-xs font-bold cursor-pointer sm:w-auto ${
              tab === 'shelves'
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                : 'border-white/10 bg-[#0D111A] text-slate-300'
            }`}
          >
            Canlı Raf Stokları ({snapshot.variants.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('vault')}
            class={`min-h-11 w-full rounded-xl border px-4 text-xs font-bold cursor-pointer sm:w-auto ${
              tab === 'vault'
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                : 'border-white/10 bg-[#0D111A] text-slate-300'
            }`}
          >
            Müşteri Bilgi Deposu ({snapshot.leads.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          class="min-h-11 w-full rounded-xl border border-[#F97316]/60 bg-[#F97316]/20 px-4 text-xs font-extrabold text-[#F4F6FA] hover:bg-[#F97316]/30 cursor-pointer sm:w-auto"
        >
          + Kapıdan Müşteri &amp; Raf Çıkışı
        </button>
      </div>

      {/* TAB 1: Kimde Ne Var? */}
      {tab === 'custody' && (
        <div class="flex flex-col gap-3">
          {snapshot.activeCustody.length === 0 ? (
            <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-8 text-center text-sm text-slate-400">
              Şu anda müşteri zimmetinde aktif ekipman bulunmuyor.
            </div>
          ) : (
            snapshot.activeCustody.map((lead) => {
              const waDigits = normalizeWhatsAppPhone(lead.customer_phone);
              const badgeCls =
                lead.returnState === 'overdue'
                  ? 'border-rose-500/50 bg-rose-500/20 text-rose-200 animate-pulse'
                  : lead.returnState === 'today'
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
              const badgeText =
                lead.returnState === 'overdue'
                  ? 'İade Gecikti!'
                  : lead.returnState === 'today'
                    ? 'Bugün İade'
                    : 'Zamanında';

              return (
                <article
                  key={lead.id}
                  class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 sm:p-5 flex flex-col gap-3"
                >
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <h3 class="font-display text-base font-extrabold text-[#F4F6FA]">
                          {lead.customer_name}
                        </h3>
                        <span class="rounded-md border border-white/10 bg-[#06080D] px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                          {SOURCE_LABELS[lead.source ?? 'web'] ?? 'Web'}
                        </span>
                        <span class={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                          {badgeText}
                        </span>
                      </div>
                      <div class="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                        <a href={`tel:${lead.customer_phone}`} class="text-[#38BDF8] font-semibold hover:underline">
                          {lead.customer_phone}
                        </a>
                        {waDigits && (
                          <a
                            href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Merhaba ${lead.customer_name}, ${shopName} ekipman iadesi hakkında bilgilendirme.`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="text-emerald-300 hover:underline"
                          >
                            WhatsApp
                          </a>
                        )}
                        {lead.deposit_note && (
                          <span class="text-slate-400">· Not/Depozito: {lead.deposit_note}</span>
                        )}
                      </div>
                    </div>

                    <div class="text-end font-mono text-xs">
                      <div class="text-emerald-300">
                        Alınan: {formatCurrencyTRY(Number(lead.paid_amount_try ?? 0), 'tr')}
                      </div>
                      <div class="text-amber-300">
                        Kalan: {formatCurrencyTRY(Number(lead.remaining_amount_try ?? 0), 'tr')}
                      </div>
                    </div>
                  </div>

                  {/* Custody Items */}
                  <div class="rounded-xl border border-white/[0.06] bg-[#06080D] p-3 flex flex-wrap gap-2">
                    {lead.custodyItems.length === 0 ? (
                      <span class="text-xs text-slate-400">
                        Zimmet kalemi atanmamış (yalnızca durum: Kirada).
                      </span>
                    ) : (
                      lead.custodyItems.map((ci) => (
                        <span
                          key={ci.allocationId}
                          class="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/30 bg-[#0D111A] px-2.5 py-1 text-xs text-[#F4F6FA]"
                        >
                          <span class="font-semibold">{ci.productTitle}</span>
                          <span class="font-mono text-[#38BDF8]">{ci.sizeLabel}</span>
                          <span class="text-slate-400">×{ci.quantity}</span>
                          {ci.serialNo && <span class="font-mono text-[10px] text-amber-300">#{ci.serialNo}</span>}
                        </span>
                      ))
                    )}
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span class="font-mono text-[11px] text-slate-400">
                      Beklenen İade:{' '}
                      {lead.expected_return_at ? formatDateTime(lead.expected_return_at, 'tr') : 'Belirtilmedi'}
                    </span>

                    <button
                      type="button"
                      disabled={busyId === lead.id}
                      onClick={() => void handleReturnLead(lead.id)}
                      class="min-h-11 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 text-xs font-extrabold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer disabled:opacity-60"
                    >
                      {busyId === lead.id ? 'İşleniyor...' : 'Teslim Al & Rafa İade Et'}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Canlı Raf Stokları */}
      {tab === 'shelves' && (
        <div class="flex flex-col gap-3">
          <input
            type="search"
            value={shelfFilter}
            onInput={(e) => setShelfFilter((e.currentTarget as HTMLInputElement).value)}
            placeholder="Ürün adı, beden veya raf konumu ara..."
            class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-4 text-base sm:text-sm text-[#F4F6FA]"
          />

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredVariants.map((v) => {
              const pct = v.totalStock > 0 ? Math.round((v.availableStock / v.totalStock) * 100) : 0;
              const isExpanded = expandedVariantId === v.id;
              return (
                <div
                  key={v.id}
                  class="min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 flex flex-col gap-3"
                >
                  <div class="flex min-w-0 items-start justify-between gap-2">
                    <div class="min-w-0 flex-1">
                      <h3 class="min-w-0 whitespace-normal break-words leading-snug font-display text-sm font-bold text-[#F4F6FA]">
                        {v.productTitle}
                      </h3>
                      <p class="font-mono text-xs text-slate-400">
                        Beden: <strong class="text-[#38BDF8]">{v.size_label}</strong>
                        {v.shelf_location ? ` · ${v.shelf_location}` : ''}
                      </p>
                    </div>
                    <span class={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                      v.availableStock === 0
                        ? 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                        : pct <= 25
                          ? 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                          : 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                    }`}>
                      {v.availableStock === 0 ? 'Tükendi' : pct <= 25 ? 'Az' : 'Yeterli'}
                    </span>
                  </div>

                  <div class="flex items-center justify-between gap-2 font-mono text-xs">
                    <span class="text-emerald-300">Rafta: {v.availableStock} / {v.totalStock}</span>
                    <span class="text-amber-300">Kirada: {v.rentedOut}</span>
                  </div>
                  {isOwner && (
                    <div class="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        aria-label={`${v.size_label} stok azalt`}
                        disabled={savingVariantById[v.id] || v.totalStock <= v.rentedOut}
                        onClick={() => void adjustVariantStock(v.id, -1)}
                        class="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-white/15 bg-[#06080D] text-lg font-bold text-slate-200 disabled:opacity-40"
                      >−</button>
                      <span class="inline-flex min-h-11 min-w-0 items-center justify-center rounded-lg border border-white/10 bg-[#06080D] font-mono text-sm font-bold text-[#F4F6FA]">
                        {v.totalStock}
                      </span>
                      <button
                        type="button"
                        aria-label={`${v.size_label} stok artır`}
                        disabled={savingVariantById[v.id]}
                        onClick={() => void adjustVariantStock(v.id, 1)}
                        class="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-white/15 bg-[#06080D] text-lg font-bold text-slate-200 disabled:opacity-40"
                      >+</button>
                    </div>
                  )}
                  {variantErrorById[v.id] && (
                    <p role="alert" class="text-xs text-rose-300">{variantErrorById[v.id]}</p>
                  )}
                  <div class="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      class={`h-full rounded-full ${v.availableStock === 0 ? 'bg-rose-500' : 'bg-[#38BDF8]'}`}
                      style={`width: ${pct}%`}
                    />
                  </div>

                  {v.activeRenters.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedVariantId(isExpanded ? null : v.id)}
                        class="text-xs font-bold text-[#38BDF8] hover:underline cursor-pointer"
                      >
                        Kimde? ({v.activeRenters.length} müşteri) {isExpanded ? '▲' : '▼'}
                      </button>
                      {isExpanded && (
                        <div class="mt-2 rounded-xl border border-white/[0.06] bg-[#06080D] p-2.5 flex flex-col gap-1.5 text-xs">
                          {v.activeRenters.map((r) => (
                            <div key={r.leadId} class="flex items-center justify-between gap-2">
                              <span class="text-[#F4F6FA] font-semibold">
                                {r.customerName} ({r.quantity} adet)
                              </span>
                              <a href={`tel:${r.customerPhone}`} class="text-[#38BDF8] font-mono">
                                {r.customerPhone}
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Müşteri Bilgi Deposu */}
      {tab === 'vault' && (
        <div class="flex flex-col gap-3">
          <input
            type="search"
            value={vaultQuery}
            onInput={(e) => setVaultQuery((e.currentTarget as HTMLInputElement).value)}
            placeholder="Ad, telefon, rezervasyon kodu, otel veya seri no ile ara..."
            class="min-h-11 rounded-xl border border-white/15 bg-[#0D111A] px-4 text-base sm:text-sm text-[#F4F6FA]"
          />

          <div class="flex flex-col gap-2.5">
            {filteredVaultLeads.map((l) => {
              const hasCheckedOut = checkedOutLeadIds.has(l.id);
              return (
                <div
                  key={l.id}
                  class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-display text-sm font-bold text-[#F4F6FA]">{l.customer_name}</span>
                      <span class="font-mono text-[11px] text-[#38BDF8]">
                        {l.reservation_code || `SP-${l.id.slice(0, 6).toUpperCase()}`}
                      </span>
                      <span class="rounded-md border border-white/10 bg-[#06080D] px-2 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        {SOURCE_LABELS[l.source ?? 'web'] ?? 'Web'} · {l.status}
                      </span>
                    </div>
                    <p class="mt-1 text-xs text-slate-400">
                      {l.customer_phone}
                      {l.measurements?.heightCm ? ` · ${l.measurements.heightCm}cm` : ''}
                      {l.measurements?.weightKg ? ` / ${l.measurements.weightKg}kg` : ''}
                      {l.measurements?.shoeSize ? ` / ${l.measurements.shoeSize} EU` : ''}
                      {l.deposit_note ? ` · ${l.deposit_note}` : ''}
                    </p>
                    {l.customer_notes && (
                      <p class="mt-1 text-xs text-slate-300 italic">{l.customer_notes}</p>
                    )}
                  </div>

                  <div class="flex items-center gap-2">
                    <span class="font-mono text-xs text-slate-300">
                      {formatCurrencyTRY(Number(l.estimated_total), 'tr')}
                    </span>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={hasCheckedOut || busyId === l.id}
                        title={hasCheckedOut ? 'Üzerinde ekipman varken silinemez' : 'KVKK Kalıcı Sil'}
                        onClick={() => void handleKvkkDelete(l)}
                        class="min-h-9 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 text-xs font-bold text-rose-200 hover:bg-rose-900/40 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {hasCheckedOut ? 'Ekipman Üzerinde' : 'KVKK Kalıcı Sil'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <WalkInDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        variants={snapshot.variants}
        onSaved={refreshSnapshot}
      />
    </div>
  );
}
