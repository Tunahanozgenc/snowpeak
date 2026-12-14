import { useEffect, useState } from 'preact/hooks';
import type { ShopRole } from '../../lib/types.ts';
import { resolveInstructorPhoto, type InstructorDiscipline, type ShopInstructorRecord } from '../../lib/instructors.ts';

export interface InstructorsPanelProps {
  role: ShopRole;
}

interface FormState {
  id: string | null;
  fullName: string;
  discipline: InstructorDiscipline;
  certification: string;
  experienceYears: string;
  languagesText: string;
  hourlyRateTry: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  photoUrl: string;
  bioTr: string;
  bioEn: string;
  bioRu: string;
  bioAr: string;
  sortOrder: string;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  id: null,
  fullName: '',
  discipline: 'ski',
  certification: '',
  experienceYears: '0',
  languagesText: 'TR, EN',
  hourlyRateTry: '',
  phone: '',
  whatsapp: '',
  instagram: '',
  photoUrl: '',
  bioTr: '',
  bioEn: '',
  bioRu: '',
  bioAr: '',
  sortOrder: '10',
  isActive: true,
};

export default function InstructorsPanel({ role }: InstructorsPanelProps) {
  const isOwner = role === 'owner';
  const [items, setItems] = useState<ShopInstructorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 3500);
  };

  const loadInstructors = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/instructors', { credentials: 'same-origin' });
      const data = (await res.json().catch(() => ({}))) as { instructors?: ShopInstructorRecord[] };
      setItems(Array.isArray(data.instructors) ? data.instructors : []);
    } catch {
      showToast('Eğitmen listesi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInstructors();
  }, []);

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file || !isOwner) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        showToast(data.error === 'file_too_large' ? 'Dosya en fazla 3 MB olabilir.' : 'Fotoğraf yüklenemedi.');
        return;
      }
      setForm((prev) => ({ ...prev, photoUrl: data.url ?? '' }));
      showToast('Profil fotoğrafı yüklendi — kaydetmeyi unutmayın.');
    } catch {
      showToast('Fotoğraf yükleme hatası.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!isOwner || saving) return;
    if (form.fullName.trim().length < 2) {
      showToast('Ad Soyad en az 2 karakter olmalıdır.');
      return;
    }

    setSaving(true);
    try {
      const rateNum = form.hourlyRateTry.trim() ? Number(form.hourlyRateTry.trim()) : null;
      const payload = {
        ...(form.id ? { id: form.id } : {}),
        fullName: form.fullName.trim(),
        discipline: form.discipline,
        certification: form.certification.trim() || null,
        experienceYears: Math.max(0, Math.min(60, Number.parseInt(form.experienceYears, 10) || 0)),
        languages: form.languagesText
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        hourlyRateTry: rateNum !== null && Number.isFinite(rateNum) && rateNum >= 0 ? rateNum : null,
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        instagram: form.instagram.trim().replace(/^@+/, '') || null,
        photoUrl: form.photoUrl.trim() || null,
        bioTr: form.bioTr.trim() || null,
        bioEn: form.bioEn.trim() || null,
        bioRu: form.bioRu.trim() || null,
        bioAr: form.bioAr.trim() || null,
        sortOrder: Math.max(0, Math.min(999, Number.parseInt(form.sortOrder, 10) || 10)),
        isActive: form.isActive,
      };

      const res = await fetch('/api/admin/instructors', {
        method: form.id ? 'PATCH' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        showToast('Kayıt sırasında hata oluştu.');
        return;
      }

      setForm(EMPTY_FORM);
      await loadInstructors();
      showToast(form.id ? 'Eğitmen güncellendi.' : 'Yeni eğitmen eklendi.');
    } catch {
      showToast('Bağlantı hatası.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (rec: ShopInstructorRecord) => {
    setForm({
      id: rec.id,
      fullName: rec.full_name,
      discipline: rec.discipline,
      certification: rec.certification ?? '',
      experienceYears: String(rec.experience_years ?? 0),
      languagesText: (rec.languages ?? ['tr']).join(', '),
      hourlyRateTry: rec.hourly_rate_try !== null && rec.hourly_rate_try !== undefined ? String(rec.hourly_rate_try) : '',
      phone: rec.phone ?? '',
      whatsapp: rec.whatsapp ?? '',
      instagram: rec.instagram ?? '',
      photoUrl: rec.photo_url ?? '',
      bioTr: rec.bio_tr ?? '',
      bioEn: rec.bio_en ?? '',
      bioRu: rec.bio_ru ?? '',
      bioAr: rec.bio_ar ?? '',
      sortOrder: String(rec.sort_order ?? 10),
      isActive: rec.is_active,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (rec: ShopInstructorRecord) => {
    if (!isOwner) return;
    try {
      const res = await fetch('/api/admin/instructors', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rec.id, isActive: !rec.is_active }),
      });
      if (res.ok) {
        await loadInstructors();
        showToast('Durum güncellendi.');
      }
    } catch {
      showToast('Güncelleme başarısız.');
    }
  };

  const deleteInstructor = async (rec: ShopInstructorRecord) => {
    if (!isOwner) return;
    if (!window.confirm(`${rec.full_name} silinsin mi?`)) return;
    try {
      const res = await fetch(`/api/admin/instructors?id=${encodeURIComponent(rec.id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (res.ok) {
        if (form.id === rec.id) setForm(EMPTY_FORM);
        await loadInstructors();
        showToast('Eğitmen silindi.');
      }
    } catch {
      showToast('Silme başarısız.');
    }
  };

  return (
    <div class="flex flex-col gap-6">
      {toast && (
        <div
          role="status"
          class="rounded-xl border border-[#38BDF8]/40 bg-[#0D111A] px-4 py-3 text-xs font-semibold text-[#38BDF8]"
        >
          {toast}
        </div>
      )}

      {isOwner && (
        <form
          onSubmit={handleSubmit}
          data-sp-snow-roof="inset"
          class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4"
        >
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-display text-base font-bold text-[#F4F6FA]">
                {form.id ? 'Eğitmen Profilini Düzenle' : 'Yeni Kayak / Snowboard Eğitmeni Ekle'}
              </h2>
              <p class="text-xs text-slate-400">
                Yalnızca gerçek eğitmen profilleri ekleyin; kayıtlı olmayan profiller vitrinde gösterilmez.
              </p>
            </div>
            {form.id && (
              <button
                type="button"
                onClick={() => setForm(EMPTY_FORM)}
                class="min-h-9 rounded-lg border border-white/15 bg-[#06080D] px-3 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                Yeni Kayıt Moduna Dön
              </button>
            )}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Ad Soyad *</span>
              <input
                type="text"
                required
                value={form.fullName}
                onInput={(e) => setForm((p) => ({ ...p, fullName: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="Örn. Ahmet Yılmaz"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Disiplin</span>
              <select
                value={form.discipline}
                onChange={(e) => setForm((p) => ({ ...p, discipline: (e.currentTarget as HTMLSelectElement).value as InstructorDiscipline }))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              >
                <option value="ski">Kayak Eğitmeni</option>
                <option value="snowboard">Snowboard Eğitmeni</option>
                <option value="both">Kayak &amp; Snowboard</option>
                <option value="kids">Çocuk &amp; Başlangıç</option>
              </select>
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Sertifika (TDF / ISIA)</span>
              <input
                type="text"
                value={form.certification}
                onInput={(e) => setForm((p) => ({ ...p, certification: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="Örn. TDF 2. Kademe / ISIA"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Deneyim (Yıl)</span>
              <input
                type="number"
                min={0}
                max={60}
                value={form.experienceYears}
                onInput={(e) => setForm((p) => ({ ...p, experienceYears: (e.currentTarget as HTMLInputElement).value }))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Konuşulan Diller (virgülle)</span>
              <input
                type="text"
                value={form.languagesText}
                onInput={(e) => setForm((p) => ({ ...p, languagesText: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="TR, EN, RU"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Saatlik Ders Ücreti (TRY, opsiyonel)</span>
              <input
                type="number"
                min={0}
                step="50"
                value={form.hourlyRateTry}
                onInput={(e) => setForm((p) => ({ ...p, hourlyRateTry: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="Boş bırakılabilir"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Telefon</span>
              <input
                type="tel"
                value={form.phone}
                onInput={(e) => setForm((p) => ({ ...p, phone: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="+90 5xx xxx xx xx"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
              <span class="text-[11px] text-slate-500">Boş bırakılırsa mağaza ana hattı otomatik kullanılır</span>
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>WhatsApp Numarası</span>
              <input
                type="tel"
                value={form.whatsapp}
                onInput={(e) => setForm((p) => ({ ...p, whatsapp: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="+90 5xx xxx xx xx"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
              <span class="text-[11px] text-slate-500">Boş bırakılırsa mağaza ana hattı otomatik kullanılır</span>
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Instagram (opsiyonel)</span>
              <input
                type="text"
                value={form.instagram}
                onInput={(e) => setForm((p) => ({ ...p, instagram: (e.currentTarget as HTMLInputElement).value }))}
                placeholder="snowpeakpalandoken"
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>

            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Sıra (Küçük önce)</span>
              <input
                type="number"
                min={0}
                max={999}
                value={form.sortOrder}
                onInput={(e) => setForm((p) => ({ ...p, sortOrder: (e.currentTarget as HTMLInputElement).value }))}
                class="min-h-11 rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Profil Fotoğrafı URL</span>
              <div class="flex items-center gap-2.5">
                <img
                  src={resolveInstructorPhoto(form.photoUrl)}
                  alt="Önizleme"
                  class="h-11 w-11 rounded-xl object-cover border border-white/15 shrink-0 bg-[#06080D]"
                />
                <input
                  type="text"
                  value={form.photoUrl}
                  onInput={(e) => setForm((p) => ({ ...p, photoUrl: (e.currentTarget as HTMLInputElement).value }))}
                  placeholder="https://... veya yükleyin"
                  class="min-h-11 w-full rounded-xl border border-white/15 bg-[#06080D] px-3.5 text-base sm:text-sm text-[#F4F6FA]"
                />
              </div>
              <span class="text-[11px] text-slate-500">Görsel eklenmezse anonim alpin avatar otomatik atanır</span>
            </label>
            <label class="inline-flex items-center justify-center min-h-11 sm:mt-6 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 text-xs font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/20 cursor-pointer">
              <span>{uploading ? 'Fotoğraf Yükleniyor...' : 'Profil Fotoğrafı Yükle (≤ 3MB)'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                class="hidden"
                onChange={(e) => void handlePhotoUpload((e.currentTarget as HTMLInputElement).files?.[0])}
              />
            </label>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Kısa Biyografi (TR)</span>
              <textarea
                rows={2}
                value={form.bioTr}
                onInput={(e) => setForm((p) => ({ ...p, bioTr: (e.currentTarget as HTMLTextAreaElement).value }))}
                class="rounded-xl border border-white/15 bg-[#06080D] p-3 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Bio (EN)</span>
              <textarea
                rows={2}
                value={form.bioEn}
                onInput={(e) => setForm((p) => ({ ...p, bioEn: (e.currentTarget as HTMLTextAreaElement).value }))}
                class="rounded-xl border border-white/15 bg-[#06080D] p-3 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Bio (RU)</span>
              <textarea
                rows={2}
                value={form.bioRu}
                onInput={(e) => setForm((p) => ({ ...p, bioRu: (e.currentTarget as HTMLTextAreaElement).value }))}
                class="rounded-xl border border-white/15 bg-[#06080D] p-3 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>
            <label class="flex flex-col gap-1.5 text-xs text-slate-400">
              <span>Bio (AR)</span>
              <textarea
                rows={2}
                value={form.bioAr}
                onInput={(e) => setForm((p) => ({ ...p, bioAr: (e.currentTarget as HTMLTextAreaElement).value }))}
                class="rounded-xl border border-white/15 bg-[#06080D] p-3 text-base sm:text-sm text-[#F4F6FA]"
              />
            </label>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label class="inline-flex items-center gap-2 text-xs font-semibold text-[#F4F6FA] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: (e.currentTarget as HTMLInputElement).checked }))}
              />
              <span>Vitrinde Aktif Göster</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              data-sp-snow-roof="1"
              class="sp-snow-btn min-h-11 rounded-xl border border-[#38BDF8]/55 bg-[#38BDF8]/20 px-6 font-display text-sm font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/30 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Kaydediliyor...' : form.id ? 'Değişiklikleri Kaydet' : 'Eğitmeni Kaydet'}
            </button>
          </div>
        </form>
      )}

      {/* Existing DB Instructors List */}
      <section class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-5 sm:p-6 flex flex-col gap-4">
        <div class="flex items-center justify-between gap-3">
          <h2 class="font-display text-base font-bold text-[#F4F6FA]">
            Kayıtlı Eğitmenler ({items.length})
          </h2>
          <a
            href="/tr/egitmenler"
            target="_blank"
            class="text-xs font-semibold text-[#38BDF8] hover:underline"
          >
            Vitrin Sayfasını Aç →
          </a>
        </div>

        {loading ? (
          <p class="text-xs text-slate-400">Yükleniyor...</p>
        ) : items.length === 0 ? (
          <div class="rounded-xl border border-white/[0.08] bg-[#06080D]/80 p-5 text-xs text-slate-400">
            Henüz kayıtlı eğitmen bulunmuyor. Yukarıdaki formdan gerçek eğitmen profilleri ekleyebilirsiniz.
          </div>
        ) : (
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {items.map((rec) => (
              <div
                key={rec.id}
                data-sp-snow-roof="inset"
                class="rounded-2xl border border-white/[0.08] bg-[#06080D]/90 p-4 flex flex-col gap-3"
              >
                <div class="flex items-center gap-3">
                  <img
                    src={resolveInstructorPhoto(rec.photo_url)}
                    alt={rec.full_name}
                    class="h-14 w-14 rounded-xl object-cover border border-white/15 shrink-0 bg-[#0D111A]"
                  />
                  <div class="min-w-0 flex-1">
                    <div class="flex min-w-0 flex-wrap items-center gap-2">
                      <h3 class="min-w-0 whitespace-normal break-words leading-snug font-display text-sm font-bold text-[#F4F6FA]">{rec.full_name}</h3>
                      <span
                        class={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          rec.is_active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-700/40 text-slate-400'
                        }`}
                      >
                        {rec.is_active ? 'Aktif' : 'Pasif'}
                      </span>
                    </div>
                    <p class="whitespace-normal break-words leading-snug text-xs text-slate-400">
                      {rec.discipline.toUpperCase()}
                      {rec.certification ? ` · ${rec.certification}` : ''}
                      {rec.experience_years > 0 ? ` · ${rec.experience_years} yıl` : ''}
                    </p>
                  </div>
                </div>

                {isOwner && (
                  <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => startEdit(rec)}
                      class="min-h-9 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-xs font-semibold text-[#F4F6FA] hover:border-[#38BDF8] cursor-pointer"
                    >
                      Düzenle
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleActive(rec)}
                      class="min-h-9 rounded-lg border border-white/15 bg-[#0D111A] px-3 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                    >
                      {rec.is_active ? 'Pasife Al' : 'Aktif Et'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteInstructor(rec)}
                      class="min-h-9 rounded-lg border border-rose-500/35 bg-rose-950/30 px-3 text-xs font-semibold text-rose-300 hover:bg-rose-900/40 cursor-pointer ms-auto"
                    >
                      Sil
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
