import { useMemo, useState } from 'preact/hooks';
import { formatCurrencyTRY, pickLocalized } from '../../lib/i18n.ts';
import { redirectToAdminLogin } from '../../lib/admin-path-client.ts';
import { resolveProductImages } from '../../lib/media.ts';
import type {
  ProductCategory,
  ProductRecord,
  ProductVariantRecord,
  ShopRole,
} from '../../lib/types.ts';
import AdminIcon from './AdminIcon.tsx';

export interface ProductsPanelProps {
  initialProducts: ProductRecord[];
  initialVariants: ProductVariantRecord[];
  initialShowPrices: boolean;
  role: ShopRole;
}

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  rental: 'Kiralık',
  sale: 'Satış',
  addon: 'Ekstra',
};

export default function ProductsPanel({
  initialProducts,
  initialVariants,
  initialShowPrices,
  role,
}: ProductsPanelProps) {
  const [products, setProducts] = useState<ProductRecord[]>(initialProducts);
  const [variants, setVariants] = useState<ProductVariantRecord[]>(initialVariants);
  const [showPrices, setShowPrices] = useState<boolean>(initialShowPrices);
  const [togglingPrices, setTogglingPrices] = useState(false);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const p of initialProducts) {
      init[p.id] = String(p.price_daily);
    }
    return init;
  });
  const [imageDrafts, setImageDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const p of initialProducts) {
      init[p.id] = p.images?.[0] ?? '';
    }
    return init;
  });
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const v of initialVariants) {
      init[v.id] = v.stock_count;
    }
    return init;
  });

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCategory, setNewCategory] = useState<ProductCategory>('rental');
  const [newTitleTr, setNewTitleTr] = useState('');
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newPrice, setNewPrice] = useState('500');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }

  const variantsByProduct = useMemo(() => {
    const map = new Map<string, ProductVariantRecord[]>();
    for (const v of variants) {
      const list = map.get(v.product_id) ?? [];
      list.push(v);
      map.set(v.product_id, list);
    }
    return map;
  }, [variants]);

  async function toggleGlobalShowPrices() {
    if (role !== 'owner' || togglingPrices) return;
    setTogglingPrices(true);
    try {
      const res = await fetch('/api/admin/shop-features', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ show_prices: !showPrices }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Fiyat görünürlüğü güncellenemedi.');
        return;
      }
      const data = (await res.json()) as { features?: { show_prices?: boolean } };
      if (typeof data.features?.show_prices === 'boolean') {
        setShowPrices(data.features.show_prices);
        showToast(
          data.features.show_prices
            ? 'Vitrinde fiyatlar artık gösteriliyor.'
            : 'Vitrinde fiyatlar gizlendi.'
        );
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setTogglingPrices(false);
    }
  }

  async function toggleAvailability(product: ProductRecord) {
    setSavingProductId(product.id);
    try {
      const res = await fetch('/api/admin/products', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: product.id,
          isAvailable: !product.is_available,
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Ürün durumu güncellenemedi.');
        return;
      }
      const data = (await res.json()) as { product?: ProductRecord };
      if (data.product) {
        setProducts((prev) => prev.map((p) => (p.id === product.id ? data.product! : p)));
        showToast(data.product.is_available ? 'Ürün müsait yapıldı.' : 'Ürün tükendi işaretlendi.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSavingProductId(null);
    }
  }

  async function saveProductChanges(product: ProductRecord) {
    const parsedPrice = Number(priceDrafts[product.id]);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      showToast('Geçerli bir günlük fiyat girin.');
      return;
    }

    const productVariants = variantsByProduct.get(product.id) ?? [];
    const variantUpdates = productVariants
      .filter((v) => stockDrafts[v.id] !== undefined && stockDrafts[v.id] !== v.stock_count)
      .map((v) => ({
        id: v.id,
        stockCount: Math.max(0, Math.trunc(stockDrafts[v.id]!)),
      }));

    const nextImage = (imageDrafts[product.id] ?? '').trim();
    const prevImage = (product.images?.[0] ?? '').trim();
    const imageChanged = nextImage !== prevImage;

    setSavingProductId(product.id);
    try {
      const res = await fetch('/api/admin/products', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: product.id,
          priceDaily: parsedPrice,
          ...(imageChanged ? { images: nextImage ? [nextImage] : [] } : {}),
          variantUpdates: variantUpdates.length > 0 ? variantUpdates : undefined,
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Değişiklikler kaydedilemedi.');
        return;
      }
      const data = (await res.json()) as {
        product?: ProductRecord;
        variants?: ProductVariantRecord[];
      };
      if (data.product) {
        setProducts((prev) => prev.map((p) => (p.id === product.id ? data.product! : p)));
        setPriceDrafts((prev) => ({ ...prev, [product.id]: String(data.product!.price_daily) }));
        setImageDrafts((prev) => ({ ...prev, [product.id]: data.product!.images?.[0] ?? '' }));
      }
      if (Array.isArray(data.variants) && data.variants.length > 0) {
        const updatedMap = new Map(data.variants.map((v) => [v.id, v]));
        setVariants((prev) => prev.map((v) => updatedMap.get(v.id) ?? v));
      }
      showToast('Fiyat ve stok güncellendi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSavingProductId(null);
    }
  }

  async function handleCreateProduct(event: Event) {
    event.preventDefault();
    if (creating) return;
    const priceNum = Number(newPrice);
    if (!newTitleTr.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      showToast('Türkçe ürün adı ve geçerli bir fiyat girin.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: newCategory,
          title: {
            tr: newTitleTr.trim(),
            ...(newTitleEn.trim() ? { en: newTitleEn.trim() } : {}),
          },
          priceDaily: priceNum,
          isAvailable: true,
          isFeatured: false,
          ...(newImageUrl.trim() ? { images: [newImageUrl.trim()] } : {}),
        }),
      });
      if (res.status === 401) {
        redirectToAdminLogin();
        return;
      }
      if (!res.ok) {
        showToast('Ürün eklenemedi.');
        return;
      }
      const data = (await res.json()) as { product?: ProductRecord };
      if (data.product) {
        setProducts((prev) => [...prev, data.product!]);
        setPriceDrafts((prev) => ({ ...prev, [data.product!.id]: String(data.product!.price_daily) }));
        setNewTitleTr('');
        setNewTitleEn('');
        setNewPrice('500');
        setNewImageUrl('');
        setShowCreateForm(false);
        showToast('Yeni ürün eklendi.');
      }
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="text-start">
          <h2 class="font-display text-sm font-bold text-[var(--color-text)]">
            Fiyatları Göster (Vitrin &amp; Sihirbaz)
          </h2>
          <p class="text-xs text-[var(--color-muted)]">
            {role === 'owner'
              ? 'Kapalıyken müşterilere fiyat yerine WhatsApp yönlendirmesi gösterilir.'
              : 'Bu ayarı yalnızca mağaza sahibi (Patron) değiştirebilir.'}
          </p>
        </div>

        <button
          type="button"
          disabled={role !== 'owner' || togglingPrices}
          onClick={toggleGlobalShowPrices}
          class={[
            'sp-transition inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-4 py-2 text-xs font-bold',
            showPrices
              ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/15 text-[var(--color-success)]'
              : 'border-[var(--color-warning)]/40 bg-[var(--color-warning)]/15 text-[var(--color-warning)]',
            role !== 'owner' ? 'cursor-not-allowed opacity-60' : 'hover:brightness-110',
          ].join(' ')}
        >
          <span>{showPrices ? 'Fiyatlar Açık' : 'Fiyatlar Gizli'}</span>
        </button>
      </div>

      <div class="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p class="min-w-0 text-xs font-medium text-[var(--color-muted)]">
          Toplam {products.length} ürün
        </p>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          class="sp-transition inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-accent-container)]/40 px-3.5 py-2 text-center text-xs font-semibold text-[var(--color-accent-on-container)] hover:bg-[var(--color-accent-container)]/60 sm:w-auto"
        >
          <AdminIcon name={showCreateForm ? 'close' : 'plus'} size={16} />
          <span>{showCreateForm ? 'Vazgeç' : 'Yeni Ürün'}</span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateProduct}
          class="grid grid-cols-1 gap-3 rounded-[var(--radius-lg)] border border-[var(--color-accent)]/40 bg-[var(--color-surface)] p-4 sm:grid-cols-2"
        >
          <div class="flex flex-col gap-1 text-start">
            <label for="new-prod-cat" class="text-xs font-semibold text-[var(--color-text)]">
              Kategori
            </label>
            <select
              id="new-prod-cat"
              value={newCategory}
              onChange={(e) =>
                setNewCategory((e.currentTarget as HTMLSelectElement).value as ProductCategory)
              }
              class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
            >
              <option value="rental">Kiralık</option>
              <option value="sale">Satış</option>
              <option value="addon">Ekstra</option>
            </select>
          </div>

          <div class="flex flex-col gap-1 text-start">
            <label for="new-prod-price" class="text-xs font-semibold text-[var(--color-text)]">
              Günlük Fiyat (TRY)
            </label>
            <input
              id="new-prod-price"
              type="number"
              min="0"
              step="10"
              required
              value={newPrice}
              onInput={(e) => setNewPrice((e.currentTarget as HTMLInputElement).value)}
              class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>

          <div class="flex flex-col gap-1 text-start">
            <label for="new-prod-tr" class="text-xs font-semibold text-[var(--color-text)]">
              Ürün Adı (TR)
            </label>
            <input
              id="new-prod-tr"
              type="text"
              required
              value={newTitleTr}
              onInput={(e) => setNewTitleTr((e.currentTarget as HTMLInputElement).value)}
              placeholder="Örn. Pro Carving Kayak Seti"
              class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>

          <div class="flex flex-col gap-1 text-start">
            <label for="new-prod-en" class="text-xs font-semibold text-[var(--color-text)]">
              Ürün Adı (EN - İsteğe bağlı)
            </label>
            <input
              id="new-prod-en"
              name="titleEn"
              type="text"
              value={newTitleEn}
              onInput={(e) => setNewTitleEn((e.currentTarget as HTMLInputElement).value)}
              placeholder="e.g. Pro Carving Ski Set"
              class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>

          <div class="flex flex-col gap-1 text-start sm:col-span-2">
            <label for="new-prod-img" class="text-xs font-semibold text-[var(--color-text)]">
              Ürün Görsel URL (İsteğe bağlı — https://... veya /images/...)
            </label>
            <input
              id="new-prod-img"
              name="imageUrl"
              type="text"
              value={newImageUrl}
              onInput={(e) => setNewImageUrl((e.currentTarget as HTMLInputElement).value)}
              placeholder="https://... veya boş bırakın"
              class="min-h-11 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
            />
          </div>

          <div class="sm:col-span-2">
            <button
              type="submit"
              disabled={creating}
              class="cta-target sp-transition inline-flex w-full items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-cta)] px-4 py-2.5 text-sm font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60"
            >
              <AdminIcon name="check" size={16} />
              <span>{creating ? 'Kaydediliyor...' : 'Ürünü Ekle'}</span>
            </button>
          </div>
        </form>
      )}

      {toast && (
        <div
          role="status"
          class="rounded-[var(--radius-md)] border border-[var(--color-accent)]/40 bg-[var(--color-surface-elevated)] px-4 py-2.5 text-start text-xs font-semibold text-[var(--color-accent)]"
        >
          {toast}
        </div>
      )}

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        {products.map((product) => {
          const prodVariants = variantsByProduct.get(product.id) ?? [];
          const isBusy = savingProductId === product.id;

          return (
            <article
              key={product.id}
              class="flex flex-col justify-between gap-3.5 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-start gap-3 min-w-0">
                  <img
                    src={resolveProductImages(product).images[0]}
                    alt={pickLocalized(product.title, 'tr', 'Ürün')}
                    class="h-14 w-16 rounded-[var(--radius-md)] object-cover border border-[var(--color-border)]/70 bg-[var(--color-bg)] shrink-0"
                  />
                  <div class="min-w-0 text-start">
                    <span class="inline-block rounded-[var(--radius-sm)] bg-[var(--color-surface-elevated)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
                      {CATEGORY_LABELS[product.category]}
                    </span>
                    <h3 class="mt-1.5 min-w-0 whitespace-normal break-words leading-snug font-display text-base font-bold text-[var(--color-text)]">
                      {pickLocalized(product.title, 'tr', 'Ürün')}
                    </h3>
                    <p class="text-xs text-[var(--color-muted)]">
                      Güncel: {formatCurrencyTRY(Number(product.price_daily) || 0, 'tr')} / gün
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => toggleAvailability(product)}
                  class={[
                    'sp-transition inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[var(--radius-md)] border px-3 py-2 text-xs font-bold',
                    product.is_available
                      ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/15 text-[var(--color-success)]'
                      : 'border-[var(--color-danger)]/40 bg-[var(--color-danger)]/15 text-[var(--color-danger)]',
                  ].join(' ')}
                >
                  <span>{product.is_available ? 'Müsait' : 'Tükendi'}</span>
                </button>
              </div>

              <div class="flex items-end gap-2">
                <div class="flex-1 text-start">
                  <label
                    for={`price-${product.id}`}
                    class="mb-1 block text-[11px] font-medium text-[var(--color-muted)]"
                  >
                    Günlük Fiyat (TRY)
                  </label>
                  <input
                    id={`price-${product.id}`}
                    type="number"
                    min="0"
                    step="10"
                    value={priceDrafts[product.id] ?? String(product.price_daily)}
                    onInput={(e) =>
                      setPriceDrafts((prev) => ({
                        ...prev,
                        [product.id]: (e.currentTarget as HTMLInputElement).value,
                      }))
                    }
                    class="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-sm text-[var(--color-text)]"
                  />
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => saveProductChanges(product)}
                  class="sp-transition inline-flex min-h-11 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-cta)] px-4 py-2 text-xs font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60"
                >
                  {isBusy ? '...' : 'Kaydet'}
                </button>
              </div>

              <div class="text-start">
                <label
                  for={`img-${product.id}`}
                  class="mb-1 block text-[11px] font-medium text-[var(--color-muted)]"
                >
                  Ürün Fotoğraf URL (boşsa varsayılan stüdyo görseli)
                </label>
                <input
                  id={`img-${product.id}`}
                  name={`image-${product.id}`}
                  type="text"
                  value={imageDrafts[product.id] ?? ''}
                  onInput={(e) =>
                    setImageDrafts((prev) => ({
                      ...prev,
                      [product.id]: (e.currentTarget as HTMLInputElement).value,
                    }))
                  }
                  placeholder="https://... veya /images/..."
                  class="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3 py-2 text-xs text-[var(--color-text)]"
                />
              </div>

              {prodVariants.length > 0 && (
                <div class="flex flex-col gap-2 border-t border-[var(--color-border)]/50 pt-3">
                  <p class="text-start text-xs font-semibold text-[var(--color-muted)]">
                    Beden / Varyant Stokları
                  </p>
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {prodVariants.map((variant) => {
                      const val = stockDrafts[variant.id] ?? variant.stock_count;
                      return (
                        <div
                          key={variant.id}
                          class="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--color-surface-low)] px-3 py-1.5"
                        >
                          <span class="text-xs font-semibold text-[var(--color-text)]">
                            {variant.size_label}
                          </span>
                          <div class="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`${variant.size_label} stok azalt`}
                              onClick={() =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [variant.id]: Math.max(0, (prev[variant.id] ?? variant.stock_count) - 1),
                                }))
                              }
                              class="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-elevated)] text-[var(--color-text)] hover:bg-[var(--color-surface-highest)]"
                            >
                              <AdminIcon name="minus" size={14} />
                            </button>
                            <span class="min-w-8 text-center text-xs font-bold text-[var(--color-text)]">
                              {val}
                            </span>
                            <button
                              type="button"
                              aria-label={`${variant.size_label} stok artır`}
                              onClick={() =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [variant.id]: (prev[variant.id] ?? variant.stock_count) + 1,
                                }))
                              }
                              class="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-elevated)] text-[var(--color-text)] hover:bg-[var(--color-surface-highest)]"
                            >
                              <AdminIcon name="plus" size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
