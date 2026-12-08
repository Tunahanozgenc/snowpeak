import { useEffect, useRef } from 'preact/hooks';
import {
  setActiveParticleCount,
  subscribeSnowPhysics,
  type SnowParticle,
  type SnowPhysicsEvent,
} from '../lib/snowPhysics';

const MAX_INTERACTIVE_PARTICLES = 180;

interface AmbientFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  layer: 0 | 1 | 2; // 0 = background mist, 1 = midground crisp crystal, 2 = foreground bokeh
}

function buildFlakeSprite(radius: number, innerAlpha: number, midAlpha: number): HTMLCanvasElement {
  const dim = Math.ceil(radius * 2 + 2);
  const off = document.createElement('canvas');
  off.width = dim;
  off.height = dim;
  const octx = off.getContext('2d');
  if (octx) {
    const c = dim / 2;
    const grad = octx.createRadialGradient(c, c, 0, c, c, radius);
    grad.addColorStop(0, `rgba(248, 251, 255, ${innerAlpha})`);
    grad.addColorStop(0.48, `rgba(224, 242, 254, ${midAlpha})`);
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    octx.fillStyle = grad;
    octx.beginPath();
    octx.arc(c, c, radius, 0, Math.PI * 2);
    octx.fill();
  }
  return off;
}

