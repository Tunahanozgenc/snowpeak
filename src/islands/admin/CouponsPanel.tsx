import { useMemo, useState } from 'preact/hooks';
import { formatDateTime } from '../../lib/i18n.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import type { CouponRecord, CouponStatus } from '../../lib/types.ts';
import AdminIcon from './AdminIcon.tsx';

export interface CouponsPanelProps {
  initialCoupons: CouponRecord[];
}

type FilterStatus = 'all' | CouponStatus;

const STATUS_LABELS: Record<CouponStatus, { label: string; cls: string }> = {
  active: {
    label: 'Aktif',
    cls: 'border-[var(--color-success)]/40 bg-[var(--color-success)]/15 text-[var(--color-success)]',
  },
  used: {
    label: 'Kullanıldı',
    cls: 'border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-muted)]',
  },
  expired: {
    label: 'Süresi Doldu',
    cls: 'border-[var(--color-danger)]/40 bg-[var(--color-danger)]/15 text-[var(--color-danger)]',
  },
};

export default function CouponsPanel({ initialCoupons }: CouponsPanelProps) {
  const [coupons, setCoupons] = useState<CouponRecord[]>(initialCoupons);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [quickCode, setQuickCode] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }

  const filteredCoupons = useMemo(() => {
    const q = search.trim().toUpperCase();
    return coupons.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q && !c.code.toUpperCase().includes(q)) return false;
      return true;
    });
  }, [coupons, search, statusFilter]);

  async function refreshCoupons() {
    try {
      const res = await fetch('/api/admin/coupons', { credentials: 'same-origin' });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { coupons?: CouponRecord[] };
      if (Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
    } catch {
      showToast('Kupon listesi yenilenemedi.');
    }
  }

  async function redeemCoupon(payload: { id?: string; code?: string }) {
    if (payload.id) setBusyId(payload.id);
    else setRedeemingCode(true);

    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        coupon?: CouponRecord;
        error?: string;
      };
      if (!res.ok) {
        if (data.error === 'coupon_already_used') {
          showToast('Bu kupon daha önce kullanılmış.');
        } else if (data.error === 'coupon_expired') {
          showToast('Bu kuponun süresi dolmuş.');
        } else if (data.error === 'coupon_not_found') {
          showToast('Kupon kodu bulunamadı.');
        } else {
          showToast('Kupon kullanılamadı.');
        }
        await refreshCoupons();
        return;
      }

      if (data.coupon) {
        setCoupons((prev) => {
          const exists = prev.some((c) => c.id === data.coupon!.id);
          return exists
            ? prev.map((c) => (c.id === data.coupon!.id ? data.coupon! : c))
            : [data.coupon!, ...prev];
        });
        setQuickCode('');
        showToast(`${data.coupon.code} kullanıldı olarak işaretlendi.`);
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setBusyId(null);
      setRedeemingCode(false);
    }
  }

  async function handleQuickRedeem(event: Event) {
    event.preventDefault();
    const cleaned = quickCode.trim().toUpperCase();
    if (!cleaned) return;
    await redeemCoupon({ code: cleaned });
  }

  return (
    <div class="flex flex-col gap-4">
      <form
        onSubmit={handleQuickRedeem}
        class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:flex-row sm:items-end"
      >
        <div class="flex-1 text-start">
          <label for="quick-coupon" class="mb-1 block text-xs font-semibold text-[var(--color-text)]">
            Dükkanda Hızlı Kupon Kullan
          </label>
          <input
            id="quick-coupon"
            type="text"
            value={quickCode}
            onInput={(e) =>
              setQuickCode((e.currentTarget as HTMLInputElement).value.toUpperCase())
            }
            placeholder="SNOW-XXXXX"
            class="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 py-2 font-mono text-sm text-[var(--color-text)] uppercase placeholder:text-[var(--color-muted)]/70"
          />
        </div>
        <button
          type="submit"
          disabled={redeemingCode || !quickCode.trim()}
          class="cta-target sp-transition inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-4 py-2.5 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60"
        >
          <AdminIcon name="check" size={16} />
          <span>{redeemingCode ? 'İşleniyor...' : 'Kodu Kullan'}</span>
        </button>
      </form>

      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          aria-label="Kupon kodu ara"
          value={search}
          onInput={(e) => setSearch((e.currentTarget as HTMLInputElement).value)}
          placeholder="Kod ara (SNOW-...)"
          class="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm text-[var(--color-text)] sm:max-w-xs"
        />

        <div class="flex flex-wrap items-center gap-1.5">
          {(['all', 'active', 'used', 'expired'] as FilterStatus[]).map((key) => {
            const active = statusFilter === key;
            const label = key === 'all' ? 'Tümü' : STATUS_LABELS[key].label;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                class={[
                  'sp-transition min-h-11 rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold',
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-container)]/40 text-[var(--color-accent-on-container)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]',
                ].join(' ')}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          class="rounded-[var(--radius-md)] border border-[var(--color-accent)]/40 bg-[var(--color-surface-elevated)] px-4 py-2.5 text-start text-xs font-semibold text-[var(--color-accent)]"
        >
          {toast}
        </div>
      )}

      {filteredCoupons.length === 0 ? (
        <div class="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p class="text-sm text-[var(--color-muted)]">Eşleşen kupon bulunamadı.</p>
        </div>
      ) : (
        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredCoupons.map((coupon) => {
            const meta = STATUS_LABELS[coupon.status];
            const isBusy = busyId === coupon.id;
            return (
              <article
                key={coupon.id}
                class="flex items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <div class="min-w-0 text-start">
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-base font-extrabold tracking-wide text-[var(--color-text)]">
                      {coupon.code}
                    </span>
                    <span class="rounded-[var(--radius-sm)] bg-[var(--color-accent)]/15 px-2 py-0.5 text-xs font-bold text-[var(--color-accent)]">
                      %{coupon.discount_percent}
                    </span>
                  </div>
                  <p class="mt-1 text-xs text-[var(--color-muted)]">
                    {coupon.valid_until
                      ? `Son: ${formatDateTime(coupon.valid_until, 'tr')}`
                      : 'Süresiz'}
                  </p>
                </div>

                <div class="flex shrink-0 items-center gap-2">
                  {coupon.status === 'active' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => redeemCoupon({ id: coupon.id })}
                      class="sp-transition inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-3 py-2 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60"
                    >
                      <AdminIcon name="check" size={14} />
                      <span>{isBusy ? '...' : 'Kullan'}</span>
                    </button>
                  ) : (
                    <span
                      class={`inline-flex min-h-11 items-center rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold ${meta.cls}`}
                    >
                      {meta.label}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
