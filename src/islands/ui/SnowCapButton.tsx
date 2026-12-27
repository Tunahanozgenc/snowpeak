import { useRef } from 'preact/hooks';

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

/**
 * Milled Technical Button (Arc'teryx / Salomon S/LAB inspired)
 * Clean geometric edges, high-contrast Rescue Orange primary fill, zero cartoon snow caps.
 */
export default function SnowCapButton({
  label = '',
  href,
  onClick,
  type = 'button',
  disabled = false,
  variant = 'primary',
  className = '',
  ariaLabel,
}: SnowCapButtonProps) {
  const elRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);

  const handleClick = () => {
    if (disabled) return;
    if (variant === 'primary' && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(6);
      } catch {
        // Ignore haptic failure
      }
    }
    onClick?.();
  };

  const baseClasses =
    variant === 'icon'
      ? 'inline-flex h-11 w-11 items-center justify-center rounded-md border border-white/15 bg-[#12161C] text-[#F4F6F8] hover:border-white/35'
      : variant === 'secondary'
        ? 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/20 bg-[#12161C] px-5 py-2.5 text-sm font-semibold text-[#F4F6F8] hover:border-white/40 hover:bg-[#181D25]'
        : variant === 'ghost'
          ? 'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-white/10 bg-transparent px-4 py-2 text-sm font-medium text-[#C4CCD6] hover:border-white/25 hover:text-[#F4F6F8]'
          : variant === 'pill'
            ? 'inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-[#F05A1A]/50 bg-[#2A1610] px-4 py-2 text-xs font-semibold text-[#F4F6F8] hover:border-[#F05A1A]'
            : 'inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-[#F05A1A] bg-[#F05A1A] px-6 py-3 text-sm font-bold text-[#0A0C0F] hover:bg-[#FF6B2B]';

  const interactiveClasses = disabled
    ? 'opacity-50 cursor-not-allowed'
    : 'select-none cursor-pointer transition-colors duration-150 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F05A1A]';

  const combinedClass = `${baseClasses} ${interactiveClasses} ${className}`;

  if (href) {
    return (
      <a
        ref={elRef as { current: HTMLAnchorElement | null }}
        href={href}
        aria-label={ariaLabel || label}
        onClick={handleClick}
        class={combinedClass}
      >
        {variant !== 'icon' && <span>{label}</span>}
      </a>
    );
  }

  return (
    <button
      ref={elRef as { current: HTMLButtonElement | null }}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel || label}
      onClick={handleClick}
      class={combinedClass}
    >
      {variant !== 'icon' && <span>{label}</span>}
    </button>
  );
}
