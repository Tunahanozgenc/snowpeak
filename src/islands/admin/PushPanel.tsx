import { useState } from 'preact/hooks';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import type { PushDeviceType } from '../../lib/types.ts';
import AdminIcon from './AdminIcon.tsx';

export interface PushPanelProps {
  pushEnabled: boolean;
  initialCount: number;
  initialByDevice: Record<PushDeviceType, number>;
  vapidConfigured: boolean;
}

interface DispatchSummary {
  configured: boolean;
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  cleanedExpired: number;
}

export default function PushPanel({
  pushEnabled,
  initialCount,
  initialByDevice,
  vapidConfigured,
}: PushPanelProps) {
  const [count, setCount] = useState(initialCount);
  const [byDevice, setByDevice] = useState<Record<PushDeviceType, number>>(initialByDevice);
  const [isVapidReady, setIsVapidReady] = useState(vapidConfigured);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [result, setResult] = useState<DispatchSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!pushEnabled) {
    return (
      <div class="rounded-[var(--radius-lg)] border border-[var(--color-warning)]/40 bg-[var(--color-surface)] p-6 text-start">
        <div class="flex items-start gap-3">
          <AdminIcon name="alert" size={20} className="mt-0.5 text-[var(--color-warning)]" />
          <div>
            <h2 class="font-display text-base font-bold text-[var(--color-text)]">
              Push Bildirim Özelliği Kapalı
            </h2>
            <p class="mt-1 text-xs text-[var(--color-muted)]">
              Bu mağazada `features.push` özelliği devre dışı. Bildirim göndermek için mağaza
              özelliklerinden açılmalıdır.
            </p>
          </div>
        </div>
      </div>
    );
  }

  async function refreshStats() {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/push', { credentials: 'same-origin' });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        setError('Abone istatistikleri alınamadı.');
        return;
      }
      const data = (await res.json()) as {
        count?: number;
        byDevice?: Record<PushDeviceType, number>;
        vapidConfigured?: boolean;
      };
      if (typeof data.count === 'number') setCount(data.count);
      if (data.byDevice) setByDevice(data.byDevice);
      if (typeof data.vapidConfigured === 'boolean') setIsVapidReady(data.vapidConfigured);
    } catch {
      setError('Bağlantı hatası.');
    } finally {
      setRefreshing(false);
    }
  }

  async function sendTicklePush() {
    if (sending) return;
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/api/admin/push', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        setError('Bildirim gönderimi başarısız oldu.');
        return;
      }
      const data = (await res.json()) as DispatchSummary;
      setResult(data);
      if (data.cleanedExpired > 0) {
        await refreshStats();
      }
    } catch {
      setError('Bağlantı hatası.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div class="flex flex-col gap-4">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div class="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-start">
          <p class="text-xs font-medium text-[var(--color-muted)]">Toplam Aktif Abone</p>
          <p class="font-display mt-1 text-3xl font-extrabold text-[var(--color-accent)]">
            {count}
          </p>
        </div>

        <div class="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-start sm:col-span-2">
          <div class="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-xs font-medium text-[var(--color-muted)]">Cihaz Dağılımı</p>
            <button
              type="button"
              disabled={refreshing}
              onClick={refreshStats}
              class="sp-transition inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-elevated)] sm:w-auto"
            >
              <AdminIcon name="refresh" size={14} className={refreshing ? 'animate-spin' : ''} />
              <span>Yenile</span>
            </button>
          </div>
          <div class="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-[var(--color-text)]">
            <span class="rounded-[var(--radius-sm)] bg-[var(--color-surface-low)] px-3 py-1.5">
              iOS: {byDevice.ios}
            </span>
            <span class="rounded-[var(--radius-sm)] bg-[var(--color-surface-low)] px-3 py-1.5">
              Android: {byDevice.android}
            </span>
            <span class="rounded-[var(--radius-sm)] bg-[var(--color-surface-low)] px-3 py-1.5">
              Masaüstü: {byDevice.desktop}
            </span>
          </div>
        </div>
      </div>

      {!isVapidReady && (
        <div class="flex items-start gap-2.5 rounded-[var(--radius-lg)] border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-4 text-start text-xs text-[var(--color-warning)]">
          <AdminIcon name="info" size={18} className="mt-0.5 shrink-0" />
          <p>
            Sunucuda VAPID anahtarları (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`)
            henüz tanımlanmamış. Gönderim güvenli modda atlanacaktır (hata vermez).
          </p>
        </div>
      )}

      <div class="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 text-start">
        <h2 class="font-display text-base font-bold text-[var(--color-text)]">
          Anlık Tickle Push Bildirimi
        </h2>
        <p class="mt-1 text-xs text-[var(--color-muted)]">
          RFC 8292 VAPID imzalı boş gövdeli bildirim gönderir; cihazlardaki Service Worker yerel
          bildirimi gösterip talep paneline yönlendirir.
        </p>

        {error && (
          <div class="mt-3 rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-error-container)]/50 px-3.5 py-2.5 text-xs font-medium text-[var(--color-on-error-container)]">
            {error}
          </div>
        )}

        {result && (
          <div class="mt-3 rounded-[var(--radius-md)] border border-[var(--color-accent)]/40 bg-[var(--color-surface-elevated)] px-4 py-3 text-xs text-[var(--color-text)]">
            {!result.configured ? (
              <span>
                VAPID anahtarları ayarlı değil — {result.skipped} abonelik güvenli şekilde atlandı.
              </span>
            ) : (
              <span>
                Toplam: {result.total} · Gönderilen: {result.sent} · Başarısız: {result.failed} ·
                Temizlenen süresi dolmuş: {result.cleanedExpired}
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={sending}
          onClick={sendTicklePush}
          class="cta-target sp-transition mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-4 py-3 text-sm font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60 sm:w-auto"
        >
          <AdminIcon name="bell" size={18} />
          <span>{sending ? 'Gönderiliyor...' : 'Bildirim Gönder'}</span>
        </button>
      </div>
    </div>
  );
}
