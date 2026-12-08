import { useRef } from 'preact/hooks';
import { triggerPowderBurst } from '../../lib/snowPhysics';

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
}: SnowCapButtonProps) {
  const elRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);

  const handleClick = (e: MouseEvent) => {
    if (disabled) return;
    if (variant === 'primary' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore haptic failure
      }
    }
    const el = elRef.current;
    const rect = el?.getBoundingClientRect();
    const cx = e.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
    const cy = e.clientY || (rect ? rect.top + rect.height / 2 : window.innerHeight / 2);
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

  const sheenOverlay = (
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <span class="sp-btn-sheen" />
    </span>
  );

  if (href) {
    return (
      <a
        ref={elRef as { current: HTMLAnchorElement | null }}
        href={href}
        data-sp-snow-roof="button"
        aria-label={ariaLabel || label}
        onClick={handleClick}
        class={combinedClass}
      >
        {sheenOverlay}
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
      data-sp-snow-roof="button"
      aria-label={ariaLabel || label}
      onClick={handleClick}
      class={combinedClass}
    >
      {sheenOverlay}
      <MicroIcon name={icon} />
      {variant !== 'icon' && <span class="relative z-10">{label}</span>}
    </button>
  );
}
