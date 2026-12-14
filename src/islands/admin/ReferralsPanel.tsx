import { useMemo, useState } from 'preact/hooks';
import { formatCurrencyTRY, formatDateTime, sanitizeText } from '../../lib/i18n.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import { buildQrCells, renderQrSvg } from '../../lib/qr.ts';
import type { RefSourceKind, RefSourceRecord } from '../../lib/types.ts';
import AdminIcon from './AdminIcon.tsx';

export interface ReferralSourceItem extends RefSourceRecord {
  visits: number;
  leadsCount: number;
  activeOrReturnedCount: number;
  estimatedRevenue: number;
}

export interface ReferralsPanelProps {
  initialSources: ReferralSourceItem[];
  siteOrigin: string;
  showPrices: boolean;
}

const KIND_LABELS: Record<RefSourceKind, string> = {
  hotel: 'Otel / Concierge',
  instagram: 'Instagram / Influencer',
  other: 'Diğer Partner',
};

const REF_CODE_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export default function ReferralsPanel({
  initialSources,
  siteOrigin,
  showPrices,
}: ReferralsPanelProps) {
  const [sources, setSources] = useState<ReferralSourceItem[]>(initialSources);
  const [refCode, setRefCode] = useState('');
  const [kind, setKind] = useState<RefSourceKind>('hotel');
  const [label, setLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' && window.location.origin ? window.location.origin : siteOrigin;

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }

  const summary = useMemo(() => {
    let totalVisits = 0;
    let totalLeads = 0;
    let totalConverted = 0;
    for (const s of sources) {
      totalVisits += s.visits;
      totalLeads += s.leadsCount;
      totalConverted += s.activeOrReturnedCount;
    }
    return { totalVisits, totalLeads, totalConverted };
  }, [sources]);

  async function refreshSources() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/referrals', { credentials: 'same-origin' });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Referans verileri yenilenemedi.');
        return;
      }
      const data = (await res.json()) as { sources?: ReferralSourceItem[] };
      if (Array.isArray(data.sources)) {
        setSources(data.sources);
        showToast('Partner istatistikleri güncellendi.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCreate(e: Event) {
    e.preventDefault();
    if (submitting) return;

    const cleanCode = refCode.trim();
    const cleanLabel = label.trim();
    if (!REF_CODE_REGEX.test(cleanCode)) {
      showToast('Referans kodu yalnızca harf, rakam, _ veya - içerebilir (1-64 karakter).');
      return;
    }
    if (!cleanLabel) {
      showToast('Lütfen partner adı / etiketi girin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/referrals', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          refCode: cleanCode,
          kind,
          label: cleanLabel,
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (res.status === 409) {
        showToast('Bu referans kodu zaten kayıtlı.');
        return;
      }
      if (!res.ok) {
        showToast('Referans bağlantısı oluşturulamadı.');
        return;
      }
      const data = (await res.json()) as { source?: ReferralSourceItem };
      if (data.source) {
        setSources((prev) => [data.source!, ...prev]);
        setRefCode('');
        setLabel('');
        showToast('Partner referans bağlantısı oluşturuldu.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/referrals?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Partner kaydı silinemedi.');
        return;
      }
      setSources((prev) => prev.filter((s) => s.id !== id));
      showToast('Partner kaydı silindi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setDeletingId(null);
    }
  }

  function copyPartnerUrl(url: string) {
    navigator.clipboard
      ?.writeText(url)
      .then(() => showToast('Partner bağlantısı panoya kopyalandı.'))
      .catch(() => showToast('Kopyalama başarısız.'));
  }

  function copyQrSvg(url: string, labelText: string) {
    try {
      const svg = renderQrSvg(url, {
        size: 320,
        ariaLabel: `QR ${labelText}`,
      });
      navigator.clipboard
        ?.writeText(svg)
        .then(() => showToast('QR SVG kodu panoya kopyalandı.'))
        .catch(() => showToast('QR SVG kopyalanamadı.'));
    } catch {
      showToast('QR oluşturulamadı (bağlantı çok uzun).');
    }
  }

  function downloadQrSvg(url: string, code: string, labelText: string) {
    try {
      const svg = renderQrSvg(url, {
        size: 400,
        ariaLabel: `QR ${labelText}`,
      });
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `snowpeak-ref-${code}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch {
      showToast('QR SVG indirilemedi.');
    }
  }

  return (
    <div class="flex flex-col gap-5">
      {/* KPI Summary Strip */}
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 text-start">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
            PARTNER KAYNAĞI
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {sources.length}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 text-start">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-[#38BDF8]">
            TOPLAM ZİYARET
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#38BDF8]">
            {summary.totalVisits}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 text-start">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-400">
            ATFEDİLEN TALEP
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">
            {summary.totalLeads}
          </div>
        </div>
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 text-start">
          <div class="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-400">
            KİRAYA DÖNÜŞEN
          </div>
          <div class="mt-1 font-display text-2xl font-extrabold tabular-nums text-emerald-300">
            {summary.totalConverted}
          </div>
        </div>
      </div>

      {/* Create Partner Form */}
      <form
        onSubmit={handleCreate}
        class="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 sm:p-5 sm:grid-cols-3"
      >
        <div class="flex min-w-0 flex-col gap-2 sm:col-span-3 sm:flex-row sm:items-start sm:justify-between">
          <div class="min-w-0 text-start">
            <h2 class="font-display text-base font-bold text-[#F4F6FA]">
              Yeni Partner Referans Bağlantısı &amp; QR
            </h2>
            <p class="text-xs text-slate-400">
              Otel concierge, kayak hocası veya Instagram iş birlikleri için izlenebilir ?ref= bağlantısı üretin.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshSources}
            disabled={refreshing}
            class="sp-transition inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3 py-2 text-xs font-semibold text-[#F4F6FA] hover:border-[#38BDF8]/50 disabled:opacity-60 cursor-pointer sm:w-auto"
          >
            <AdminIcon name="refresh" size={15} className={refreshing ? 'animate-spin' : ''} />
            <span class="hidden sm:inline">Yenile</span>
          </button>
        </div>

        <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
          <span>Partner Adı / Etiket</span>
          <input
            type="text"
            required
            maxLength={100}
            value={label}
            onInput={(e) => setLabel((e.currentTarget as HTMLInputElement).value)}
            placeholder="Örn. Sway Hotels Concierge"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
          />
        </label>

        <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
          <span>Ref Kodu (?ref=...)</span>
          <input
            type="text"
            required
            maxLength={64}
            value={refCode}
            onInput={(e) => setRefCode((e.currentTarget as HTMLInputElement).value)}
            placeholder="sway_hotel"
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 font-mono text-sm text-[#F4F6FA]"
          />
        </label>

        <label class="flex flex-col gap-1 text-xs text-slate-400 text-start">
          <span>Kanal Türü</span>
          <select
            value={kind}
            onChange={(e) => setKind((e.currentTarget as HTMLSelectElement).value as RefSourceKind)}
            class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
          >
            <option value="hotel">Otel / Concierge</option>
            <option value="instagram">Instagram / Influencer</option>
            <option value="other">Diğer Partner</option>
          </select>
        </label>

        <div class="sm:col-span-3 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            class="cta-target sp-transition inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[var(--color-cta)] px-5 py-2.5 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60 cursor-pointer"
          >
            <AdminIcon name="plus" size={16} />
            <span>{submitting ? 'Oluşturuluyor...' : 'Partner Bağlantısı Oluştur'}</span>
          </button>
        </div>
      </form>

      {toast && (
        <div
          role="status"
          class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-2.5 text-start text-xs font-semibold text-[#38BDF8]"
        >
          {toast}
        </div>
      )}

      {sources.length === 0 ? (
        <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-8 text-center">
          <p class="text-sm text-slate-400">
            Henüz partner referans kaynağı oluşturulmadı. Yukarıdaki formdan ilk partner bağlantısını ekleyin.
          </p>
        </div>
      ) : (
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {sources.map((src) => {
            const partnerUrl = `${origin}/tr/?ref=${encodeURIComponent(src.ref_code)}`;
            let qrData: { size: number; rects: Array<{ x: number; y: number }> } | null = null;
            try {
              qrData = buildQrCells(partnerUrl, 4);
            } catch {
              qrData = null;
            }
            const displayLabel = sanitizeText(src.label || src.ref_code);
            const conversionRate =
              src.visits > 0 ? Math.round((src.leadsCount / src.visits) * 100) : 0;

            return (
              <article
                key={src.id}
                class="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 sm:p-5"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0 text-start">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#38BDF8]">
                        ?ref={sanitizeText(src.ref_code)}
                      </span>
                      <span class="rounded-md border border-white/10 bg-[#06080D] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                        {KIND_LABELS[src.kind] ?? src.kind}
                      </span>
                    </div>
                    <h3 class="mt-1.5 min-w-0 whitespace-normal break-words leading-snug font-display text-base font-bold text-[#F4F6FA]">
                      {displayLabel}
                    </h3>
                    <p class="mt-0.5 text-[11px] text-slate-400">
                      Oluşturulma: {formatDateTime(src.created_at, 'tr')}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === src.id}
                    onClick={() => handleDelete(src.id)}
                    aria-label={`${displayLabel} kaynağını sil`}
                    class="sp-transition inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    <AdminIcon name="trash" size={16} />
                  </button>
                </div>

                {/* Live Metrics + Inline QR Preview */}
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 rounded-xl border border-white/[0.08] bg-[#06080D] p-3.5">
                  {qrData ? (
                    <div class="shrink-0 self-center rounded-xl bg-[#F4F6FA] p-2 shadow-sm">
                      <svg
                        viewBox={`0 0 ${qrData.size} ${qrData.size}`}
                        width="96"
                        height="96"
                        role="img"
                        aria-label={`${displayLabel} QR Kodu`}
                        shape-rendering="crispEdges"
                      >
                        <rect width={qrData.size} height={qrData.size} fill="#F4F6FA" />
                        {qrData.rects.map((cell, idx) => (
                          <rect
                            key={idx}
                            x={cell.x}
                            y={cell.y}
                            width="1"
                            height="1"
                            fill="#06080D"
                          />
                        ))}
                      </svg>
                    </div>
                  ) : (
                    <div class="flex h-24 w-24 shrink-0 items-center justify-center self-center rounded-xl border border-white/10 text-center text-[11px] text-slate-400">
                      QR Sınırı Aşıldı
                    </div>
                  )}

                  <div class="flex-1 grid grid-cols-2 gap-2.5 text-start">
                    <div>
                      <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        ZİYARET
                      </div>
                      <div class="font-display text-lg font-extrabold tabular-nums text-[#F4F6FA]">
                        {src.visits}
                      </div>
                    </div>
                    <div>
                      <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        TALEP / DÖNÜŞÜM
                      </div>
                      <div class="font-display text-lg font-extrabold tabular-nums text-[#38BDF8]">
                        {src.leadsCount}{' '}
                        <span class="text-xs font-semibold text-slate-400">
                          (%{conversionRate})
                        </span>
                      </div>
                    </div>
                    <div>
                      <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        AKTİF / İADE
                      </div>
                      <div class="font-display text-sm font-bold tabular-nums text-emerald-300">
                        {src.activeOrReturnedCount}
                      </div>
                    </div>
                    <div>
                      <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        HACİM
                      </div>
                      <div class="font-display text-sm font-bold tabular-nums text-[#F4F6FA]">
                        {showPrices ? formatCurrencyTRY(src.estimatedRevenue, 'tr') : '—'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Partner URL & Copy/Download Actions */}
                <div class="flex flex-col gap-2">
                  <div class="min-w-0 whitespace-normal break-all leading-snug rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-[11px] text-slate-300 text-start">
                    {partnerUrl}
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyPartnerUrl(partnerUrl)}
                      class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-1.5 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/25 cursor-pointer"
                    >
                      <AdminIcon name="copy" size={14} className="text-[#38BDF8]" />
                      <span>Linki Kopyala</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyQrSvg(partnerUrl, displayLabel)}
                      class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#38BDF8]/40 cursor-pointer"
                    >
                      <AdminIcon name="copy" size={14} />
                      <span>QR SVG Kopyala</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadQrSvg(partnerUrl, src.ref_code, displayLabel)}
                      class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#38BDF8]/40 cursor-pointer"
                    >
                      <AdminIcon name="external-link" size={14} />
                      <span>SVG İndir</span>
                    </button>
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
