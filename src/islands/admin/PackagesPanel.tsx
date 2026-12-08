import { useState } from 'preact/hooks';
import { formatCurrencyTRY, pickLocalized } from '../../lib/i18n.ts';
import type { ShopPackageRecord } from '../../lib/cms.ts';
import type { ShopRole } from '../../lib/types.ts';

export interface PackagesPanelProps {
  initialPackages: ShopPackageRecord[];
  role: ShopRole;
}

export default function PackagesPanel({ initialPackages, role }: PackagesPanelProps) {
  const isOwner = role === 'owner';
  const [packages, setPackages] = useState<ShopPackageRecord[]>(initialPackages);
  const [editing, setEditing] = useState<ShopPackageRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [slug, setSlug] = useState('');
  const [titleTr, setTitleTr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [subtitleTr, setSubtitleTr] = useState('');
  const [discipline, setDiscipline] = useState<'ski' | 'snowboard' | 'kids' | 'vip'>('ski');
  const [p1, setP1] = useState(1200);
  const [p2, setP2] = useState(2250);
  const [p3, setP3] = useState(3250);
  const [p5, setP5] = useState(5100);
  const [p7, setP7] = useState(6700);
  const [includedText, setIncludedText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast((c) => (c === m ? null : c)), 2800);
  };

  const openCreate = () => {
    setEditing(null);
    setCreating(true);
    setSlug('');
    setTitleTr('');
    setTitleEn('');
    setSubtitleTr('');
    setDiscipline('ski');
    setP1(1200);
    setP2(2250);
    setP3(3250);
    setP5(5100);
    setP7(6700);
    setIncludedText('Kayak Seti\nOzonlu Bot (EU/MP)\nBaton Seti');
    setImageUrl('/images/editorial/gear-skis.jpg');
    setIsFeatured(false);
    setIsActive(true);
  };

  const openEdit = (pkg: ShopPackageRecord) => {
    setCreating(false);
    setEditing(pkg);
    setSlug(pkg.slug);
    setTitleTr(pickLocalized(pkg.title, 'tr'));
    setTitleEn(pkg.title.en ?? '');
    setSubtitleTr(pickLocalized(pkg.subtitle, 'tr'));
    setDiscipline(pkg.discipline);
    setP1(Number(pkg.price_1d));
    setP2(Number(pkg.price_2d));
    setP3(Number(pkg.price_3d));
    setP5(Number(pkg.price_5d));
    setP7(Number(pkg.price_7d));
    setIncludedText((pkg.included_items ?? []).join('\n'));
    setImageUrl(pkg.image_url ?? '');
    setIsFeatured(pkg.is_featured);
    setIsActive(pkg.is_active);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!isOwner || busy) return;
    setBusy(true);
    const includedItems = includedText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (creating) {
        const res = await fetch('/api/admin/packages', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug: slug.trim().toLowerCase(),
            titleTr,
            titleEn: titleEn || undefined,
            subtitleTr,
            discipline,
            price1d: Number(p1),
            price2d: Number(p2),
            price3d: Number(p3),
            price5d: Number(p5),
            price7d: Number(p7),
            includedItems,
            imageUrl: imageUrl.trim() || null,
            isFeatured,
            isActive,
            sortOrder: packages.length + 1,
          }),
        });
        const body = (await res.json().catch(() => ({}))) as { package?: ShopPackageRecord };
        if (!res.ok || !body.package) {
          showToast('Paket eklenemedi (007 migration çalıştırılmış olmalı).');
          return;
        }
        setPackages((prev) => [...prev, body.package!]);
        setCreating(false);
        showToast('Yeni paket oluşturuldu.');
      } else if (editing) {
        const res = await fetch('/api/admin/packages', {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editing.id,
            titleTr,
            titleEn: titleEn || undefined,
            subtitleTr,
            discipline,
            price1d: Number(p1),
            price2d: Number(p2),
            price3d: Number(p3),
            price5d: Number(p5),
            price7d: Number(p7),
            includedItems,
            imageUrl: imageUrl.trim() || null,
            isFeatured,
            isActive,
          }),
        });
        const body = (await res.json().catch(() => ({}))) as { package?: ShopPackageRecord };
        if (!res.ok || !body.package) {
          showToast('Güncelleme başarısız.');
          return;
        }
        setPackages((prev) => prev.map((x) => (x.id === body.package!.id ? body.package! : x)));
        setEditing(null);
        showToast('Paket güncellendi.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!isOwner || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/packages?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.ok) {
        setPackages((prev) => prev.filter((x) => x.id !== id));
        showToast('Paket silindi.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="flex flex-col gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-lg font-extrabold text-[#F4F6FA]">Dinamik Paket Yöneticisi</h2>
          <p class="text-xs text-slate-400">
            Vitrin, fiyat listesi ve sihirbazdaki tüm kiralama paketlerini buradan yönetin.
          </p>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={openCreate}
            class="transition-colors duration-150 min-h-11 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-4 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/25 cursor-pointer"
          >
            + Yeni Paket Ekle
          </button>
        )}
      </div>

      {toast && (
        <div role="status" class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-2.5 text-xs font-semibold text-[#38BDF8]">
          {toast}
        </div>
      )}

      {(creating || editing) && (
        <form onSubmit={handleSubmit} class="rounded-2xl border border-[#38BDF8]/35 bg-[#0D111A] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {creating && (
            <label class="flex flex-col gap-1 text-xs text-slate-400">
              <span>Slug (ör. pro-carving)</span>
              <input
                type="text"
                required
                pattern="[a-z0-9-]+"
                value={slug}
                onInput={(e) => setSlug((e.currentTarget as HTMLInputElement).value)}
                class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-3 font-mono text-sm text-[#F4F6FA]"
              />
            </label>
          )}
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Paket Başlığı (TR) *</span>
            <input
              type="text"
              required
              value={titleTr}
              onInput={(e) => setTitleTr((e.currentTarget as HTMLInputElement).value)}
              class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>İngilizce Başlık (EN - opsiyonel)</span>
            <input
              type="text"
              value={titleEn}
              onInput={(e) => setTitleEn((e.currentTarget as HTMLInputElement).value)}
              class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Alt Başlık / Flex Bilgisi</span>
            <input
              type="text"
              value={subtitleTr}
              onInput={(e) => setSubtitleTr((e.currentTarget as HTMLInputElement).value)}
              class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
            />
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Disiplin</span>
            <select
              value={discipline}
              onChange={(e) => setDiscipline((e.currentTarget as HTMLSelectElement).value as 'ski' | 'snowboard' | 'kids' | 'vip')}
              class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-3 text-sm text-[#F4F6FA]"
            >
              <option value="ski">Kayak</option>
              <option value="snowboard">Snowboard</option>
              <option value="kids">Çocuk</option>
              <option value="vip">VIP</option>
            </select>
          </label>
          <label class="flex flex-col gap-1 text-xs text-slate-400">
            <span>Görsel URL</span>
            <input
              type="text"
              value={imageUrl}
              onInput={(e) => setImageUrl((e.currentTarget as HTMLInputElement).value)}
              class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-3 text-xs text-[#F4F6FA]"
            />
          </label>

          <div class="sm:col-span-2 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {(
              [
                ['1 Gün', p1, setP1],
                ['2 Gün', p2, setP2],
                ['3 Gün', p3, setP3],
                ['5 Gün', p5, setP5],
                ['7 Gün', p7, setP7],
              ] as const
            ).map(([lbl, val, fn]) => (
              <label key={lbl} class="flex flex-col gap-1 text-xs text-slate-400">
                <span>{lbl} (TL)</span>
                <input
                  type="number"
                  min={0}
                  value={val}
                  onInput={(e) => fn(Number((e.currentTarget as HTMLInputElement).value))}
                  class="min-h-10 rounded-lg border border-white/15 bg-[#06080D] px-2.5 font-mono text-sm tabular-nums text-[#F4F6FA]"
                />
              </label>
            ))}
          </div>

          <label class="flex flex-col gap-1 text-xs text-slate-400 sm:col-span-2">
            <span>Dahil Ekipmanlar (her satıra bir madde)</span>
            <textarea
              rows={4}
              value={includedText}
              onInput={(e) => setIncludedText((e.currentTarget as HTMLTextAreaElement).value)}
              class="rounded-lg border border-white/15 bg-[#06080D] p-3 text-sm text-[#F4F6FA]"
            />
          </label>

          <div class="flex items-center gap-5 sm:col-span-2">
            <label class="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
              <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured((e.currentTarget as HTMLInputElement).checked)} />
              <span>Öne Çıkan (PRO PICK)</span>
            </label>
            <label class="inline-flex items-center gap-2 text-xs text-[#F4F6FA] cursor-pointer">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive((e.currentTarget as HTMLInputElement).checked)} />
              <span>Vitrinde Aktif</span>
            </label>
          </div>

          <div class="sm:col-span-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
              class="min-h-10 rounded-xl border border-white/15 px-4 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={busy}
              class="min-h-10 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-5 text-xs font-bold text-[#F4F6FA] cursor-pointer"
            >
              {busy ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </div>
        </form>
      )}

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        {packages.map((pkg) => (
          <div key={pkg.id} class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-4 flex flex-col justify-between gap-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-mono text-[10px] uppercase tracking-wider text-[#38BDF8]">{pkg.discipline}</span>
                  {pkg.is_featured && (
                    <span class="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">ÖNE ÇIKAN</span>
                  )}
                  {!pkg.is_active && (
                    <span class="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">PASİF</span>
                  )}
                </div>
                <h3 class="mt-1 font-display text-base font-bold text-[#F4F6FA]">{pickLocalized(pkg.title, 'tr')}</h3>
                <p class="text-xs text-slate-400">{pickLocalized(pkg.subtitle, 'tr')}</p>
              </div>
              <span class="font-mono text-sm font-bold tabular-nums text-[#F4F6FA]">
                {formatCurrencyTRY(Number(pkg.price_1d), 'tr')}
              </span>
            </div>

            <ul class="space-y-1 text-xs text-slate-400">
              {(pkg.included_items ?? []).slice(0, 3).map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>

            {isOwner && (
              <div class="flex items-center justify-end gap-2 border-t border-white/[0.08] pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(pkg)}
                  class="rounded-lg border border-white/15 bg-[#06080D] px-3 py-1.5 text-xs font-semibold text-[#F4F6FA] hover:border-[#38BDF8]/50 cursor-pointer"
                >
                  Düzenle
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(pkg.id)}
                  class="rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                >
                  Sil
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
