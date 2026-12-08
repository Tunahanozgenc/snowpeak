import { useState } from 'preact/hooks';
import type { PriceMatrixConfig } from '../../lib/cms.ts';
import type { ShopRole } from '../../lib/types.ts';

export interface PriceMatrixPanelProps {
  initialMatrix: PriceMatrixConfig;
  role: ShopRole;
}

export default function PriceMatrixPanel({ initialMatrix, role }: PriceMatrixPanelProps) {
  const isOwner = role === 'owner';
  const [matrix, setMatrix] = useState<PriceMatrixConfig>(initialMatrix);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast((c) => (c === m ? null : c)), 2800);
  };

  const updateCell = (secIdx: number, rowIdx: number, colId: string, price: number) => {
    setMatrix((prev) => {
      const next = structuredClone(prev);
      next.sections[secIdx].rows[rowIdx].prices[colId] = Math.max(0, price || 0);
      return next;
    });
  };

  const updateRowField = (secIdx: number, rowIdx: number, field: 'title' | 'spec', val: string) => {
    setMatrix((prev) => {
      const next = structuredClone(prev);
      next.sections[secIdx].rows[rowIdx][field] = val;
      return next;
    });
  };

  const addRow = (secIdx: number) => {
    setMatrix((prev) => {
      const next = structuredClone(prev);
      const prices: Record<string, number> = {};
      for (const col of next.columns) prices[col.id] = 0;
      next.sections[secIdx].rows.push({
        id: `row_${Date.now().toString(36)}`,
        title: 'Yeni Kalem',
        spec: 'Teknik detay',
        prices,
      });
      return next;
    });
  };

  const removeRow = (secIdx: number, rowIdx: number) => {
    setMatrix((prev) => {
      const next = structuredClone(prev);
      next.sections[secIdx].rows.splice(rowIdx, 1);
      return next;
    });
  };

  const addColumn = () => {
    setMatrix((prev) => {
      const next = structuredClone(prev);
      const id = `d${Date.now().toString(36).slice(-3)}`;
      next.columns.push({ id, label: '4 Gün', days: 4 });
      for (const sec of next.sections) {
        for (const r of sec.rows) r.prices[id] = 0;
      }
      return next;
    });
  };

  const saveMatrix = async () => {
    if (!isOwner || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/price-matrix', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(matrix),
      });
      if (!res.ok) {
        showToast('Tablo kaydedilemedi.');
        return;
      }
      showToast('Fiyat tablosu güncellendi ve yayına alındı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div class="flex flex-col gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-lg font-extrabold text-[#F4F6FA]">Dinamik Fiyat Tablosu (Spreadsheet CMS)</h2>
          <p class="text-xs text-slate-400">
            /fiyatlar sayfasındaki sütunları, kategorileri, satırları ve hücre fiyatlarını anlık düzenleyin.
          </p>
        </div>
        {isOwner && (
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={addColumn}
              class="min-h-10 rounded-xl border border-white/15 bg-[#0D111A] px-3.5 text-xs font-semibold text-[#F4F6FA] cursor-pointer"
            >
              + Süre Sütunu
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={saveMatrix}
              class="min-h-10 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/20 px-5 text-xs font-bold text-[#F4F6FA] cursor-pointer"
            >
              {saving ? 'Kaydediliyor...' : 'Tabloyu Kaydet'}
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div role="status" class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-2.5 text-xs font-semibold text-[#38BDF8]">
          {toast}
        </div>
      )}

      {matrix.sections.map((section, secIdx) => (
        <div key={section.id} class="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D111A]">
          <div class="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
            <span class="font-display text-sm font-bold text-[#38BDF8]">{section.title}</span>
            {isOwner && (
              <button
                type="button"
                onClick={() => addRow(secIdx)}
                class="rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-1 text-[11px] font-semibold text-[#F4F6FA] cursor-pointer"
              >
                + Satır Ekle
              </button>
            )}
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-start border-collapse">
              <thead>
                <tr class="border-b border-white/[0.08] font-mono text-[11px] text-slate-400">
                  <th class="p-3 text-start min-w-52">Kalem / Teknik Özellik</th>
                  {matrix.columns.map((col, colIdx) => (
                    <th key={col.id} class="p-2 text-end min-w-24">
                      <input
                        type="text"
                        disabled={!isOwner}
                        value={col.label}
                        onInput={(e) => {
                          const val = (e.currentTarget as HTMLInputElement).value;
                          setMatrix((prev) => {
                            const next = structuredClone(prev);
                            next.columns[colIdx].label = val;
                            return next;
                          });
                        }}
                        class="w-20 rounded bg-[#06080D] border border-white/10 px-2 py-1 text-end text-xs text-[#F4F6FA]"
                      />
                    </th>
                  ))}
                  {isOwner && <th class="p-2 w-14"></th>}
                </tr>
              </thead>
              <tbody class="divide-y divide-white/[0.08]">
                {section.rows.map((row, rowIdx) => (
                  <tr key={row.id}>
                    <td class="p-3 space-y-1">
                      <input
                        type="text"
                        disabled={!isOwner}
                        value={row.title}
                        onInput={(e) => updateRowField(secIdx, rowIdx, 'title', (e.currentTarget as HTMLInputElement).value)}
                        class="w-full rounded border border-white/10 bg-[#06080D] px-2.5 py-1 text-xs font-semibold text-[#F4F6FA]"
                      />
                      <input
                        type="text"
                        disabled={!isOwner}
                        value={row.spec ?? ''}
                        onInput={(e) => updateRowField(secIdx, rowIdx, 'spec', (e.currentTarget as HTMLInputElement).value)}
                        placeholder="Özellik..."
                        class="w-full rounded border border-white/10 bg-[#06080D] px-2.5 py-1 text-[11px] text-slate-400"
                      />
                    </td>
                    {matrix.columns.map((col) => (
                      <td key={col.id} class="p-2 text-end">
                        <input
                          type="number"
                          min={0}
                          disabled={!isOwner}
                          value={row.prices[col.id] ?? 0}
                          onInput={(e) => updateCell(secIdx, rowIdx, col.id, Number((e.currentTarget as HTMLInputElement).value))}
                          class="w-20 rounded border border-white/15 bg-[#06080D] px-2 py-1.5 text-end font-mono text-xs tabular-nums text-[#F4F6FA]"
                        />
                      </td>
                    ))}
                    {isOwner && (
                      <td class="p-2 text-end">
                        <button
                          type="button"
                          onClick={() => removeRow(secIdx, rowIdx)}
                          class="rounded border border-rose-500/30 px-2 py-1 text-[11px] text-rose-300 cursor-pointer"
                        >
                          Sil
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
