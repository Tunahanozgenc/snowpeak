import { useEffect, useRef, useState } from 'preact/hooks';
import { triggerPowderBurst, triggerSnowDrop, triggerSnowPuff } from '../../lib/snowPhysics';

export interface SnowCapButtonProps {
  label?: string;
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost' | 'pill' | 'icon';
  icon?: 'ski' | 'snowflake' | 'compass' | 'bolt';
  className?: string;
  ariaLabel?: string;
  regrowSignal?: number;
}

function MicroIcon({ name }: { name: SnowCapButtonProps['icon'] }) {
  if (name === 'ski') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="shrink-0 text-[#38BDF8]"
      >
        <path d="M5 19L17 4" />
        <path d="M9 20L20 7" />
        <path d="M3 16c1.5 1.5 3.5 1.5 5 0" />
      </svg>
    );
  }
  if (name === 'compass') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="shrink-0 text-[#38BDF8]"
      >
        <circle cx="12" cy="12" r="9" />
        <polygon points="16 8 14 14 8 16 10 10 16 8" />
      </svg>
    );
  }
  if (name === 'bolt') {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        class="shrink-0 text-[#38BDF8]"
      >
        <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
      </svg>
    );
  }
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="shrink-0 text-[#38BDF8]"
    >
      <path d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17" />
    </svg>
  );
}

