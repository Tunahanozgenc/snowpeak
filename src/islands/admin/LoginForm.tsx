import { useState } from 'preact/hooks';
import AdminIcon from './AdminIcon.tsx';
import { getAdminPathFromDocument } from '../../lib/admin-path-client';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: Event) {
    event.preventDefault();
    if (loading) return;

    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const body = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        if (res.status === 429) {
          setError('Çok fazla deneme yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.');
        } else if (res.status === 400) {
          setError('Lütfen geçerli bir e-posta ve en az 6 karakterli şifre girin.');
        } else {
          setError('E-posta veya şifre hatalı ya da bu mağaza için yetkiniz yok.');
        }
        setLoading(false);
        return;
      }

      if (body && typeof window !== 'undefined') {
        window.location.href = `${getAdminPathFromDocument()}/talepler`;
      }
    } catch {
      setError('Bağlantı hatası oluştu. Lütfen tekrar deneyin.');
      setLoading(false);
    }
  }

  return (
    <div class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
      <div class="rounded-2xl border border-white/[0.08] bg-[#0D111A] p-6 sm:p-7 shadow-2xl">
        <div class="mb-6 flex items-center gap-3 text-start">
          <span class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#06080D] text-[#F4F6FA]">
            <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <path d="M3 24L11.5 9L17.5 19.5L22.5 12L29 24H3Z" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" />
              <path d="M8.5 24L19.5 6" stroke="#38BDF8" stroke-width="2" stroke-linecap="round" />
              <circle cx="22.5" cy="7" r="1.75" fill="#38BDF8" />
            </svg>
          </span>
          <div>
            <h1 class="font-display text-xl font-extrabold text-[var(--color-text)]">
              Patron Paneli Girişi
            </h1>
            <p class="text-xs text-[var(--color-muted)]">
              Yalnızca yetkili mağaza yöneticileri ve personel içindir.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} class="flex flex-col gap-4" noValidate>
          <div class="flex flex-col gap-1.5 text-start">
            <label for="admin-email" class="text-xs font-semibold text-[var(--color-text)]">
              E-posta
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              required
              autocomplete="email"
              value={email}
              onInput={(e) => setEmail((e.currentTarget as HTMLInputElement).value)}
              placeholder="ornek@snowpeak.com"
              class="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-muted)]/70"
            />
          </div>

          <div class="flex flex-col gap-1.5 text-start">
            <label for="admin-password" class="text-xs font-semibold text-[var(--color-text)]">
              Şifre
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              required
              minLength={6}
              autocomplete="current-password"
              value={password}
              onInput={(e) => setPassword((e.currentTarget as HTMLInputElement).value)}
              placeholder="••••••••"
              class="min-h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 py-2.5 text-sm text-[var(--color-text)] placeholder:text-[var(--color-muted)]/70"
            />
          </div>

          {error && (
            <div
              role="alert"
              class="flex items-start gap-2 rounded-[var(--radius-md)] border border-[var(--color-danger)]/40 bg-[var(--color-error-container)]/50 px-3.5 py-2.5 text-start text-xs font-medium text-[var(--color-on-error-container)]"
            >
              <AdminIcon name="alert" size={16} className="mt-0.5 shrink-0 text-[var(--color-danger)]" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            class="transition-colors duration-150 mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-4 py-3 text-sm font-bold text-[#F4F6FA] hover:bg-[#38BDF8]/25 disabled:opacity-60 cursor-pointer"
          >
            <span>{loading ? 'Giriş yapılıyor...' : 'Giriş Yap'}</span>
            {!loading && <AdminIcon name="arrow-right" size={18} />}
          </button>
        </form>
      </div>
    </div>
  );
}
