import { useEffect, useRef, useState } from 'preact/hooks';
import { triggerPowderBurst, triggerSnowDrop } from '../../lib/snowPhysics';

export interface SnowCapButtonProps {
  label?: string;
  href?: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'icon';
  icon?: 'ski' | 'snowflake' | 'compass' | 'bolt';
  className?: string;
  ariaLabel?: string;
  regrowSignal?: number;
}

function MicroIcon({ name }: { name: SnowCapButtonProps['icon'] }) {
  if (name === 'ski') {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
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
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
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
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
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
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class="shrink-0 text-[#38BDF8]"
    >
      <path d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17" />
      <path d="M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2" />
    </svg>
  );
}

export default function SnowCapButton({
  label = '',
  href,
  onClick,
  variant = 'primary',
  icon = 'snowflake',
  className = '',
  ariaLabel,
  regrowSignal = 0,
}: SnowCapButtonProps) {
  const elRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const lastPointerRef = useRef<{ x: number; t: number }>({ x: 0, t: 0 });
  const regrowTimerRef = useRef<number | null>(null);
  const jiggleTimerRef = useRef<number | null>(null);

  const [snowIntact, setSnowIntact] = useState(true);
  const [jiggling, setJiggling] = useState(false);

  const scheduleRegrow = () => {
    if (regrowTimerRef.current) window.clearTimeout(regrowTimerRef.current);
    regrowTimerRef.current = window.setTimeout(() => {
      setSnowIntact(true);
    }, 7000);
  };

  useEffect(() => {
    if (regrowSignal > 0) {
      if (regrowTimerRef.current) window.clearTimeout(regrowTimerRef.current);
      setSnowIntact(true);
    }
  }, [regrowSignal]);

  useEffect(() => {
    return () => {
      if (regrowTimerRef.current) window.clearTimeout(regrowTimerRef.current);
      if (jiggleTimerRef.current) window.clearTimeout(jiggleTimerRef.current);
    };
  }, []);

  const shedSnow = (swipeVx: number) => {
    const el = elRef.current;
    if (!el || !snowIntact) return;
    const rect = el.getBoundingClientRect();
    setSnowIntact(false);
    setJiggling(true);
    if (jiggleTimerRef.current) window.clearTimeout(jiggleTimerRef.current);
    jiggleTimerRef.current = window.setTimeout(() => setJiggling(false), 360);

    triggerSnowDrop({
      x: rect.left + 8,
      y: rect.top + 1,
      width: Math.max(rect.width - 16, 24),
      swipeVx,
      count: variant === 'icon' ? 18 : 28,
    });
    scheduleRegrow();
  };

  const handlePointerEnter = (e: PointerEvent) => {
    lastPointerRef.current = { x: e.clientX, t: performance.now() };
    const swipeVx = e.movementX ? e.movementX * 0.45 : 0.6;
    shedSnow(swipeVx);
  };

  const handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    const dt = Math.max(1, now - lastPointerRef.current.t);
    const vx = ((e.clientX - lastPointerRef.current.x) / dt) * 14;
    lastPointerRef.current = { x: e.clientX, t: now };
    if (snowIntact) {
      shedSnow(vx);
    }
  };

  const handleClick = (e: MouseEvent) => {
    const el = elRef.current;
    const rect = el?.getBoundingClientRect();
    const cx = e.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
    const cy = e.clientY || (rect ? rect.top + rect.height / 2 : window.innerHeight / 2);

    if (snowIntact) {
      shedSnow(0);
    } else {
      scheduleRegrow();
    }

    triggerPowderBurst({ x: cx, y: cy, count: 22 });
    onClick?.();
  };

  const baseClasses =
    variant === 'icon'
      ? 'relative inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-300/35 bg-[#0F172A]/85 text-[#F8FAFC] backdrop-blur-xl shadow-[0_8px_24px_rgba(5,8,17,0.7),inset_0_1px_0_rgba(248,250,252,0.22)]'
      : variant === 'secondary'
        ? 'relative inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-sky-300/30 bg-[#0F172A]/75 px-6 py-3 text-xs sm:text-sm font-bold tracking-[0.12em] uppercase text-[#F8FAFC] backdrop-blur-xl shadow-[0_10px_28px_rgba(5,8,17,0.65),inset_0_1px_0_rgba(56,189,248,0.25)]'
        : 'relative inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-[#38BDF8]/55 bg-gradient-to-b from-[#0F172A]/95 to-[#050811]/95 px-7 py-3.5 text-xs sm:text-sm font-extrabold tracking-[0.14em] uppercase text-[#F8FAFC] backdrop-blur-xl shadow-[0_14px_34px_rgba(5,8,17,0.85),0_0_24px_rgba(56,189,248,0.18),inset_0_1px_0_rgba(248,250,252,0.35)]';

  const interactiveClasses =
    'select-none cursor-pointer transition-transform duration-150 ease-out active:scale-[0.96] hover:border-[#38BDF8]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]';

  const combinedClass = `${baseClasses} ${interactiveClasses} ${jiggling ? 'sp-snowcap-jiggle' : ''} ${className}`;

  const snowCapOverlay = (
    <>
      <span
        aria-hidden="true"
        class={`pointer-events-none absolute -top-[7px] inset-x-3 h-[13px] overflow-visible sp-snowcap-layer ${
          snowIntact ? 'opacity-100 scale-y-100' : 'opacity-0 scale-y-0 -translate-y-1'
        }`}
      >
        <svg
          viewBox="0 0 180 18"
          preserveAspectRatio="none"
          class="h-full w-full drop-shadow-[0_2px_6px_rgba(56,189,248,0.45)]"
        >
          <path
            d="M4,9 C18,1 38,2 56,5 C74,8 92,0 118,4 C138,7 156,1 176,8 L173,12 C158,15 148,10 132,12 C116,14 102,9 84,12 C64,15 46,9 26,12 C14,13 8,11 4,9 Z"
            fill="#F8FAFC"
            fill-opacity={variant === 'secondary' ? '0.78' : '0.96'}
          />
          <path
            d="M12,11 C38,14 68,10 96,12 C126,14 148,11 168,11"
            fill="none"
            stroke="#38BDF8"
            stroke-opacity="0.55"
            stroke-width="1.2"
          />
        </svg>
      </span>
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#38BDF8]/70 to-transparent"
      />
    </>
  );

  if (href) {
    return (
      <a
        ref={elRef as { current: HTMLAnchorElement | null }}
        href={href}
        aria-label={ariaLabel || label}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onClick={handleClick}
        class={combinedClass}
      >
        {snowCapOverlay}
        <MicroIcon name={icon} />
        {variant !== 'icon' && <span>{label}</span>}
      </a>
    );
  }

  return (
    <button
      ref={elRef as { current: HTMLButtonElement | null }}
      type="button"
      aria-label={ariaLabel || label}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onClick={handleClick}
      class={combinedClass}
    >
      {snowCapOverlay}
      <MicroIcon name={icon} />
      {variant !== 'icon' && <span>{label}</span>}
    </button>
  );
}
