import { useEffect, useRef } from 'preact/hooks';
import {
  setActiveParticleCount,
  subscribeSnowPhysics,
  type SnowParticle,
  type SnowPhysicsEvent,
} from '../lib/snowPhysics';

const MAX_PARTICLES = 180;

export default function SnowPhysicsLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles: SnowParticle[] = [];
    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let isRunning = false;
    let lastTime = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const pushParticle = (p: SnowParticle) => {
      if (particles.length >= MAX_PARTICLES) {
        particles.shift();
      }
      particles.push(p);
    };

    const spawnEvent = (ev: SnowPhysicsEvent) => {
      if (ev.type === 'drop') {
        const count = Math.min(Math.max(ev.count ?? 18, 12), 24);
        const swipe = Math.max(-4.5, Math.min(4.5, ev.swipeVx ?? 0));
        for (let i = 0; i < count; i++) {
          const isClump = i % 3 === 0;
          const baseAlpha = isClump ? 0.78 : 0.48;
          pushParticle({
            x: ev.x + Math.random() * Math.max(ev.width, 24),
            y: ev.y + (Math.random() - 0.5) * 4,
            vx: swipe * (0.28 + Math.random() * 0.35) + (Math.random() - 0.5) * 0.9,
            vy: isClump ? -(0.15 + Math.random() * 0.45) : -(0.08 + Math.random() * 0.35),
            r: isClump ? 1.4 + Math.random() * 1.4 : 1.0 + Math.random() * 1.3,
            baseAlpha,
            alpha: baseAlpha,
            age: 0,
            maxAge: 1900 + Math.random() * 900,
            phase: Math.random() * Math.PI * 2,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.04,
            kind: isClump ? 'clump' : 'mist',
          });
        }
      } else if (ev.type === 'burst') {
        const count = Math.min(ev.count ?? 18, 24);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
          const speed = 0.9 + Math.random() * 2.1;
          const isClump = i % 4 === 0;
          const baseAlpha = isClump ? 0.8 : 0.55;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.4,
            r: isClump ? 1.5 + Math.random() * 1.2 : 1.0 + Math.random() * 1.2,
            baseAlpha,
            alpha: baseAlpha,
            age: 0,
            maxAge: 1700 + Math.random() * 800,
            phase: Math.random() * Math.PI * 2,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.06,
            kind: isClump ? 'clump' : 'mist',
          });
        }
      } else if (ev.type === 'puff') {
        const count = Math.min(ev.count ?? 6, 10);
        for (let i = 0; i < count; i++) {
          const angle = -Math.PI * 0.2 - Math.random() * Math.PI * 0.6;
          const speed = 0.4 + Math.random() * 1.1;
          const baseAlpha = 0.5;
          pushParticle({
            x: ev.x + (Math.random() - 0.5) * 14,
            y: ev.y + (Math.random() - 0.5) * 6,
            vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 0.45,
            vy: Math.sin(angle) * speed,
            r: 0.9 + Math.random() * 1.2,
            baseAlpha,
            alpha: baseAlpha,
            age: 0,
            maxAge: 1600 + Math.random() * 700,
            phase: Math.random() * Math.PI * 2,
            rot: 0,
            vRot: 0,
            kind: 'mist',
          });
        }
      }

      setActiveParticleCount(particles.length);
      if (!isRunning && particles.length > 0) {
        isRunning = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      const dtMs = Math.min(Math.max(now - lastTime, 8), 34);
      const dtScale = dtMs / 16.667;
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dtMs;
        if (p.age >= p.maxAge || p.y > height + 24 || p.x < -30 || p.x > width + 30) {
          particles.splice(i, 1);
          continue;
        }

        const wind = Math.sin(now * 0.0007 + p.phase) * 0.028;
        const gravity = p.kind === 'clump' ? 0.042 : 0.022;

        p.vx = p.vx * Math.pow(0.972, dtScale) + wind * dtScale;
        p.vy = p.vy * Math.pow(0.982, dtScale) + gravity * dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.rot += p.vRot * dtScale;

        const lifeRatio = p.age / p.maxAge;
        p.alpha = p.baseAlpha * (1 - Math.pow(lifeRatio, 1.8));
        if (p.alpha <= 0.015) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        if (p.kind === 'clump') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = '#F4F6FA';
          ctx.beginPath();
          ctx.roundRect(-p.r, -p.r * 0.68, p.r * 2, p.r * 1.36, p.r * 0.5);
          ctx.fill();
        } else {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.4);
          grad.addColorStop(0, 'rgba(244, 246, 250, 0.88)');
          grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.28)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      setActiveParticleCount(particles.length);

      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        isRunning = false;
        rafId = 0;
        ctx.clearRect(0, 0, width, height);
      }
    };

    const unsubscribe = subscribeSnowPhysics(spawnEvent);

    // Delegated frost-rim micro-powder shedding for [data-sp-frost-btn] across all public pages
    let lastDelegatedAt = 0;
    const handleDelegated = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLElement>('[data-sp-frost-btn]');
      if (!btn) return;
      const now = performance.now();
      if (now - lastDelegatedAt < 180) return;
      lastDelegatedAt = now;
      const rect = btn.getBoundingClientRect();
      const pe = e as PointerEvent;
      spawnEvent({
        type: 'drop',
        x: rect.left + 8,
        y: rect.top + 1,
        width: Math.max(rect.width - 16, 20),
        swipeVx: pe.movementX ? pe.movementX * 0.25 : 0.2,
        count: 8,
      });
    };

    document.addEventListener('pointerenter', handleDelegated, true);
    document.addEventListener('pointerdown', handleDelegated, { passive: true });

    return () => {
      unsubscribe();
      document.removeEventListener('pointerenter', handleDelegated, true);
      document.removeEventListener('pointerdown', handleDelegated);
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
      setActiveParticleCount(0);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      class="fixed inset-0 pointer-events-none z-50"
    />
  );
}
