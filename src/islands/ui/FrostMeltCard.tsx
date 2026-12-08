import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { triggerSnowPuff } from '../../lib/snowPhysics';

export interface FrostMeltCardProps {
  children: ComponentChildren;
  className?: string;
  topSnowDusting?: boolean;
  crystallineRim?: boolean;
}

export default function FrostMeltCard({
  children,
  className = '',
  topSnowDusting = false,
  crystallineRim = false,
}: FrostMeltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const lastPuffAtRef = useRef(0);
  const [hovering, setHovering] = useState(false);

  const handlePointerMove = (e: PointerEvent) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const relY = e.clientY - rect.top;
    const nx = (relX / Math.max(rect.width, 1) - 0.5) * 2;
    const ny = (relY / Math.max(rect.height, 1) - 0.5) * 2;

    el.style.setProperty('--mx', `${relX.toFixed(1)}px`);
    el.style.setProperty('--my', `${relY.toFixed(1)}px`);
    el.style.setProperty('--melt', '1');
    el.style.setProperty('--rx', `${(-ny * 4.2).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(nx * 4.5).toFixed(2)}deg`);

    if (!hovering) setHovering(true);

    if (topSnowDusting && relY <= 18) {
      const now = performance.now();
      if (now - lastPuffAtRef.current > 420) {
        lastPuffAtRef.current = now;
        triggerSnowPuff({ x: e.clientX, y: rect.top + 2, count: 6 });
      }
    }
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--melt', '0');
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
    }
    setHovering(false);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      class={`sp-frost-card relative overflow-hidden rounded-3xl border border-white/10 bg-[#0F172A]/75 backdrop-blur-xl p-5 sm:p-6 ${
        crystallineRim ? 'sp-frost-card--crystalline' : ''
      } ${hovering ? 'is-active' : ''} ${className}`}
    >
      {/* Dynamic #38BDF8 ice-blue border spotlight */}
      <div aria-hidden="true" class="sp-frost-spotlight pointer-events-none absolute inset-0 rounded-3xl" />

      {/* Crystalline frost sheen that melts under cursor */}
      <div aria-hidden="true" class="sp-frost-sheen pointer-events-none absolute inset-0 rounded-3xl" />

      {topSnowDusting && (
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-6 top-0 h-[3px] rounded-full bg-gradient-to-r from-transparent via-[#F8FAFC]/85 to-transparent shadow-[0_1px_10px_rgba(56,189,248,0.5)]"
        />
      )}

      <div class="relative z-10 h-full">{children}</div>
    </div>
  );
}
