import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { triggerSnowPuff } from '../../lib/snowPhysics';

export interface FrostMeltCardProps {
  children: ComponentChildren;
  className?: string;
  topSnowDusting?: boolean;
  snowDusted?: boolean;
  crystallineRim?: boolean;
  topoLines?: boolean;
  featured?: boolean;
}

export default function FrostMeltCard({
  children,
  className = '',
  topSnowDusting = false,
  snowDusted = false,
  crystallineRim = false,
  topoLines = false,
  featured = false,
}: FrostMeltCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const lastPuffAtRef = useRef(0);
  const tiltRef = useRef({ curX: 0, curY: 0, targetX: 0, targetY: 0, raf: 0 });
  const [hovering, setHovering] = useState(false);
  const hasSnowTop = topSnowDusting || snowDusted;

  useEffect(() => {
    const state = tiltRef.current;
    return () => {
      if (state.raf) window.cancelAnimationFrame(state.raf);
    };
  }, []);

  const startLerpLoop = () => {
    const state = tiltRef.current;
    if (state.raf) return;

    const step = () => {
      const el = cardRef.current;
      if (!el) {
        state.raf = 0;
        return;
      }
      state.curX += (state.targetX - state.curX) * 0.055;
      state.curY += (state.targetY - state.curY) * 0.055;

      el.style.setProperty('--rx', `${state.curX.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${state.curY.toFixed(2)}deg`);

      if (
        Math.abs(state.targetX - state.curX) < 0.01 &&
        Math.abs(state.targetY - state.curY) < 0.01
      ) {
        state.curX = state.targetX;
        state.curY = state.targetY;
        el.style.setProperty('--rx', `${state.curX.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${state.curY.toFixed(2)}deg`);
        state.raf = 0;
        return;
      }
      state.raf = window.requestAnimationFrame(step);
    };

    state.raf = window.requestAnimationFrame(step);
  };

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

    if (e.pointerType !== 'touch') {
      tiltRef.current.targetX = -ny * 3.2;
      tiltRef.current.targetY = nx * 3.4;
      startLerpLoop();
    }

    if (!hovering) setHovering(true);

    if (hasSnowTop && relY <= 20) {
      const now = performance.now();
      if (now - lastPuffAtRef.current > 520) {
        lastPuffAtRef.current = now;
        triggerSnowPuff({ x: e.clientX, y: rect.top + 2, count: 5 });
      }
    }
  };

  const handleTouchMove = (e: TouchEvent) => {
    const t = e.touches[0];
    const el = cardRef.current;
    if (!t || !el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${(t.clientX - rect.left).toFixed(1)}px`);
    el.style.setProperty('--my', `${(t.clientY - rect.top).toFixed(1)}px`);
    el.style.setProperty('--melt', '1');
    if (!hovering) setHovering(true);
    if (hasSnowTop && t.clientY - rect.top <= 24) {
      const now = performance.now();
      if (now - lastPuffAtRef.current > 520) {
        lastPuffAtRef.current = now;
        triggerSnowPuff({ x: t.clientX, y: rect.top + 2, count: 5 });
      }
    }
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--melt', '0');
    }
    tiltRef.current.targetX = 0;
    tiltRef.current.targetY = 0;
    startLerpLoop();
    setHovering(false);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onTouchStart={handleTouchMove}
      onTouchMove={handleTouchMove}
      onTouchEnd={handlePointerLeave}
      onPointerLeave={handlePointerLeave}
      class={`sp-frost-card relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#12161C]/90 backdrop-blur-sm p-5 sm:p-6 ${
        crystallineRim ? 'sp-frost-card--crystalline' : ''
      } ${featured ? 'sp-frost-card--featured' : ''} ${hovering ? 'is-active' : ''} ${className}`}
    >
      {topoLines && (
        <svg
          aria-hidden="true"
          viewBox="0 0 420 260"
          preserveAspectRatio="none"
          class="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]"
        >
          <path d="M-20,210 Q90,145 210,180 T440,140" fill="none" stroke="#F05A1A" stroke-width="1" />
          <path d="M-20,165 Q110,95 225,130 T440,95" fill="none" stroke="#F4F6F8" stroke-width="0.9" />
          <path d="M-20,115 Q130,50 245,85 T440,48" fill="none" stroke="#F05A1A" stroke-width="0.8" />
        </svg>
      )}

      <div aria-hidden="true" class="sp-frost-spotlight pointer-events-none absolute inset-0 rounded-3xl" />
      <div aria-hidden="true" class="sp-frost-sheen pointer-events-none absolute inset-0 rounded-3xl" />

      {hasSnowTop && (
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#F4F6F8]/75 to-transparent"
        />
      )}

      <div class="relative z-10 h-full">{children}</div>
    </div>
  );
}