export default function SnowCapButton({
  label = '',
  href,
  onClick,
  type = 'button',
  disabled = false,
  variant = 'primary',
  icon = 'snowflake',
  className = '',
  ariaLabel,
  regrowSignal = 0,
}: SnowCapButtonProps) {
  const elRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const lastPointerRef = useRef<{ x: number; t: number }>({ x: 0, t: 0 });
  const pauseTimerRef = useRef<number | null>(null);
  const completeTimerRef = useRef<number | null>(null);
  const flakeIntervalRef = useRef<number | null>(null);

  const [snowState, setSnowState] = useState<'intact' | 'shed' | 'regrowing'>('intact');

  const clearSnowTimers = () => {
    if (pauseTimerRef.current) window.clearTimeout(pauseTimerRef.current);
    if (completeTimerRef.current) window.clearTimeout(completeTimerRef.current);
    if (flakeIntervalRef.current) window.clearInterval(flakeIntervalRef.current);
    pauseTimerRef.current = null;
    completeTimerRef.current = null;
    flakeIntervalRef.current = null;
  };

  const scheduleRegrow = () => {
    clearSnowTimers();
    pauseTimerRef.current = window.setTimeout(() => {
      setSnowState('regrowing');
      flakeIntervalRef.current = window.setInterval(() => {
        const el = elRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top >= 0 && r.bottom <= window.innerHeight) {
          triggerSnowPuff({
            x: r.left + 14 + Math.random() * Math.max(r.width - 28, 12),
            y: r.top - 4,
            count: 2,
          });
        }
      }, 2200);
      completeTimerRef.current = window.setTimeout(() => {
        clearSnowTimers();
        setSnowState('intact');
      }, 6000);
    }, 1800);
  };

  useEffect(() => {
    if (regrowSignal > 0) {
      clearSnowTimers();
      setSnowState('intact');
    }
  }, [regrowSignal]);

  useEffect(() => {
    return () => {
      clearSnowTimers();
    };
  }, []);

  const shedSnow = (swipeVx: number) => {
    if (disabled) return;
    const el = elRef.current;
    if (!el || snowState === 'shed') return;
    const rect = el.getBoundingClientRect();
    setSnowState('shed');

    triggerSnowDrop({
      x: rect.left + 10,
      y: rect.top + 1,
      width: Math.max(rect.width - 20, 24),
      swipeVx,
      count: variant === 'icon' ? 14 : 20,
    });
    scheduleRegrow();
  };

  const handlePointerEnter = (e: PointerEvent) => {
    lastPointerRef.current = { x: e.clientX, t: performance.now() };
    const swipeVx = e.movementX ? e.movementX * 0.32 : 0.4;
    shedSnow(swipeVx);
  };

  const handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    const dt = Math.max(1, now - lastPointerRef.current.t);
    const vx = ((e.clientX - lastPointerRef.current.x) / dt) * 10;
    lastPointerRef.current = { x: e.clientX, t: now };
    if (snowState === 'intact') {
      shedSnow(vx);
    }
  };

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore haptic errors on unsupported browsers
      }
    }
  };

  const handleTouchStart = (e: TouchEvent) => {
    triggerHaptic();
    const t = e.touches[0];
    if (!t) return;
    lastPointerRef.current = { x: t.clientX, t: performance.now() };
    shedSnow(0.35);
  };

  const handleTouchMove = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    const now = performance.now();
    const dt = Math.max(1, now - lastPointerRef.current.t);
    const vx = ((t.clientX - lastPointerRef.current.x) / dt) * 10;
    lastPointerRef.current = { x: t.clientX, t: now };
    if (snowState === 'intact') shedSnow(vx);
  };

  const handleClick = (e: MouseEvent) => {
    if (disabled) return;
    triggerHaptic();
    const el = elRef.current;
    const rect = el?.getBoundingClientRect();
    const cx = e.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
    const cy = e.clientY || (rect ? rect.top + rect.height / 2 : window.innerHeight / 2);

    if (snowState !== 'shed') {
      shedSnow(0);
    } else {
      scheduleRegrow();
    }

    triggerPowderBurst({ x: cx, y: cy, count: 16 });
    onClick?.();
  };

  const baseClasses =
    variant === 'icon'
      ? 'group relative inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-[#0D111A]/95 text-[#F4F6FA] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
      : variant === 'secondary'
        ? 'group relative inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-white/15 bg-[#0D111A]/85 px-6 py-3 text-xs font-semibold tracking-[0.16em] uppercase text-[#F4F6FA] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
        : variant === 'ghost'
          ? 'group relative inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] uppercase text-slate-200 backdrop-blur-md'
          : variant === 'pill'
            ? 'group relative inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[#38BDF8]/30 bg-[#0D111A]/90 px-4 py-2 text-[11px] font-bold tracking-[0.14em] uppercase text-[#F4F6FA] backdrop-blur-xl'
            : 'group relative inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-white/20 bg-gradient-to-b from-[#131926] to-[#06080D] px-7 py-3.5 text-xs font-bold tracking-[0.18em] uppercase text-[#F4F6FA] backdrop-blur-xl shadow-[0_18px_38px_-14px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.2)]';

  const interactiveClasses = disabled
    ? 'opacity-50 cursor-not-allowed'
    : 'select-none cursor-pointer transition-all duration-[750ms] [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] active:scale-[0.985] active:duration-[400ms] hover:border-[#38BDF8]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]';

  const combinedClass = `${baseClasses} ${interactiveClasses} ${className}`;

  const snowCapOverlay = (
    <>
      {/* Liquid 1100ms specular light sweep */}
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <span class="sp-btn-sheen" />
      </span>

      {/* Multi-layered sculpted corner-hugging alpine snow drift */}
      <span
        aria-hidden="true"
        class={`pointer-events-none absolute top-0 inset-x-0 h-[14px] overflow-hidden rounded-t-[inherit] sp-snowcap-layer ${
          snowState === 'regrowing' ? 'is-regrowing opacity-100 scale-y-100' : snowState === 'intact' ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0 -translate-y-0.5'
        }`}
      >
        <svg
          viewBox="0 0 200 22"
          preserveAspectRatio="none"
          class="h-full w-full drop-shadow-[0_2px_6px_rgba(56,189,248,0.28)]"
        >
          <path
            d="M3,12 C18,3 42,4 64,7 C86,10 108,2 134,5 C158,8 178,3 197,11 L195,16 C182,19 170,13 152,15 C134,17 118,12 96,15 C74,18 52,12 30,15 C18,16 10,15 3,12 Z"
            fill="#BAE6FD"
            fill-opacity={variant === 'secondary' ? '0.35' : '0.58'}
          />
          <path
            d="M4,10 C20,2 44,3 66,6 C88,9 110,1 136,4 C159,7 179,2 196,10 L193,13 C179,15 168,10 150,12 C132,14 116,9 94,12 C72,15 50,10 28,13 C16,14 10,12 4,10 Z"
            fill="#F4F6FA"
            fill-opacity={variant === 'secondary' ? '0.78' : '0.96'}
          />
          <path
            d="M16,12 C45,15 76,11 106,13 C136,15 162,12 184,12"
            fill="none"
            stroke="#38BDF8"
            stroke-opacity="0.48"
            stroke-width="1"
          />
        </svg>
      </span>
      {/* Surgical 1px ice-blue hairline accent */}
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#38BDF8]/65 to-transparent"
      />
    </>
  );

  if (href) {
    return (
      <a
        ref={elRef as { current: HTMLAnchorElement | null }}
        href={href}
        data-sp-no-snow="1"
        aria-label={ariaLabel || label}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onClick={handleClick}
        class={combinedClass}
      >
        {snowCapOverlay}
        <MicroIcon name={icon} />
        {variant !== 'icon' && <span class="relative z-10">{label}</span>}
      </a>
    );
  }

  return (
    <button
      ref={elRef as { current: HTMLButtonElement | null }}
      type={type}
      disabled={disabled}
      data-sp-no-snow="1"
      aria-label={ariaLabel || label}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onClick={handleClick}
      class={combinedClass}
    >
      {snowCapOverlay}
      <MicroIcon name={icon} />
      {variant !== 'icon' && <span class="relative z-10">{label}</span>}
    </button>
  );
}
