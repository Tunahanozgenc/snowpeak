import { useEffect, useState } from 'preact/hooks';

interface AnalyticsSummary {
  hasEvents: boolean;
  demo: boolean;
  visitors: { today: number; last7Days: number; last30Days: number };
  googleMapsVisitors: number;
  whatsappOrders: number;
  languageCounts: Record<'tr' | 'en' | 'ru' | 'ar', number>;
  topSizes: Array<{ size: string; count: number }>;
}

const DEMO_SUMMARY: AnalyticsSummary = {
  hasEvents: true,
  demo: true,
  visitors: { today: 38, last7Days: 426, last30Days: 1480 },
  googleMapsVisitors: 312,
  whatsappOrders: 47,
  languageCounts: { tr: 680, en: 390, ru: 288, ar: 122 },
  topSizes: [
    { size: '170 cm', count: 44 },
    { size: '165 cm', count: 38 },
    { size: '175 cm', count: 31 },
  ],
};

const LANGUAGE_LABELS = [
  ['tr', 'Türkçe'],
  ['en', 'English'],
  ['ru', 'Русский'],
  ['ar', 'العربية'],
] as const;

export default function AnalyticsPanel({ isDemo }: { isDemo: boolean }) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/analytics', { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) throw new Error('analytics_unavailable');
        return (await response.json()) as AnalyticsSummary;
      })
      .then((data) => {
        if (!active) return;
        if (isDemo && !data.hasEvents) setSummary(DEMO_SUMMARY);
        else setSummary(data);
      })
      .catch(() => {
        if (!active) return;
        if (isDemo) setSummary(DEMO_SUMMARY);
        else setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [isDemo]);

  if (loadError) {
    return <p class="rounded-xl border border-red-400/30 bg-red-950/30 p-4 text-sm text-red-200">İstatistikler yüklenemedi. Lütfen yeniden deneyin.</p>;
  }
  if (!summary) {
    return <p class="p-6 text-sm text-slate-400">İstatistikler yükleniyor…</p>;
  }

  const totalLanguageViews = Object.values(summary.languageCounts).reduce((sum, count) => sum + count, 0);
  const cards = [
    ['Bugün', summary.visitors.today],
    ['Son 7 Gün', summary.visitors.last7Days],
    ['Son 30 Gün', summary.visitors.last30Days],
    ['Google Haritalar', summary.googleMapsVisitors],
    ['WhatsApp Sipariş Tıklaması', summary.whatsappOrders],
  ] as const;

  return (
    <section class="flex flex-col gap-5">
      {isDemo && !summary.hasEvents && (
        <p class="w-fit rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-200">Örnek Demo Verisi</p>
      )}
      {summary === DEMO_SUMMARY && (
        <p class="w-fit rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-200">Örnek Demo Verisi</p>
      )}
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([label, count]) => (
          <article class="rounded-2xl border border-white/10 bg-[#0D111A] p-4">
            <p class="text-xs text-slate-400">{label}</p>
            <p class="mt-2 font-display text-2xl font-extrabold tabular-nums text-[#F4F6FA]">{count.toLocaleString('tr-TR')}</p>
          </article>
        ))}
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <article class="rounded-2xl border border-white/10 bg-[#0D111A] p-5">
          <h2 class="font-display text-lg font-bold text-[#F4F6FA]">Dil Dağılımı</h2>
          <div class="mt-4 flex flex-col gap-3">
            {LANGUAGE_LABELS.map(([code, label]) => {
              const count = summary.languageCounts[code];
              const percent = totalLanguageViews ? Math.round((count / totalLanguageViews) * 100) : 0;
              return (
                <div>
                  <div class="mb-1 flex justify-between text-xs text-slate-300">
                    <span>{label}</span><span>{percent}% · {count}</span>
                  </div>
                  <div class="h-2 overflow-hidden rounded-full bg-white/10">
                    <div class="h-full rounded-full bg-sky-400" style={`width:${percent}%`} />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
        <article class="rounded-2xl border border-white/10 bg-[#0D111A] p-5">
          <h2 class="font-display text-lg font-bold text-[#F4F6FA]">En Çok Seçilen Bedenler</h2>
          {summary.topSizes.length ? (
            <ol class="mt-4 flex flex-col gap-2">
              {summary.topSizes.map((item) => (
                <li class="flex justify-between rounded-xl bg-black/20 px-3 py-2 text-sm text-slate-200">
                  <span>{item.size}</span><span class="font-bold tabular-nums">{item.count}</span>
                </li>
              ))}
            </ol>
          ) : <p class="mt-3 text-sm text-slate-400">Henüz beden seçimi kaydı yok.</p>}
        </article>
      </div>
    </section>
  );
}
