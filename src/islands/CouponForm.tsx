import { useEffect, useRef, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import { formatDateTime, formatNumber, t } from '../lib/i18n';
import Icon from './Icon';

interface CouponFormProps {
  lang: Lang;
  shopName: string;
  turnstileSiteKey: string;
  wizardEnabled: boolean;
}

interface IssuedCoupon {
  code: string;
  discountPercent: number;
  validUntil: string | null;
}

export default function CouponForm({
  lang,
  turnstileSiteKey,
  wizardEnabled,
}: CouponFormProps) {
  const dict = t(lang);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [isStudent, setIsStudent] = useState(false);
  const [kvkkConsent, setKvkkConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [issued, setIssued] = useState<IssuedCoupon | null>(null);
  const [copied, setCopied] = useState(false);

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current || issued) return;

    const renderWidget = () => {
      if (!turnstileRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore
        }
      }
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: turnstileSiteKey,
        theme: 'dark',
        callback: (token) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="challenges.cloudflare.com/turnstile"]'
      );
      if (existingScript) {
        existingScript.addEventListener('load', renderWidget, { once: true });
      } else {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.addEventListener('load', renderWidget, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [turnstileSiteKey, issued]);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setErrorMsg('');

    if (!kvkkConsent) {
      setErrorMsg(dict.errKvkkRequired);
      return;
    }

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    if (cleanName.length < 2 || cleanPhone.replace(/\D/g, '').length < 10) {
      setErrorMsg(dict.errValidation);
      return;
    }

    if (turnstileSiteKey && !turnstileToken) {
      setErrorMsg(dict.errTurnstile);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cleanName,
          phone: cleanPhone,
          isStudent,
          kvkkConsent: true,
          marketingConsent,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        discountPercent?: number;
        validUntil?: string | null;
        error?: string;
      };

      if (!res.ok || !data.code) {
        if (res.status === 429) {
          setErrorMsg(dict.errRateLimited);
        } else if (res.status === 403 && data.error === 'turnstile_failed') {
          setErrorMsg(dict.errTurnstile);
          if (widgetIdRef.current && window.turnstile) {
            window.turnstile.reset(widgetIdRef.current);
            setTurnstileToken('');
          }
        } else if (res.status === 403) {
          setErrorMsg(dict.errFeatureDisabled);
        } else {
          setErrorMsg(dict.errValidation);
        }
        return;
      }

      setIssued({
        code: data.code,
        discountPercent: data.discountPercent ?? 10,
        validUntil: data.validUntil ?? null,
      });
    } catch {
      setErrorMsg(dict.errGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (issued) {
    return (
      <div class="mx-auto max-w-xl rounded-2xl border border-[var(--color-accent)]/60 bg-[var(--color-surface)] p-6 sm:p-8 flex flex-col gap-5 sp-reveal">
        <div class="flex items-center gap-3">
          <div class="h-12 w-12 rounded-xl bg-[var(--color-accent)]/15 text-[var(--color-accent)] flex items-center justify-center">
            <Icon name="ticket" size={24} />
          </div>
          <div>
            <p class="text-xs font-semibold text-[var(--color-accent)]">{dict.couponCodeLabel}</p>
            <h2 class="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-[var(--color-text)]">
              {issued.code}
            </h2>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[var(--color-surface-low)] border border-[var(--color-border)]/50 p-4">
          <div>
            <span class="text-xs text-[var(--color-muted)]">{dict.couponDiscountLabel}</span>
            <p class="font-display text-xl font-bold text-[var(--color-success)]">
              %{formatNumber(issued.discountPercent, lang)}
            </p>
          </div>
          {issued.validUntil && (
            <div>
              <span class="text-xs text-[var(--color-muted)]">{dict.couponValidUntilLabel}</span>
              <p class="text-sm font-semibold text-[var(--color-text)]">
                {formatDateTime(issued.validUntil, lang)}
              </p>
            </div>
          )}
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            class="inline-flex items-center justify-center gap-2 min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] px-5 text-sm font-semibold text-[var(--color-text)] hover:border-[var(--color-accent)] sp-transition"
          >
            <Icon name={copied ? 'check' : 'copy'} size={17} class="text-[var(--color-accent)]" />
            <span>{issued.code}</span>
          </button>

          {wizardEnabled && (
            <a
              href={`/${lang}/paket`}
              class="inline-flex items-center justify-center gap-2 min-h-11 rounded-xl bg-[var(--color-cta)] px-5 font-display text-sm font-bold text-[var(--color-cta-text)] hover:brightness-110 sp-transition"
            >
              <span>{dict.heroCta}</span>
              <Icon name="arrow-right" size={16} />
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      class="mx-auto max-w-xl rounded-2xl border border-[var(--color-border)]/60 bg-[var(--color-surface)] p-6 flex flex-col gap-4"
      noValidate
    >
      {errorMsg && (
        <div
          role="alert"
          class="rounded-xl border border-[var(--color-danger)]/50 bg-[var(--color-error-container)]/40 px-4 py-3 text-sm text-[var(--color-on-error-container)] flex items-center gap-2.5"
        >
          <Icon name="alert" size={18} class="text-[var(--color-danger)]" />
          <span>{errorMsg}</span>
        </div>
      )}

      <label class="flex flex-col gap-1.5 text-sm font-medium text-[var(--color-text)]">
        <span>{dict.wizardNameLabel} *</span>
        <input
          id="coupon-full-name"
          name="fullName"
          type="text"
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
          value={fullName}
          onInput={(e) => setFullName((e.currentTarget as HTMLInputElement).value)}
          class="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 text-sm text-[var(--color-text)]"
        />
      </label>

      <label class="flex flex-col gap-1.5 text-sm font-medium text-[var(--color-text)]">
        <span>{dict.wizardPhoneLabel} *</span>
        <input
          id="coupon-phone"
          name="phone"
          type="tel"
          required
          minLength={10}
          maxLength={20}
          autoComplete="tel"
          placeholder="05XX XXX XX XX"
          value={phone}
          onInput={(e) => setPhone((e.currentTarget as HTMLInputElement).value)}
          class="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-low)] px-3.5 text-sm text-[var(--color-text)]"
        />
      </label>

      <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)]/50 bg-[var(--color-surface-low)] p-3">
        <input
          id="coupon-student"
          name="isStudent"
          type="checkbox"
          checked={isStudent}
          onChange={(e) => setIsStudent((e.currentTarget as HTMLInputElement).checked)}
          class="mt-1 h-5 w-5 rounded accent-[var(--color-accent)] shrink-0"
        />
        <span class="text-sm text-[var(--color-text)]">{dict.wizardStudentLabel}</span>
      </label>

      <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)]/60 bg-[var(--color-surface-low)] p-3">
        <input
          id="coupon-kvkk"
          name="kvkkConsent"
          type="checkbox"
          required
          checked={kvkkConsent}
          onChange={(e) => setKvkkConsent((e.currentTarget as HTMLInputElement).checked)}
          class="mt-1 h-5 w-5 rounded accent-[var(--color-accent)] shrink-0"
        />
        <span class="text-xs sm:text-sm text-[var(--color-text)] leading-relaxed">
          {dict.kvkkConsentLabel} *
        </span>
      </label>

      <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)]/40 bg-[var(--color-surface-low)]/60 p-3">
        <input
          id="coupon-marketing"
          name="marketingConsent"
          type="checkbox"
          checked={marketingConsent}
          onChange={(e) =>
            setMarketingConsent((e.currentTarget as HTMLInputElement).checked)
          }
          class="mt-1 h-5 w-5 rounded accent-[var(--color-accent)] shrink-0"
        />
        <span class="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
          {dict.marketingConsentLabel}
        </span>
      </label>

      <p class="text-xs text-[var(--color-muted)] flex items-center gap-1.5">
        <Icon name="shield" size={14} class="text-[var(--color-accent)]" />
        <span>{dict.noTcNote}</span>
      </p>

      {turnstileSiteKey && (
        <div class="pt-1">
          <div ref={turnstileRef} />
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        class="inline-flex items-center justify-center gap-2 min-h-12 rounded-xl bg-[var(--color-cta)] px-6 font-display text-base font-bold text-[var(--color-cta-text)] hover:brightness-110 disabled:opacity-60 sp-transition"
      >
        <Icon name="ticket" size={18} />
        <span>{submitting ? dict.wizardSubmitting : dict.couponSubmit}</span>
      </button>
    </form>
  );
}
