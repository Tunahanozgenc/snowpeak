import { useEffect, useRef } from 'preact/hooks';

interface SnowParticle {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftX: number;
  alpha: number;
  phase: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export default function AlpineScrollEngine() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // Reveal all immediately if reduced motion is preferred
    const revealEls = Array.from(document.querySelectorAll<HTMLElement>('[data-sp-reveal]'));
    let observer: IntersectionObserver | null = null;

    if (reducedMotion) {
      for (const el of revealEls) el.classList.add('is-visible');
    } else if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement;
              const delay = Number(target.dataset.spDelay ?? '0');
              if (delay > 0) {
                target.style.transitionDelay = `${Math.min(delay, 180)}ms`;
              }
              target.classList.add('is-visible');
              observer?.unobserve(target);
            }
          }
        },
        { threshold: 0.12 }
      );
      for (const el of revealEls) observer.observe(el);
    } else {
      for (const el of revealEls) el.classList.add('is-visible');
    }

    // Pointer-fine Spotlight Bento & Magnetic CTA
    const cleanups: Array<() => void> = [];
    if (finePointer && !reducedMotion) {
      const bentoCards = Array.from(
        document.querySelectorAll<HTMLElement>('[data-sp-bento-grid] .sp-bento-card')
      );
      for (const card of bentoCards) {
        const onMove = (e: PointerEvent) => {
          const rect = card.getBoundingClientRect();
          card.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
          card.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
        };
        card.addEventListener('pointermove', onMove, { passive: true });
        cleanups.push(() => card.removeEventListener('pointermove', onMove));
      }

      const magnetics = Array.from(document.querySelectorAll<HTMLElement>('[data-sp-magnetic]'));
      for (const btn of magnetics) {
        const onMove = (e: PointerEvent) => {
          const rect = btn.getBoundingClientRect();
          const dx = clamp(((e.clientX - rect.left) / rect.width - 0.5) * 10, -5, 5);
          const dy = clamp(((e.clientY - rect.top) / rect.height - 0.5) * 10, -5, 5);
          btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        };
        const onLeave = () => {
          btn.style.transform = 'translate3d(0, 0, 0)';
        };
        btn.addEventListener('pointermove', onMove, { passive: true });
        btn.addEventListener('pointerleave', onLeave, { passive: true });
        cleanups.push(() => {
          btn.removeEventListener('pointermove', onMove);
          btn.removeEventListener('pointerleave', onLeave);
        });
      }
    }

    if (reducedMotion) {
      return () => {
        observer?.disconnect();
        for (const fn of cleanups) fn();
      };
    }

    // DOM refs for scroll choreography
    const pageProgress = document.querySelector<HTMLElement>('[data-sp-scroll-progress]');
    const heroEl = document.querySelector<HTMLElement>('[data-sp-hero]');
    const heroBg = document.querySelector<HTMLElement>('[data-sp-hero-bg]');
    const heroRidge = document.querySelector<HTMLElement>('[data-sp-hero-ridge]');
    const heroHeadline = document.querySelector<HTMLElement>('[data-sp-hero-headline]');
    const scrollCue = document.querySelector<HTMLElement>('[data-sp-scroll-cue]');

    const descentEl = document.querySelector<HTMLElement>('[data-sp-descent]');
    const descentMedia = document.querySelector<HTMLElement>('[data-sp-descent-media]');
    const descentProgress = document.querySelector<HTMLElement>('[data-sp-descent-progress]');
    const descentBeats = Array.from(
      document.querySelectorAll<HTMLElement>('[data-sp-descent-beat]')
    );

    // Velocity-reactive snow particle canvas
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const particleCount = width < 768 ? 28 : 64;
    const particles: SnowParticle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.5,
      speedY: 0.28 + Math.random() * 0.65,
      driftX: -0.2 + Math.random() * 0.4,
      alpha: 0.12 + Math.random() * 0.36,
      phase: Math.random() * Math.PI * 2,
    }));

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
    cleanups.push(() => window.removeEventListener('resize', resizeCanvas));

    let lastScrollY = window.scrollY;
    let smoothVelocity = 0;
    let rafId = 0;
    let frameTime = 0;

    const updateScrollChoreography = (scrollY: number) => {
      if (pageProgress) {
        const docScrollable = Math.max(
          document.documentElement.scrollHeight - window.innerHeight,
          1
        );
        const pageP = clamp(scrollY / docScrollable, 0, 1);
        pageProgress.style.transform = `scaleX(${pageP.toFixed(4)})`;
      }

      // 1. Hero multi-layer depth scrub
      if (heroEl) {
        const heroRect = heroEl.getBoundingClientRect();
        const heroH = Math.max(heroRect.height, 400);
        const p = clamp(scrollY / heroH, 0, 1);

        if (heroBg) {
          heroBg.style.transform = `translate3d(0, ${(p * 32).toFixed(1)}px, 0) scale(${(
            1 +
            p * 0.06
          ).toFixed(4)})`;
        }
        if (heroRidge) {
          heroRidge.style.transform = `translate3d(0, ${(p * -38).toFixed(1)}px, 0)`;
        }
        if (heroHeadline) {
          const isMobile = width < 768;
          if (isMobile) {
            heroHeadline.style.transform = 'none';
            heroHeadline.style.filter = 'none';
            const fadeP = clamp((p - 0.5) / 0.5, 0, 1);
            heroHeadline.style.opacity = `${(1 - fadeP * 0.75).toFixed(3)}`;
          } else {
            const delayedP = clamp((p - 0.4) / 0.6, 0, 1);
            heroHeadline.style.transform = `scale(${(1 + delayedP * 0.05).toFixed(4)})`;
            heroHeadline.style.opacity = `${(1 - delayedP * 0.75).toFixed(3)}`;
            heroHeadline.style.filter = delayedP > 0 ? `blur(${(delayedP * 3.5).toFixed(2)}px)` : 'none';
          }
        }
        if (canvas) {
          const heroFade = clamp(1 - (scrollY - heroH * 0.55) / Math.max(heroH * 0.45, 200), 0, 1);
          canvas.style.opacity = `${heroFade.toFixed(3)}`;
        }
        if (scrollCue) {
          scrollCue.style.opacity = `${clamp(1 - p * 5, 0, 1).toFixed(3)}`;
        }
      }

      // 2. "The Descent" 3-beat sticky scrollytelling
      if (descentEl && descentBeats.length === 3) {
        const rect = descentEl.getBoundingClientRect();
        const scrollable = Math.max(descentEl.offsetHeight - window.innerHeight, 1);
        const p = clamp(-rect.top / scrollable, 0, 1);

        if (descentMedia) {
          const mediaScale = 1.04 + p * 0.14;
          const brightness = 0.78 + Math.sin(p * Math.PI) * 0.32;
          descentMedia.style.transform = `scale(${mediaScale.toFixed(4)})`;
          descentMedia.style.filter = `brightness(${brightness.toFixed(3)})`;
        }

        if (descentProgress) {
          descentProgress.style.transform = `scaleX(${p.toFixed(4)})`;
        }

        // 3 sequential beats: [0..0.34], [0.30..0.68], [0.64..1.0]
        const windows: Array<[number, number]> = [
          [0, 0.36],
          [0.32, 0.68],
          [0.64, 1.0],
        ];

        for (let i = 0; i < 3; i++) {
          const beat = descentBeats[i]!;
          const [start, end] = windows[i]!;
          const mid = (start + end) / 2;
          const half = (end - start) / 2;
          let vis: number;
          let dir = p < mid ? 1 : -1;

          if (i === 0 && p <= mid) {
            vis = 1;
            dir = 0;
          } else if (i === 2 && p >= mid) {
            vis = 1;
            dir = 0;
          } else {
            const dist = Math.abs(p - mid) / half;
            vis = clamp(1 - Math.max(0, (dist - 0.35) / 0.65), 0, 1);
          }

          const yOffset = (1 - vis) * 44 * dir;
          const blurPx = (1 - vis) * 10;

          beat.style.opacity = vis.toFixed(3);
          beat.style.transform = `translate3d(0, ${yOffset.toFixed(1)}px, 0)`;
          beat.style.filter = `blur(${blurPx.toFixed(2)}px)`;
        }
      }
    };

    const tick = () => {
      frameTime += 0.016;
      const currentY = window.scrollY;
      const deltaY = currentY - lastScrollY;
      lastScrollY = currentY;
      smoothVelocity = smoothVelocity * 0.86 + deltaY * 0.14;

      updateScrollChoreography(currentY);

      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        const velBoost = clamp(Math.abs(smoothVelocity) * 0.14, 0, 5.5);
        const windBoost = clamp(smoothVelocity * 0.04, -1.6, 1.6);

        for (const pt of particles) {
          pt.y += pt.speedY + velBoost;
          pt.x += pt.driftX + Math.sin(frameTime + pt.phase) * 0.22 + windBoost;

          if (pt.y > height + 8) {
            pt.y = -8;
            pt.x = Math.random() * width;
          } else if (pt.y < -8) {
            pt.y = height + 8;
          }
          if (pt.x > width + 8) pt.x = -8;
          else if (pt.x < -8) pt.x = width + 8;

          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(226, 242, 255, ${pt.alpha})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    updateScrollChoreography(window.scrollY);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      for (const fn of cleanups) fn();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      class="pointer-events-none fixed inset-0 z-10"
    />
  );
}