export default function SnowPhysicsLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      buildFlakeSprite(3.5, 0.9, 0.3),
      buildFlakeSprite(6, 0.98, 0.52),
      buildFlakeSprite(12, 0.62, 0.22),
    ];

    const interactive: SnowParticle[] = [];
    const ambient: AmbientFlake[] = [];
    const roofEls = new Map<HTMLElement, { level: number; pauseUntil: number }>();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let lastTime = performance.now();
    let lastScrollY = window.scrollY;
    let scrollBoost = 0;
    let lastRoofPaintAt = 0;

    const scanRoofElements = () => {
      // 1. Explicitly strip any snow roof from header, nav, announcement regions, and headings
      const forbidden = document.querySelectorAll<HTMLElement>(
        'header [data-sp-snow-roof], header[data-sp-snow-roof], nav [data-sp-snow-roof], [role="region"] [data-sp-snow-roof], h1[data-sp-snow-roof], h2[data-sp-snow-roof], h3[data-sp-snow-roof], h4[data-sp-snow-roof]'
      );
      for (const el of forbidden) {
        el.removeAttribute('data-sp-snow-roof');
        el.style.removeProperty('--sp-snow-level');
        roofEls.delete(el);
      }

      const isBlockedContext = (el: HTMLElement): boolean => {
        if (el.hasAttribute('data-sp-no-snow')) return true;
        if (el.closest('header, nav, [role="region"]')) return true;
        if (/^H[1-6]$/.test(el.tagName)) return true;
        return false;
      };

      // 2. Auto-tag 100% of action/CTA buttons outside header/nav
      const btnNodes = document.querySelectorAll<HTMLElement>(
        'main button:not([disabled]), main a.sp-snow-btn, main a.sp-frost-btn, main a.sp-cta-glow, main a[data-sp-frost-btn], footer a.sp-frost-btn, footer button'
      );
      for (const btn of btnNodes) {
        if (isBlockedContext(btn)) continue;
        const rect = btn.getBoundingClientRect();
        if (rect.width > 0 && rect.width < 40 && rect.height < 40) continue;
        if (!btn.hasAttribute('data-sp-snow-roof')) {
          btn.setAttribute('data-sp-snow-roof', 'button');
        }
      }

      // 3. Auto-tag widget islands, bento cards & media frames
      const cardNodes = document.querySelectorAll<HTMLElement>(
        'main .sp-glass-card, main .sp-showroom-card, main .sp-bento-card'
      );
      for (const card of cardNodes) {
        if (isBlockedContext(card)) continue;
        if (!card.hasAttribute('data-sp-snow-roof')) {
          card.setAttribute('data-sp-snow-roof', 'card');
        }
      }

      // 4. Register all valid [data-sp-snow-roof] elements
      const nodes = document.querySelectorAll<HTMLElement>('[data-sp-snow-roof]');
      const present = new Set<HTMLElement>();
      for (const el of nodes) {
        if (isBlockedContext(el)) {
          el.removeAttribute('data-sp-snow-roof');
          continue;
        }
        const attr = el.getAttribute('data-sp-snow-roof');
        if (attr === '1') el.setAttribute('data-sp-snow-roof', 'button');
        else if (attr === 'inset') el.setAttribute('data-sp-snow-roof', 'card');

        present.add(el);
        if (!roofEls.has(el)) {
          const initial = 0.08 + Math.random() * 0.14;
          roofEls.set(el, { level: initial, pauseUntil: performance.now() + Math.random() * 400 });
          el.style.setProperty('--sp-snow-level', initial.toFixed(3));
        }
      }
      for (const existing of roofEls.keys()) {
        if (!present.has(existing)) roofEls.delete(existing);
      }
    };

    const populateAmbient = () => {
      ambient.length = 0;
      const isMobile = width < 768;
      const mistCount = isMobile ? 24 : 50;
      const crystalCount = isMobile ? 26 : 54;
      const bokehCount = isMobile ? 8 : 16;

      // Stratify Y evenly across the entire viewport on frame 0 so snowfall is immediately full
      const seedY = (idx: number, total: number) =>
        ((idx + Math.random()) / Math.max(total, 1)) * height;

      for (let i = 0; i < mistCount; i++) {
        ambient.push({
          x: Math.random() * width,
          y: seedY(i, mistCount),
          vx: -0.18 + Math.random() * 0.36,
          vy: 0.45 + Math.random() * 0.45,
          size: 3.2 + Math.random() * 2.6,
          alpha: 0.3 + Math.random() * 0.34,
          phase: Math.random() * Math.PI * 2,
          layer: 0,
        });
      }
      for (let i = 0; i < crystalCount; i++) {
        ambient.push({
          x: Math.random() * width,
          y: seedY(i, crystalCount),
          vx: -0.3 + Math.random() * 0.6,
          vy: 0.72 + Math.random() * 0.85,
          size: 4.8 + Math.random() * 4.8,
          alpha: 0.62 + Math.random() * 0.34,
          phase: Math.random() * Math.PI * 2,
          layer: 1,
        });
      }
      for (let i = 0; i < bokehCount; i++) {
        ambient.push({
          x: Math.random() * width,
          y: seedY(i, bokehCount),
          vx: -0.4 + Math.random() * 0.8,
          vy: 0.95 + Math.random() * 0.85,
          size: 13 + Math.random() * 11,
          alpha: 0.2 + Math.random() * 0.22,
          phase: Math.random() * Math.PI * 2,
          layer: 2,
        });
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prevMobile = width < 768;
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (ambient.length === 0 || prevMobile !== (width < 768)) {
        populateAmbient();
      }
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    const pushInteractive = (p: SnowParticle) => {
      if (interactive.length >= MAX_INTERACTIVE_PARTICLES) {
        interactive.shift();
      }
      interactive.push(p);
    };

    const spawnEvent = (ev: SnowPhysicsEvent) => {
      if (ev.type === 'drop') {
        const count = Math.min(Math.max(ev.count ?? 18, 10), 26);
        const swipe = Math.max(-4.5, Math.min(4.5, ev.swipeVx ?? 0));
        for (let i = 0; i < count; i++) {
          const isClump = i % 3 === 0;
          const baseAlpha = isClump ? 0.88 : 0.6;
          pushInteractive({
            x: ev.x + Math.random() * Math.max(ev.width, 24),
            y: ev.y + (Math.random() - 0.5) * 4,
            vx: swipe * (0.28 + Math.random() * 0.35) + (Math.random() - 0.5) * 1.0,
            vy: isClump ? -(0.15 + Math.random() * 0.45) : -(0.08 + Math.random() * 0.35),
            r: isClump ? 1.5 + Math.random() * 1.4 : 1.0 + Math.random() * 1.3,
            baseAlpha,
            alpha: baseAlpha,
            age: 0,
            maxAge: 1800 + Math.random() * 850,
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
          const baseAlpha = isClump ? 0.88 : 0.6;
          pushInteractive({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.4,
            r: isClump ? 1.5 + Math.random() * 1.2 : 1.0 + Math.random() * 1.2,
            baseAlpha,
            alpha: baseAlpha,
            age: 0,
            maxAge: 1650 + Math.random() * 750,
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
          const baseAlpha = 0.58;
          pushInteractive({
            x: ev.x + (Math.random() - 0.5) * 14,
            y: ev.y + (Math.random() - 0.5) * 6,
            vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 0.45,
            vy: Math.sin(angle) * speed,
            r: 0.9 + Math.random() * 1.2,
            baseAlpha,
            alpha: baseAlpha,
            age: 0,
            maxAge: 1550 + Math.random() * 650,
            phase: Math.random() * Math.PI * 2,
            rot: 0,
            vRot: 0,
            kind: 'mist',
          });
        }
      }
      setActiveParticleCount(interactive.length + ambient.length);
    };

    const tick = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dtMs = Math.min(Math.max(now - lastTime, 8), 34);
      const dtScale = dtMs / 16.667;
      lastTime = now;

      const curScrollY = window.scrollY;
      const dScroll = Math.abs(curScrollY - lastScrollY);
      lastScrollY = curScrollY;
      scrollBoost = scrollBoost * 0.88 + Math.min(dScroll * 0.08, 4.0) * 0.12;

      ctx.clearRect(0, 0, width, height);

      // 1. 3-Layer Vivid Ambient Snowfall
      const windWave = Math.sin(now * 0.0005) * 0.24;
      for (let i = 0; i < ambient.length; i++) {
        const f = ambient[i]!;
        const layerSpeed = f.layer === 2 ? 1.35 : f.layer === 1 ? 1.0 : 0.72;
        f.x += (f.vx + Math.sin(now * 0.00085 + f.phase) * 0.28 + windWave) * dtScale;
        f.y += (f.vy + scrollBoost * layerSpeed * 0.48) * dtScale;

        if (f.y > height + f.size) {
          f.y = -f.size;
          f.x = Math.random() * width;
        }
        if (f.x > width + f.size) f.x = -f.size;
        else if (f.x < -f.size) f.x = width + f.size;

        ctx.globalAlpha = f.alpha;
        const sprite = sprites[f.layer];
        const half = f.size / 2;
        ctx.drawImage(sprite, f.x - half, f.y - half, f.size, f.size);
      }

      // 2. Interactive Snow-Shedding Clusters & Powder Bursts
      for (let i = interactive.length - 1; i >= 0; i--) {
        const p = interactive[i]!;
        p.age += dtMs;
        if (p.age >= p.maxAge || p.y > height + 24 || p.x < -30 || p.x > width + 30) {
          interactive.splice(i, 1);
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
          interactive.splice(i, 1);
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
          const d = p.r * 4.8;
          ctx.drawImage(sprites[1], p.x - d / 2, p.y - d / 2, d, d);
        }
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      setActiveParticleCount(interactive.length + ambient.length);

      // 3. Gradual ~6.8s corner-hugging snow accumulation (~15Hz CSS var update throttle)
      if (now - lastRoofPaintAt >= 66) {
        const roofDt = Math.min(now - lastRoofPaintAt, 200);
        lastRoofPaintAt = now;
        for (const [el, state] of roofEls.entries()) {
          if (now < state.pauseUntil) continue;
          if (state.level < 1) {
            state.level = Math.min(1, state.level + roofDt / 6800);
            el.style.setProperty('--sp-snow-level', state.level.toFixed(3));
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    scanRoofElements();
    const onPageLoad = () => scanRoofElements();
    document.addEventListener('astro:page-load', onPageLoad);

    let mutTimer = 0;
    const mo = new MutationObserver(() => {
      if (mutTimer) return;
      mutTimer = window.setTimeout(() => {
        mutTimer = 0;
        scanRoofElements();
      }, 250);
    });
    mo.observe(document.body, { childList: true, subtree: true });

    rafId = window.requestAnimationFrame(tick);
    const unsubscribe = subscribeSnowPhysics(spawnEvent);

    // Universal delegated full-width + corner frost shedding for buttons & snow roofs
    const BTN_SELECTOR = '[data-sp-snow-roof], [data-sp-frost-btn], .sp-snow-btn, button[type="submit"], a.sp-cta-glow';
    let lastDelegatedAt = 0;
    const handleDelegated = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLElement>(BTN_SELECTOR);
      if (!btn) return;

      const roofState = roofEls.get(btn);
      if (roofState && roofState.level > 0.06) {
        roofState.level = 0;
        roofState.pauseUntil = performance.now() + 1800;
        btn.style.setProperty('--sp-snow-level', '0');
      }

      const now = performance.now();
      if (now - lastDelegatedAt < 140) return;
      lastDelegatedAt = now;
      const rect = btn.getBoundingClientRect();
      const pe = e as PointerEvent;
      if (e.type === 'click' || e.type === 'pointerdown') {
        const cx = pe.clientX || rect.left + rect.width / 2;
        const cy = pe.clientY || rect.top + rect.height / 2;
        spawnEvent({ type: 'burst', x: cx, y: cy, count: 14 });
        spawnEvent({ type: 'puff', x: rect.left + 4, y: rect.top + 4, count: 4 });
        spawnEvent({ type: 'puff', x: rect.right - 4, y: rect.top + 4, count: 4 });
      } else {
        spawnEvent({
          type: 'drop',
          x: rect.left,
          y: rect.top + 1,
          width: Math.max(rect.width, 24),
          swipeVx: pe.movementX ? pe.movementX * 0.28 : 0.28,
          count: 14,
        });
        spawnEvent({ type: 'puff', x: rect.left + 4, y: rect.top + 4, count: 3 });
        spawnEvent({ type: 'puff', x: rect.right - 4, y: rect.top + 4, count: 3 });
      }
    };

    document.addEventListener('pointerenter', handleDelegated, true);
    document.addEventListener('touchstart', handleDelegated, { passive: true });
    document.addEventListener('click', handleDelegated, { passive: true });

    return () => {
      unsubscribe();
      mo.disconnect();
      if (mutTimer) window.clearTimeout(mutTimer);
      document.removeEventListener('astro:page-load', onPageLoad);
      document.removeEventListener('pointerenter', handleDelegated, true);
      document.removeEventListener('touchstart', handleDelegated);
      document.removeEventListener('click', handleDelegated);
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
