import { useEffect, useRef } from 'preact/hooks';
import {
  setActiveParticleCount,
  subscribeSnowPhysics,
  type SnowParticle,
  type SnowPhysicsEvent,
} from '../lib/snowPhysics';

const MAX_PARTICLES = 240;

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
        const count = Math.min(Math.max(ev.count ?? 26, 16), 36);
        const swipe = Math.max(-8, Math.min(8, ev.swipeVx ?? 0));
        for (let i = 0; i < count; i++) {
          const isClump = i % 3 !== 0;
          const px = ev.x + Math.random() * Math.max(ev.width, 24);
          const py = ev.y + (Math.random() - 0.5) * 4;
          pushParticle({
            x: px,
            y: py,
            vx: swipe * (0.45 + Math.random() * 0.6) + (Math.random() - 0.5) * 2.2,
            vy: isClump ? -(0.6 + Math.random() * 1.4) : -(0.2 + Math.random() * 0.9),
            r: isClump ? 1.8 + Math.random() * 2.4 : 1.0 + Math.random() * 1.5,
            alpha: isClump ? 0.92 : 0.6,
            decay: isClump ? 0.011 + Math.random() * 0.008 : 0.015 + Math.random() * 0.01,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.16,
            kind: isClump ? 'clump' : 'mist',
          });
        }
      } else if (ev.type === 'burst') {
        const count = Math.min(ev.count ?? 22, 32);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
          const speed = 1.6 + Math.random() * 4.4;
          const isClump = i % 4 === 0;
          pushParticle({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.1,
            r: isClump ? 2.1 + Math.random() * 1.8 : 1.0 + Math.random() * 1.4,
            alpha: isClump ? 0.9 : 0.72,
            decay: 0.016 + Math.random() * 0.012,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.2,
            kind: isClump ? 'clump' : 'mist',
          });
        }
      } else if (ev.type === 'puff') {
        const count = Math.min(ev.count ?? 7, 12);
        for (let i = 0; i < count; i++) {
          const angle = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
          const speed = 0.8 + Math.random() * 2.1;
          pushParticle({
            x: ev.x + (Math.random() - 0.5) * 14,
            y: ev.y + (Math.random() - 0.5) * 6,
            vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 0.9,
            vy: Math.sin(angle) * speed,
            r: 1.0 + Math.random() * 1.5,
            alpha: 0.7,
            decay: 0.02 + Math.random() * 0.014,
            rot: 0,
            vRot: 0,
            kind: 'mist',
          });
        }
      }

      setActiveParticleCount(particles.length);
      if (!isRunning && particles.length > 0) {
        isRunning = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const wind = Math.sin(now * 0.0014) * 0.045 + 0.018;

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx = p.vx * 0.985 + wind;
        p.vy = p.vy * 0.988 + (p.kind === 'clump' ? 0.35 : 0.09);
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        p.alpha -= p.decay;

        if (p.alpha <= 0.02 || p.y > height + 24 || p.x < -30 || p.x > width + 30) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.kind === 'clump') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = '#F8FAFC';
          ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.roundRect(-p.r, -p.r * 0.72, p.r * 2, p.r * 1.44, p.r * 0.55);
          ctx.fill();
        } else {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.2);
          grad.addColorStop(0, 'rgba(248, 250, 252, 0.95)');
          grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.45)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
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

    return () => {
      unsubscribe();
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
