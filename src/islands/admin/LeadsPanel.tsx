import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { formatCurrencyTRY, formatDateTime, pickLocalized, sanitizeText } from '../../lib/i18n.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import type {
  LeadRentalRecord,
  LeadSelectedItem,
  LeadSelectedItemsPayload,
  LeadStatus,
} from '../../lib/types.ts';
import {
  buildAdminQuickTemplates,
  buildAdminReplyWhatsAppUrl,
  normalizeWhatsAppPhone,
} from '../../lib/whatsapp.ts';
import AdminIcon from './AdminIcon.tsx';
import WalkInDrawer, { type ShelfVariantItem } from './WalkInDrawer.tsx';

export interface LeadsPanelProps {
  shopName: string;
  showPrices: boolean;
  initialLeads: LeadRentalRecord[];
  googleReviewUrl?: string | null;
  googleMapsUrl?: string | null;
}

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<BarcodeDetectorResult[]>;
}

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

type StatusFilter = 'all' | LeadStatus;
type CameraStatus = 'idle' | 'starting' | 'active' | 'unsupported' | 'denied' | 'error';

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

function getReservationCode(lead: LeadRentalRecord): string {
  const explicit = lead.reservation_code?.trim();
  if (explicit) return explicit.toUpperCase();
  return `SP-${lead.id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

function extractScanCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const spMatch = trimmed.match(/\b(SP-[A-Z0-9]{4,12})\b/i);
  if (spMatch && spMatch[1]) {
    return spMatch[1].toUpperCase();
  }
  const uuidMatch = trimmed.match(
    /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i
  );
  if (uuidMatch && uuidMatch[1]) {
    return uuidMatch[1].toLowerCase();
  }
  return trimmed.toUpperCase();
}

export default function LeadsPanel({
  shopName,
  showPrices,
  initialLeads,
  googleReviewUrl = null,
  googleMapsUrl = null,
}: LeadsPanelProps) {
  const [leads, setLeads] = useState<LeadRentalRecord[]>(initialLeads);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [savingNotesId, setSavingNotesId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [walkInOpen, setWalkInOpen] = useState(false);
  const [shelfVariants, setShelfVariants] = useState<ShelfVariantItem[]>([]);
  const [liveKpis, setLiveKpis] = useState<{
    activeSetsCount: number;
    dueTodayCount: number;
    overdueCount: number;
    pendingLeadsCount: number;
    collectedTry: number;
    remainingTry: number;
  } | null>(null);
  const [custodyBusyId, setCustodyBusyId] = useState<string | null>(null);

  const loadInventoryMeta = async () => {
    try {
      const res = await fetch('/api/admin/inventory', { credentials: 'same-origin' });
      if (!res.ok) return;
      const data = (await res.json()) as {
        variants?: ShelfVariantItem[];
        kpis?: typeof liveKpis;
        leads?: LeadRentalRecord[];
      };
      if (Array.isArray(data.variants)) setShelfVariants(data.variants);
      if (data.kpis) setLiveKpis(data.kpis);
      if (Array.isArray(data.leads) && data.leads.length > 0) {
        setLeads(data.leads);
      }
    } catch {
      // Ignore silent refresh failure
    }
  };

  useEffect(() => {
    void loadInventoryMeta();
  }, []);

  // Quick quote drawer
  const [showQuote, setShowQuote] = useState(false);
  const [quoteTier, setQuoteTier] = useState<'Ekonomi' | 'Performans' | 'Pro VIP' | 'Snowboard'>('Performans');
  const [quoteDays, setQuoteDays] = useState(3);
  const [quoteRiders, setQuoteRiders] = useState(1);

  // Per-lead inline serial & deposit edits
  const [noteDrafts, setNoteDrafts] = useState<Record<string, { serial: string; deposit: string }>>(() => {
    const map: Record<string, { serial: string; deposit: string }> = {};
    for (const l of initialLeads) {
      map[l.id] = {
        serial: l.equipment_serial_no ?? '',
        deposit: l.deposit_note ?? '',
      };
    }
    return map;
  });

  // QR Scanner modal state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [manualCode, setManualCode] = useState('');
  const [scanSearching, setScanSearching] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedLead, setScannedLead] = useState<LeadRentalRecord | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanBusyRef = useRef(false);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }

  function syncDraftsFromLeads(list: LeadRentalRecord[]) {
    setNoteDrafts((prev) => {
      const next = { ...prev };
      for (const l of list) {
        if (!next[l.id]) {
          next[l.id] = {
            serial: l.equipment_serial_no ?? '',
            deposit: l.deposit_note ?? '',
          };
        }
      }
      return next;
    });
  }

  function stopCameraStream() {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop failures
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {
        // Ignore
      }
    }
  }

  function closeScanner() {
    stopCameraStream();
    setScannerOpen(false);
    setCameraStatus('idle');
    setScanError(null);
    setScannedLead(null);
    setManualCode('');
  }

  async function lookupLeadByCode(rawCode: string) {
    const code = extractScanCode(rawCode);
    if (!code) {
      setScanError('Lütfen geçerli bir rezervasyon kodu girin (örn. SP-A1B2C3).');
      return;
    }

    setManualCode(code);
    setScanError(null);
    setScanSearching(true);

    // 1. Fast match in already loaded leads
    const localMatch = leads.find((l) => {
      const resCode = getReservationCode(l);
      const hexPrefix = l.id.replace(/-/g, '').slice(0, 6).toUpperCase();
      return (
        resCode === code ||
        l.id.toLowerCase() === code.toLowerCase() ||
        `SP-${hexPrefix}` === code ||
        hexPrefix === code
      );
    });

    if (localMatch) {
      setScannedLead(localMatch);
      stopCameraStream();
      setCameraStatus('idle');
      setScanSearching(false);
      return;
    }

    // 2. Fetch from server API (?code=...)
    try {
      const res = await fetch(`/api/admin/leads?code=${encodeURIComponent(code)}`, {
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        setScanError('Rezervasyon sorgulanamadı.');
        return;
      }
      const data = (await res.json()) as { leads?: LeadRentalRecord[]; lead?: LeadRentalRecord };
      const found = data.lead ?? data.leads?.[0] ?? null;
      if (!found) {
        setScanError(`"${code}" koduna ait bir kiralama talebi bulunamadı.`);
        return;
      }
      setScannedLead(found);
      setLeads((prev) => (prev.some((x) => x.id === found.id) ? prev : [found, ...prev]));
      syncDraftsFromLeads([found]);
      stopCameraStream();
      setCameraStatus('idle');
    } catch {
      setScanError('Bağlantı hatası — kod doğrulanamadı.');
    } finally {
      setScanSearching(false);
    }
  }

  useEffect(() => {
    if (!scannerOpen || scannedLead) {
      stopCameraStream();
      return;
    }

    let cancelled = false;

    async function startScanner() {
      const DetectorCtor =
        typeof window !== 'undefined'
          ? (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
          : undefined;

      if (!DetectorCtor || !navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('unsupported');
        return;
      }

      setCameraStatus('starting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });

        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus('active');

        const detector = new DetectorCtor({ formats: ['qr_code'] });
        scanTimerRef.current = window.setInterval(async () => {
          if (cancelled || scanBusyRef.current || !videoRef.current) return;
          if (videoRef.current.readyState < 2) return;
          scanBusyRef.current = true;
          try {
            const results = await detector.detect(videoRef.current);
            const firstValue = results.find((r) => Boolean(r.rawValue))?.rawValue;
            if (firstValue && !cancelled) {
              stopCameraStream();
              await lookupLeadByCode(firstValue);
            }
          } catch {
            // Frame decode error ignored
          } finally {
            scanBusyRef.current = false;
          }
        }, 280);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraStatus('denied');
        } else {
          setCameraStatus('error');
        }
      }
    }

    startScanner();

    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [scannerOpen, scannedLead]);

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
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Talepler yenilenemedi.');
        return;
      }
      const data = (await res.json()) as { leads?: LeadRentalRecord[] };
      if (Array.isArray(data.leads)) {
        setLeads(data.leads);
        syncDraftsFromLeads(data.leads);
        showToast('Talepler güncellendi.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setRefreshing(false);
    }
  }

  async function patchLead(
    id: string,
    payload: {
      status?: LeadStatus;
      equipmentSerialNo?: string | null;
      depositNote?: string | null;
    },
    successMessage: string
  ): Promise<LeadRentalRecord | null> {
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...payload }),
      });

      if (res.status === 401) {
        redirectToAdminLogin();
        return null;
      }

      if (!res.ok) {
        showToast('Güncelleme kaydedilemedi.');
        return null;
      }

      const data = (await res.json()) as { lead?: LeadRentalRecord };
      if (data.lead) {
        const updated = data.lead;
        setLeads((prev) => prev.map((item) => (item.id === id ? updated : item)));
        setScannedLead((curr) => (curr && curr.id === id ? updated : curr));
        setNoteDrafts((prev) => ({
          ...prev,
          [id]: {
            serial: updated.equipment_serial_no ?? '',
            deposit: updated.deposit_note ?? '',
          },
        }));
        showToast(successMessage);
        return updated;
      }
      return null;
    } catch {
      showToast('Bağlantı hatası.');
      return null;
    }
  }

  async function changeLeadStatus(id: string, nextStatus: LeadStatus) {
    setUpdatingId(id);
    try {
      await patchLead(
        id,
        { status: nextStatus },
        `Durum "${STATUS_META[nextStatus].label}" olarak güncellendi.`
      );
    } finally {
      setUpdatingId(null);
    }
  }

  async function saveLeadOperationalNotes(id: string) {
    const draft = noteDrafts[id] ?? { serial: '', deposit: '' };
    setSavingNotesId(id);
    try {
      await patchLead(
        id,
        {
          equipmentSerialNo: draft.serial.trim() || null,
          depositNote: draft.deposit.trim() || null,
        },
        'Seri no ve depozito notu kaydedildi.'
      );
    } finally {
      setSavingNotesId(null);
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

  const handleLeadShelfAction = async (
    lead: LeadRentalRecord,
    mode: 'checkout' | 'return'
  ) => {
    if (custodyBusyId) return;
    setCustodyBusyId(lead.id);
    try {
      if (mode === 'checkout') {
        const items = extractItems(lead.selected_items).filter((i) => i.productId && i.variantId);
        if (items.length > 0) {
          const assignRes = await fetch('/api/admin/inventory', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'assign_allocations',
              leadId: lead.id,
              checkoutNow: true,
              allocations: items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId!,
                quantity: Math.max(1, i.quantity || 1),
                serialNo: noteDrafts[lead.id]?.serial?.trim() || null,
              })),
            }),
          });
          if (!assignRes.ok) {
            const errBody = (await assignRes.json().catch(() => ({}))) as { error?: string };
            showToast(
              errBody.error === 'insufficient_stock'
                ? 'Rafta yeterli stok kalmadı!'
                : 'Raftan düşme işlemi başarısız.'
            );
            return;
          }
        } else {
          await changeLeadStatus(lead.id, 'active');
        }
        await loadInventoryMeta();
        showToast('Ekipman teslim edildi ve raftan düşüldü.');
      } else {
        const retRes = await fetch('/api/admin/inventory', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'return', leadId: lead.id }),
        });
        if (!retRes.ok) {
          showToast('Rafa iade işlemi başarısız.');
          return;
        }
        await loadInventoryMeta();
        showToast('Ekipman teslim alındı ve rafa eklendi.');
      }
    } finally {
      setCustodyBusyId(null);
    }
  };

  function downloadLeadsCsv() {
    const cell = (value: unknown) => {
      const text = String(value ?? '').replace(/^[\u0000-\u0020]*([=+\-@])/, "'$1");
      return `"${text.replace(/"/g, '""')}"`;
    };
    const rows = [
      ['Talep Kodu', 'Tarih', 'Ad Soyad', 'Telefon', 'Durum', 'Ekipman', 'Gün', 'Kişi', 'Tahmini Tutar'],
      ...leads.map((lead) => [
        getReservationCode(lead),
        lead.created_at,
        lead.customer_name,
        lead.customer_phone,
        STATUS_META[lead.status]?.label ?? lead.status,
        extractItems(lead.selected_items)
          .map((item) => `${pickLocalized(item.title, 'tr')} ${item.size ?? ''} x${item.quantity}`)
          .join(' | '),
        lead.days,
        lead.rider_count,
        lead.estimated_total ?? '',
      ]),
    ];
    const content = `\uFEFF${rows.map((row) => row.map(cell).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `snowpeak-talepler-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div class="flex flex-col gap-5">
      {/* Executive Command Center KPI Strip */}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-[#38BDF8]">
            ŞU AN KİRADA (SET)
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#38BDF8]">
            {liveKpis?.activeSetsCount ?? counts.active}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-400">
            BUGÜN İADE / GECİKEN
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {liveKpis?.dueTodayCount ?? 0} /{' '}
            <span class={(liveKpis?.overdueCount ?? 0) > 0 ? 'text-rose-400' : 'text-slate-400'}>
              {liveKpis?.overdueCount ?? 0}
            </span>
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
            YENİ TALEPLER
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {liveKpis?.pendingLeadsCount ?? counts.pending}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-400">
            BUGÜNKÜ TAHSİLAT / KALAN
          </div>
          <div class="mt-1 font-display text-base sm:text-lg font-extrabold tabular-nums text-[#F4F6FA]">
            {showPrices
              ? `${formatCurrencyTRY(liveKpis?.collectedTry ?? 0, 'tr')} / ${formatCurrencyTRY(liveKpis?.remainingTry ?? estimatedPipeline, 'tr')}`
              : '—'}
          </div>
        </div>
      </div>

      <div class="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div class="flex w-full min-w-0 flex-wrap gap-2 sm:flex-1">
          {FILTER_ORDER.map((key) => {
            const active = filter === key;
            const label = key === 'all' ? 'Tümü' : STATUS_META[key].label;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                class={[
                  'sp-transition inline-flex min-h-11 min-w-0 max-w-full items-center gap-1.5 rounded-[var(--radius-md)] border px-3 py-2 text-xs font-semibold whitespace-normal text-start cursor-pointer',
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

        <div class="grid w-full min-w-0 grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            class="col-span-2 transition-colors duration-150 inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-center text-xs leading-tight font-bold whitespace-normal text-emerald-100 hover:bg-emerald-500/25 cursor-pointer sm:col-span-1 sm:w-auto sm:text-sm"
          >
            <span>+ Kapıdan Müşteri</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setScannedLead(null);
              setScanError(null);
              setManualCode('');
              setScannerOpen(true);
            }}
            class="transition-colors duration-150 inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-[#F97316]/60 bg-[#F97316]/15 px-3 py-2 text-center text-xs leading-tight font-bold whitespace-normal text-[#F4F6FA] hover:bg-[#F97316]/25 cursor-pointer sm:w-auto sm:px-3.5 sm:text-sm"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              class="text-[#F97316] shrink-0"
              aria-hidden="true"
            >
              <path d="M3 7V5a2 2 0 0 1 2-2h2" />
              <path d="M17 3h2a2 2 0 0 1 2 2v2" />
              <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
              <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
              <rect width="7" height="7" x="7" y="7" rx="1" />
              <path d="M17 17h.01" />
            </svg>
            <span>QR Tara</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQuote((v) => !v)}
            class="transition-colors duration-150 inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-2 text-center text-xs leading-tight font-bold whitespace-normal text-[#F4F6FA] hover:bg-[#38BDF8]/20 cursor-pointer sm:w-auto sm:text-sm"
          >
            <AdminIcon name="tag" size={14} className="text-[#38BDF8]" />
            <span>Hızlı Teklif</span>
          </button>

          <button
            type="button"
            onClick={downloadLeadsCsv}
            class="transition-colors duration-150 inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-2 text-center text-xs leading-tight font-bold whitespace-normal text-sky-100 hover:bg-sky-500/20 cursor-pointer sm:w-auto sm:text-sm"
          >
            <span>CSV İndir (Excel)</span>
          </button>

          <button
            type="button"
            onClick={refreshLeads}
            disabled={refreshing}
            class="sp-transition inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-center text-xs leading-tight font-semibold whitespace-normal text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] disabled:opacity-60 cursor-pointer sm:w-auto sm:text-sm"
          >
            <AdminIcon name="refresh" size={16} className={refreshing ? 'animate-spin' : ''} />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {/* QR Pass Scanner Modal */}
      {scannerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="QR Pass Tarayıcı"
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div class="w-full max-w-lg rounded-2xl border border-[#38BDF8]/35 bg-[#0D111A] p-5 shadow-2xl flex flex-col gap-4 max-h-[90dvh] overflow-y-auto">
            <div class="flex items-center justify-between gap-3">
              <div class="text-start">
                <h2 class="font-display text-base font-extrabold text-[#F4F6FA]">
                  10 Saniye QR Pass Tarayıcı
                </h2>
                <p class="text-xs text-slate-400">
                  Misafirin QR kodunu okutun veya rezervasyon kodunu (SP-XXXXXX) girin.
                </p>
              </div>
              <button
                type="button"
                onClick={closeScanner}
                aria-label="Tarayıcıyı kapat"
                class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/10 bg-[#06080D] text-slate-300 hover:border-[#38BDF8]/50 hover:text-white cursor-pointer"
              >
                <AdminIcon name="close" size={18} />
              </button>
            </div>

            {!scannedLead && (
              <div class="flex flex-col gap-3">
                <div class="relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-[#06080D] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    class={[
                      'h-full w-full object-cover',
                      cameraStatus === 'active' ? 'block' : 'hidden',
                    ].join(' ')}
                  />
                  {cameraStatus === 'active' && (
                    <div class="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div class="h-36 w-36 rounded-2xl border-2 border-[#38BDF8]/80 shadow-[0_0_0_9999px_rgba(6,8,13,0.45)]" />
                    </div>
                  )}
                  {cameraStatus !== 'active' && (
                    <div class="p-4 text-center text-xs text-slate-400">
                      {cameraStatus === 'starting' && 'Kamera başlatılıyor...'}
                      {cameraStatus === 'unsupported' &&
                        'Bu tarayıcı yerel BarcodeDetector QR taramayı desteklemiyor. Aşağıdan rezervasyon kodunu manuel girebilirsiniz.'}
                      {cameraStatus === 'denied' &&
                        'Kamera izni reddedildi. Tarayıcı ayarlarından izin verebilir veya kodu manuel girebilirsiniz.'}
                      {(cameraStatus === 'error' || cameraStatus === 'idle') &&
                        'Kamera önizlemesi açılamadı. Rezervasyon kodunu manuel olarak aşağıdan arayın.'}
                    </div>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    lookupLeadByCode(manualCode);
                  }}
                  class="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={manualCode}
                    onInput={(e) => setManualCode((e.currentTarget as HTMLInputElement).value.toUpperCase())}
                    placeholder="Örn: SP-A1B2C3"
                    aria-label="Rezervasyon Kodu"
                    class="min-h-11 flex-1 rounded-xl border border-white/15 bg-[#06080D] px-3.5 font-mono text-sm uppercase text-[#F4F6FA]"
                  />
                  <button
                    type="submit"
                    disabled={scanSearching}
                    class="min-h-11 shrink-0 rounded-xl bg-[var(--color-cta)] px-4 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
                  >
                    {scanSearching ? 'Aranıyor...' : 'Kodu Bul'}
                  </button>
                </form>

                {scanError && (
                  <p class="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200 text-start">
                    {scanError}
                  </p>
                )}
              </div>
            )}

            {scannedLead && (
              <div class="flex flex-col gap-3 rounded-xl border border-[#38BDF8]/40 bg-[#06080D] p-4">
                <div class="flex items-start justify-between gap-2">
                  <div class="text-start">
                    <span class="font-mono text-[11px] font-bold text-[#38BDF8]">
                      #{getReservationCode(scannedLead)}
                    </span>
                    <h3 class="font-display text-base font-extrabold text-[#F4F6FA]">
                      {sanitizeText(scannedLead.customer_name)}
                    </h3>
                    <p class="text-xs text-slate-400">
                      {scannedLead.days} gün · {scannedLead.rider_count ?? 1} kişi
                      {showPrices
                        ? ` · ${formatCurrencyTRY(Number(scannedLead.estimated_total) || 0, 'tr')}`
                        : ''}
                    </p>
                  </div>
                  <span
                    class={`inline-flex shrink-0 items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${(STATUS_META[scannedLead.status] ?? STATUS_META.pending).badgeClass}`}
                  >
                    {(STATUS_META[scannedLead.status] ?? STATUS_META.pending).label}
                  </span>
                </div>

                <div class="text-xs text-slate-300 text-start">
                  {extractItems(scannedLead.selected_items)
                    .map((it) => {
                      const title = pickLocalized(it.title, 'tr', 'Ekipman');
                      const size = it.size ? ` (${sanitizeText(it.size)})` : '';
                      return `${title}${size} ×${it.quantity}`;
                    })
                    .join(', ') || 'Ekipman seçimi'}
                </div>

                {scannedLead.hotel_delivery?.enabled && (
                  <div class="rounded-lg border border-sky-400/30 bg-sky-950/30 px-3 py-2 text-xs text-sky-200 text-start">
                    Otel Teslimat: {sanitizeText(scannedLead.hotel_delivery.hotelName)}
                    {scannedLead.hotel_delivery.window === 'evening' ? ' (Akşam)' : ' (Sabah)'}
                    {scannedLead.hotel_delivery.roomOrNote
                      ? ` · ${sanitizeText(scannedLead.hotel_delivery.roomOrNote)}`
                      : ''}
                  </div>
                )}

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={updatingId === scannedLead.id}
                    onClick={() => changeLeadStatus(scannedLead.id, 'active')}
                    class="min-h-11 rounded-xl bg-[var(--color-cta)] px-3 py-2 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
                  >
                    {updatingId === scannedLead.id ? '...' : 'Kirada Olarak İşaretle'}
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === scannedLead.id}
                    onClick={() => changeLeadStatus(scannedLead.id, 'returned')}
                    class="min-h-11 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-60 cursor-pointer"
                  >
                    {updatingId === scannedLead.id ? '...' : 'Teslim Alındı'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setScannedLead(null);
                    setManualCode('');
                    setScanError(null);
                  }}
                  class="min-h-10 rounded-xl border border-white/10 bg-[#0D111A] px-3 text-xs font-semibold text-slate-300 hover:border-[#38BDF8]/40 cursor-pointer"
                >
                  Başka QR / Kod Tara
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showQuote && (
        <div class="rounded-2xl border border-[#38BDF8]/35 bg-[#0D111A] p-4 sm:p-5 flex flex-col gap-3">
          <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <span class="min-w-0 font-display text-sm font-bold text-[#F4F6FA]">Instagram DM / WhatsApp Hızlı Teklif</span>
            <button type="button" onClick={() => setShowQuote(false)} class="min-h-11 shrink-0 px-2 text-xs text-slate-400 cursor-pointer">Kapat</button>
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
                <span class="min-w-0 flex-1 whitespace-normal break-words leading-snug text-xs text-slate-300">{quoteText}</span>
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
            const resCode = getReservationCode(lead);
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

            const draft = noteDrafts[lead.id] ?? {
              serial: lead.equipment_serial_no ?? '',
              deposit: lead.deposit_note ?? '',
            };
            const isBusy = updatingId === lead.id;
            const isSavingNotes = savingNotesId === lead.id;

            const riderCount = lead.rider_count ?? 1;
            const digits = normalizeWhatsAppPhone(lead.customer_phone);
            const templates = digits
              ? buildAdminQuickTemplates({
                  customerName: lead.customer_name,
                  shopName,
                  leadId: lead.id,
                  reservationCode: resCode,
                  googleMapsUrl,
                  googleReviewUrl,
                })
              : [];

            return (
              <article
                key={lead.id}
                class="flex flex-col justify-between gap-3.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
              >
                <div class="flex flex-col gap-2.5">
                  <div class="flex items-start justify-between gap-3">
                    <div class="min-w-0 text-start">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <span class="rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#38BDF8]">
                          {resCode}
                        </span>
                        <span class="rounded-md border border-white/10 bg-[#06080D] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-300">
                          {riderCount} Kişi
                        </span>
                        {lead.damage_protection && (
                          <span class="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            Hasar Güvencesi
                          </span>
                        )}
                      </div>
                      <h2 class="mt-1 min-w-0 whitespace-normal break-words leading-snug font-display text-base font-bold text-[var(--color-text)]">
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

                  {lead.hotel_delivery?.enabled && (
                    <div class="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-sm)] border border-sky-400/25 bg-sky-950/30 px-2.5 py-1.5 text-xs text-sky-200 text-start">
                      <AdminIcon name="map-pin" size={13} className="text-[#38BDF8]" />
                      <span class="font-semibold">
                        Otel Teslimat: {sanitizeText(lead.hotel_delivery.hotelName)}
                      </span>
                      <span class="text-sky-300/80">
                        · {lead.hotel_delivery.window === 'evening' ? 'Akşam Alım' : 'Sabah Teslim'}
                      </span>
                      {lead.hotel_delivery.roomOrNote && (
                        <span class="text-sky-200/80">
                          ({sanitizeText(lead.hotel_delivery.roomOrNote)})
                        </span>
                      )}
                    </div>
                  )}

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

                  {/* Inline Equipment Serial No & Deposit Note */}
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-[var(--radius-sm)] border border-white/[0.08] bg-[#06080D]/80 p-2.5">
                    <label class="flex flex-col gap-1 text-[11px] text-slate-400 text-start">
                      <span>Ekipman Seri No</span>
                      <input
                        type="text"
                        maxLength={120}
                        value={draft.serial}
                        onInput={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [lead.id]: {
                              serial: (e.currentTarget as HTMLInputElement).value,
                              deposit: prev[lead.id]?.deposit ?? lead.deposit_note ?? '',
                            },
                          }))
                        }
                        placeholder="Örn. HD-2025-041"
                        class="min-h-9 rounded-lg border border-white/15 bg-[#0D111A] px-2.5 font-mono text-xs text-[#F4F6FA]"
                      />
                    </label>
                    <label class="flex flex-col gap-1 text-[11px] text-slate-400 text-start">
                      <span>Depozito / Emanet Notu</span>
                      <input
                        type="text"
                        maxLength={240}
                        value={draft.deposit}
                        onInput={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [lead.id]: {
                              serial: prev[lead.id]?.serial ?? lead.equipment_serial_no ?? '',
                              deposit: (e.currentTarget as HTMLInputElement).value,
                            },
                          }))
                        }
                        placeholder="Örn. 1.000 TL nakit depozito"
                        class="min-h-9 rounded-lg border border-white/15 bg-[#0D111A] px-2.5 text-xs text-[#F4F6FA]"
                      />
                    </label>
                    <div class="sm:col-span-2 flex justify-end">
                      <button
                        type="button"
                        disabled={isSavingNotes}
                        onClick={() => saveLeadOperationalNotes(lead.id)}
                        class="min-h-8 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 text-[11px] font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/25 disabled:opacity-60 cursor-pointer"
                      >
                        {isSavingNotes ? 'Kaydediliyor...' : 'Seri & Depozito Kaydet'}
                      </button>
                    </div>
                  </div>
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
                        class="sp-transition inline-flex min-h-11 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-3 py-2 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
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

                  {digits && templates.length > 0 && (
                    <div class="flex flex-wrap gap-1.5">
                      {templates.map((tpl) => (
                        <a
                          key={tpl.key}
                          href={`https://wa.me/${digits}?text=${encodeURIComponent(tpl.message)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="rounded-lg border border-white/10 bg-[#06080D] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-[#38BDF8]/50 hover:text-[#F4F6FA]"
                        >
                          {tpl.label}
                        </a>
                      ))}
                    </div>
                  )}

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

                  {(lead.status === 'pending' || lead.status === 'contacted' || lead.status === 'active') && (
                    <div class="flex flex-wrap gap-2 pt-1">
                      {(lead.status === 'pending' || lead.status === 'contacted') && (
                        <button
                          type="button"
                          disabled={custodyBusyId === lead.id}
                          onClick={() => void handleLeadShelfAction(lead, 'checkout')}
                          class="flex-1 min-h-10 rounded-xl border border-[#38BDF8]/50 bg-[#38BDF8]/15 px-3 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/25 cursor-pointer disabled:opacity-50"
                        >
                          {custodyBusyId === lead.id ? 'İşleniyor...' : 'Ekipmanı Teslim Et (Raftan Düş)'}
                        </button>
                      )}
                      {lead.status === 'active' && (
                        <button
                          type="button"
                          disabled={custodyBusyId === lead.id}
                          onClick={() => void handleLeadShelfAction(lead, 'return')}
                          class="flex-1 min-h-10 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-100 hover:bg-emerald-500/25 cursor-pointer disabled:opacity-50"
                        >
                          {custodyBusyId === lead.id ? 'İşleniyor...' : 'İade Al (Rafa Ekle)'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <WalkInDrawer
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        variants={shelfVariants}
        onSaved={loadInventoryMeta}
      />
    </div>
  );
}
