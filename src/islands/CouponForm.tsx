import { useEffect, useRef, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';
import { formatAltitudeMeters, formatDateTime, formatNumber, t } from '../lib/i18n';
import { triggerPowderBurst, triggerSnowPuff } from '../lib/snowPhysics';
import Icon from './Icon';
import FrostMeltCard from './ui/FrostMeltCard';
import SnowCapButton from './ui/SnowCapButton';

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
  shopName,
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

      triggerPowderBurst({
        x: window.innerWidth / 2,
        y: Math.min(window.innerHeight * 0.45, 360),
        count: 32,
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

  const passHolder = fullName.trim() || 'ALPINE GUEST';
  const passCodePreview = issued?.code ?? 'SP-3176-PASS';
  const discountPreview = issued?.discountPercent ?? (isStudent ? 20 : 10);

  const digitalSkiPassCard = (
    <FrostMeltCard topoLines crystallineRim snowDusted className="sp-pass-foil flex flex-col justify-between">
      <div class="flex h-full flex-col justify-between gap-6">
        {/* Pass Header */}
        <div class="flex items-start justify-between gap-4">
          <div class="space-y-1">
            <span class="font-mono text-[10px] font-bold tracking-[0.22em] text-[#38BDF8] uppercase">
              {shopName} · {formatAltitudeMeters(3176, lang)} EJDER
            </span>
            <h2 class="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
              ALPINE DIGITAL PASS
            </h2>
            <p class="font-mono text-[11px] text-slate-400">
              39°51&apos;N 41°16&apos;E · ERZURUM
            </p>
          </div>

          <div
            class={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[10px] font-bold tracking-[0.16em] uppercase ${
              issued
                ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : 'border border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
            }`}
          >
            <span
              class={`h-1.5 w-1.5 rounded-full animate-pulse ${
                issued ? 'bg-emerald-400' : 'bg-[#38BDF8]'
              }`}
            />
            <span>{issued ? 'ACTIVE' : 'READY'}</span>
          </div>
        </div>

        {/* Pass Specs Grid */}
        <div class="grid grid-cols-2 gap-3">
          <div class="rounded-2xl border border-white/10 bg-[#050811]/80 p-3">
            <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              PASS HOLDER
            </div>
            <div class="mt-1 min-w-0 font-display text-sm font-bold text-[#F8FAFC] whitespace-normal break-words leading-snug uppercase">
              {passHolder}
            </div>
          </div>
          <div class="rounded-2xl border border-white/10 bg-[#050811]/80 p-3">
            <div class="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              {dict.couponDiscountLabel}
            </div>
            <div class="mt-1 font-display text-lg font-extrabold tabular-nums text-[#38BDF8]">
              %{formatNumber(discountPreview, lang)} OFF
            </div>
          </div>
        </div>

        {/* Perforated thermal divider */}
        <div class="relative py-2">
          <div class="sp-pass-perforation w-full" />
        </div>

        {/* Bottom stub with micro-barcode & code */}
        <div class="flex flex-wrap items-center justify-between gap-4">
          <svg viewBox="0 0 180 24" class="h-6 w-40 text-slate-200/85" aria-hidden="true">
            {[2, 7, 10, 15, 19, 25, 29, 34, 41, 45, 51, 55, 62, 67, 71, 78, 84, 88, 95, 101, 106, 112, 118, 125, 130, 137, 143, 148, 156, 162, 168, 174].map(
              (x, idx) => (
                <rect key={x} x={x} y="2" width={idx % 3 === 0 ? 3 : 1.5} height="20" fill="currentColor" />
              )
            )}
          </svg>
          <span class="font-mono text-sm font-bold tracking-widest text-[#F8FAFC] tabular-nums">
            {passCodePreview}
          </span>
        </div>
      </div>
    </FrostMeltCard>
  );

  if (issued) {
    return (
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div class="lg:col-span-6">{digitalSkiPassCard}</div>

        <div class="lg:col-span-6 rounded-3xl border border-[#38BDF8]/50 bg-[#0A101F]/90 backdrop-blur-xl p-6 sm:p-8 flex flex-col justify-between gap-5 sp-reveal">
          <div class="flex items-center gap-3">
            <div class="h-12 w-12 rounded-2xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Icon name="ticket" size={24} />
            </div>
            <div>
              <p class="font-mono text-xs font-semibold uppercase tracking-wider text-[#38BDF8]">
                {dict.couponCodeLabel}
              </p>
              <h2 class="font-display text-2xl sm:text-3xl font-extrabold tracking-wider tabular-nums text-[#F8FAFC]">
                {issued.code}
              </h2>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#050811]/80 border border-white/10 p-4">
            <div>
              <span class="text-xs text-slate-400">{dict.couponDiscountLabel}</span>
              <p class="font-display text-xl font-bold tabular-nums text-emerald-400">
                %{formatNumber(issued.discountPercent, lang)}
              </p>
            </div>
            {issued.validUntil && (
              <div>
                <span class="text-xs text-slate-400">{dict.couponValidUntilLabel}</span>
                <p class="text-sm font-semibold tabular-nums text-[#F8FAFC]">
                  {formatDateTime(issued.validUntil, lang)}
                </p>
              </div>
            )}
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopy}
              class="inline-flex items-center justify-center gap-2 min-h-12 rounded-full border border-white/15 bg-[#050811]/80 px-5 text-sm font-semibold text-[#F8FAFC] hover:border-[#38BDF8] sp-transition cursor-pointer"
            >
              <Icon name={copied ? 'check' : 'copy'} size={17} class="text-[#38BDF8]" />
              <span>{issued.code}</span>
            </button>

            {wizardEnabled && (
              <SnowCapButton
                href={`/${lang}/paket`}
                variant="primary"
                icon="ski"
                label={dict.heroCta}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-5">{digitalSkiPassCard}</div>

      <form
        onSubmit={handleSubmit}
        class="lg:col-span-7 rounded-3xl border border-white/10 bg-[#0A101F]/85 backdrop-blur-xl p-6 sm:p-7 flex flex-col gap-4 shadow-[0_24px_56px_-26px_rgba(5,8,17,0.95)]"
        noValidate
      >
        {errorMsg && (
          <div
            role="alert"
            class="rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200 flex items-center gap-2.5"
          >
            <Icon name="alert" size={18} class="text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <label class="flex flex-col gap-1.5 text-sm font-medium text-[#F8FAFC]">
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
            class="min-h-11 rounded-xl border border-white/15 bg-[#050811]/85 px-3.5 text-sm text-[#F8FAFC] focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
          />
        </label>

        <label class="flex flex-col gap-1.5 text-sm font-medium text-[#F8FAFC]">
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
            class="min-h-11 rounded-xl border border-white/15 bg-[#050811]/85 px-3.5 text-sm tabular-nums text-[#F8FAFC] placeholder:text-slate-500 focus:border-[#38BDF8] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/25"
          />
        </label>

        {/* Tactile Titanium Binding Toggle for Student Discount */}
        <div class="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#050811]/80 px-4 py-3">
          <span class="text-sm font-medium text-[#F8FAFC]">{dict.wizardStudentLabel}</span>
          <button
            id="coupon-student"
            type="button"
            role="switch"
            aria-checked={isStudent}
            aria-label={dict.wizardStudentLabel}
            onClick={(e) => {
              setIsStudent((prev) => !prev);
              const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
              triggerSnowPuff({
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
                count: 6,
              });
            }}
            class={`relative inline-flex h-7 w-14 shrink-0 items-center rounded-full border transition-all duration-200 cursor-pointer ${
              isStudent
                ? 'border-[#38BDF8]/80 bg-gradient-to-r from-slate-800 to-sky-950 shadow-[0_0_16px_rgba(56,189,248,0.35)]'
                : 'border-white/15 bg-slate-900'
            }`}
          >
            <span
              class={`inline-block h-5 w-5 rounded-full transition-transform duration-200 ${
                isStudent
                  ? 'translate-x-7 bg-[#38BDF8] shadow-[0_0_10px_#38BDF8]'
                  : 'translate-x-1 bg-slate-400'
              }`}
            />
          </button>
        </div>

        <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-2xl border border-white/10 bg-[#050811]/75 p-3.5">
          <input
            id="coupon-kvkk"
            name="kvkkConsent"
            type="checkbox"
            required
            checked={kvkkConsent}
            onChange={(e) => setKvkkConsent((e.currentTarget as HTMLInputElement).checked)}
            class="mt-1 h-5 w-5 rounded accent-[#38BDF8] shrink-0"
          />
          <span class="text-xs sm:text-sm text-slate-200 leading-relaxed">
            {dict.kvkkConsentLabel} *
          </span>
        </label>

        <label class="flex items-start gap-3 min-h-11 cursor-pointer rounded-2xl border border-white/[0.07] bg-[#050811]/55 p-3.5">
          <input
            id="coupon-marketing"
            name="marketingConsent"
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) =>
              setMarketingConsent((e.currentTarget as HTMLInputElement).checked)
            }
            class="mt-1 h-5 w-5 rounded accent-[#38BDF8] shrink-0"
          />
          <span class="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {dict.marketingConsentLabel}
          </span>
        </label>

        <p class="text-xs text-slate-400 flex items-center gap-1.5">
          <Icon name="shield" size={14} class="text-[#38BDF8]" />
          <span>{dict.noTcNote}</span>
        </p>

        {turnstileSiteKey && (
          <div class="pt-1">
            <div ref={turnstileRef} />
          </div>
        )}

        <div class="pt-2">
          <SnowCapButton
            type="submit"
            disabled={submitting}
            variant="primary"
            icon="bolt"
            label={submitting ? dict.wizardSubmitting : dict.couponSubmit}
            className="w-full"
          />
        </div>
      </form>
    </div>
  );
}
