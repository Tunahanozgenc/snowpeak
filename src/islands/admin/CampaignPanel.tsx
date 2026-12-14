import { useState } from 'preact/hooks';
import { formatDateTime, pickLocalized } from '../../lib/i18n.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import type { CampaignRecord } from '../../lib/types.ts';
import AdminIcon from './AdminIcon.tsx';

export interface CampaignPanelProps {
  initialCampaigns: CampaignRecord[];
}

export default function CampaignPanel({ initialCampaigns }: CampaignPanelProps) {
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>(initialCampaigns);
  const [titleTr, setTitleTr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [discountPercent, setDiscountPercent] = useState('15');
  const [isMembersOnly, setIsMembersOnly] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [validUntilLocal, setValidUntilLocal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }

  async function handleCreate(event: Event) {
    event.preventDefault();
    if (submitting) return;
    const pct = Number(discountPercent);
    if (!titleTr.trim() || !Number.isInteger(pct) || pct < 0 || pct > 100) {
      showToast('Başlık ve 0–100 arası tam sayı indirim oranı girin.');
      return;
    }

    let validUntilIso: string | null = null;
    if (validUntilLocal.trim()) {
      const parsedDate = new Date(validUntilLocal);
      if (Number.isNaN(parsedDate.getTime())) {
        showToast('Geçerli bir bitiş tarihi seçin.');
        return;
      }
      validUntilIso = parsedDate.toISOString();
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/campaigns', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: {
            tr: titleTr.trim(),
            ...(titleEn.trim() ? { en: titleEn.trim() } : {}),
          },
          discountPercent: pct,
          isMembersOnly,
          isActive,
          validUntil: validUntilIso,
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Kampanya oluşturulamadı.');
        return;
      }
      const data = (await res.json()) as { campaign?: CampaignRecord };
      if (data.campaign) {
        setCampaigns((prev) => [data.campaign!, ...prev]);
        setTitleTr('');
        setTitleEn('');
        setDiscountPercent('15');
        setValidUntilLocal('');
        showToast('Kampanya oluşturuldu.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleField(
    campaign: CampaignRecord,
    field: 'isActive' | 'isMembersOnly',
    nextVal: boolean
  ) {
    setBusyId(campaign.id);
    try {
      const res = await fetch('/api/admin/campaigns', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: campaign.id,
          [field]: nextVal,
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Kampanya güncellenemedi.');
        return;
      }
      const data = (await res.json()) as { campaign?: CampaignRecord };
      if (data.campaign) {
        setCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? data.campaign! : c)));
        showToast('Kampanya güncellendi.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCampaign(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/campaigns?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Kampanya silinemedi.');
        return;
      }
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      showToast('Kampanya silindi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div class="flex flex-col gap-5">
      <form
        onSubmit={handleCreate}
        class="grid grid-cols-1 gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:grid-cols-2"
      >
        <h2 class="font-display text-start text-base font-bold text-[var(--color-text)] sm:col-span-2">
          Yeni Kampanya Oluştur
        </h2>

        <div class="flex flex-col gap-1 text-start">
          <label for="camp-tr" class="text-xs font-semibold text-[var(--color-text)]">
            Kampanya Başlığı (TR)
          </label>
          <input
            id="camp-tr"
            type="text"
            required
            value={titleTr}
            onInput={(e) => setTitleTr((e.currentTarget as HTMLInputElement).value)}
            placeholder="Örn. Hafta İçi %15 Erken Rezervasyon"
            class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
          />
        </div>

        <div class="flex flex-col gap-1 text-start">
          <label for="camp-en" class="text-xs font-semibold text-[var(--color-text)]">
            Başlık (EN - İsteğe bağlı)
          </label>
          <input
            id="camp-en"
            type="text"
            value={titleEn}
            onInput={(e) => setTitleEn((e.currentTarget as HTMLInputElement).value)}
            placeholder="Weekday 15% Early Bird"
            class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
          />
        </div>

        <div class="flex flex-col gap-1 text-start">
          <label for="camp-pct" class="text-xs font-semibold text-[var(--color-text)]">
            İndirim Yüzdesi (%)
          </label>
          <input
            id="camp-pct"
            type="number"
            min="0"
            max="100"
            step="1"
            required
            value={discountPercent}
            onInput={(e) => setDiscountPercent((e.currentTarget as HTMLInputElement).value)}
            class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
          />
        </div>

        <div class="flex flex-col gap-1 text-start">
          <label for="camp-until" class="text-xs font-semibold text-[var(--color-text)]">
            Bitiş Tarihi (İsteğe bağlı)
          </label>
          <input
            id="camp-until"
            type="datetime-local"
            value={validUntilLocal}
            onInput={(e) => setValidUntilLocal((e.currentTarget as HTMLInputElement).value)}
            class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
          />
        </div>

        <div class="flex flex-wrap items-center gap-4 sm:col-span-2">
          <label class="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive((e.currentTarget as HTMLInputElement).checked)}
              class="h-4 w-4 accent-[var(--color-accent)]"
            />
            <span>Hemen Aktif Et</span>
          </label>

          <label class="inline-flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-[var(--color-text)]">
            <input
              type="checkbox"
              checked={isMembersOnly}
              onChange={(e) => setIsMembersOnly((e.currentTarget as HTMLInputElement).checked)}
              class="h-4 w-4 accent-[var(--color-accent)]"
            />
            <span>Yalnızca Üyeler / Öğrenciler</span>
          </label>
        </div>

        <div class="sm:col-span-2">
          <button
            type="submit"
            disabled={submitting}
            class="cta-target sp-transition inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-4 py-2.5 text-sm font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60"
          >
            <AdminIcon name="plus" size={16} />
            <span>{submitting ? 'Oluşturuluyor...' : 'Kampanya Ekle'}</span>
          </button>
        </div>
      </form>

      {toast && (
        <div
          role="status"
          class="rounded-[var(--radius-md)] border border-[var(--color-accent)]/40 bg-[var(--color-surface-elevated)] px-4 py-2.5 text-start text-xs font-semibold text-[var(--color-accent)]"
        >
          {toast}
        </div>
      )}

      {campaigns.length === 0 ? (
        <div class="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
          <p class="text-sm text-[var(--color-muted)]">Henüz tanımlı kampanya yok.</p>
        </div>
      ) : (
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((campaign) => {
            const isBusy = busyId === campaign.id;
            return (
              <article
                key={campaign.id}
                class="flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0 text-start">
                    <h3 class="font-display text-base font-bold text-[var(--color-text)]">
                      {pickLocalized(campaign.title, 'tr', 'Kampanya')}
                    </h3>
                    <p class="mt-1 text-xs text-[var(--color-muted)]">
                      {campaign.valid_until
                        ? `Bitiş: ${formatDateTime(campaign.valid_until, 'tr')}`
                        : 'Süresiz'}
                    </p>
                  </div>
                  <span class="shrink-0 rounded-[var(--radius-sm)] bg-[var(--color-cta)]/20 px-2.5 py-1 text-xs font-extrabold text-[var(--color-cta)]">
                    %{campaign.discount_percent}
                  </span>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)]/50 pt-3">
                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => toggleField(campaign, 'isActive', !campaign.is_active)}
                      class={[
                        'sp-transition inline-flex min-h-11 items-center rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold',
                        campaign.is_active
                          ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/15 text-[var(--color-success)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-muted)]',
                      ].join(' ')}
                    >
                      {campaign.is_active ? 'Aktif' : 'Pasif'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        toggleField(campaign, 'isMembersOnly', !campaign.is_members_only)
                      }
                      class={[
                        'sp-transition inline-flex min-h-11 items-center rounded-[var(--radius-md)] border px-3 py-1.5 text-xs font-semibold',
                        campaign.is_members_only
                          ? 'border-[var(--color-accent)]/40 bg-[var(--color-accent)]/15 text-[var(--color-accent)]'
                          : 'border-[var(--color-border)] bg-[var(--color-surface-low)] text-[var(--color-muted)]',
                      ].join(' ')}
                    >
                      {campaign.is_members_only ? 'Üyelere Özel' : 'Herkese Açık'}
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => deleteCampaign(campaign.id)}
                    aria-label="Kampanyayı sil"
                    class="sp-transition inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-danger)]/35 bg-[var(--color-danger)]/10 px-3 text-xs font-semibold text-[var(--color-danger)] hover:bg-[var(--color-danger)]/20 disabled:opacity-60"
                  >
                    <AdminIcon name="trash" size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
