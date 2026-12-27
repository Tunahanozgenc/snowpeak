import { useEffect } from 'preact/hooks';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export default function AlpineScrollEngine() {
  useEffect(() => {
    let cleanupCurrent: (() => void) | null = null;

    const mountEngine = () => {
      cleanupCurrent?.();
      cleanupCurrent = null;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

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
          { threshold: 0.04, rootMargin: '0px 0px 80px 0px' }
        );
        for (const el of revealEls) {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight * 1.15) {
            el.classList.add('is-visible');
          } else {
            observer.observe(el);
          }
        }
        window.setTimeout(() => {
          for (const el of revealEls) {
            if (!el.classList.contains('is-visible') && el.getBoundingClientRect().top < window.innerHeight * 1.35) {
              el.classList.add('is-visible');
            }
          }
        }, 900);
      } else {
        for (const el of revealEls) el.classList.add('is-visible');
      }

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
        cleanupCurrent = () => {
          observer?.disconnect();
          for (const fn of cleanups) fn();
        };
        return;
      }

      const pageProgress = document.querySelector<HTMLElement>('[data-sp-scroll-progress]');
      const altitudeBar = document.querySelector<HTMLElement>('[data-sp-altitude-fill]');
      const altitudeElevation = document.querySelector<HTMLElement>('[data-sp-altitude-elev]');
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

      let width = window.innerWidth;
      const onResize = () => {
        width = window.innerWidth;
      };
      window.addEventListener('resize', onResize, { passive: true });
      cleanups.push(() => window.removeEventListener('resize', onResize));

      const updateScrollChoreography = (scrollY: number) => {
        const docScrollable = Math.max(
          document.documentElement.scrollHeight - window.innerHeight,
          1
        );
        const pageP = clamp(scrollY / docScrollable, 0, 1);

        if (pageProgress) {
          pageProgress.style.transform = `scaleX(${pageP.toFixed(4)})`;
        }
        if (altitudeBar) {
          altitudeBar.style.transform = `scaleY(${pageP.toFixed(4)})`;
        }
        if (altitudeElevation) {
          const elev = Math.round(3176 - pageP * (3176 - 2200));
          const locale = document.documentElement.lang === 'en' ? 'en-GB' : document.documentElement.lang === 'ru' ? 'ru-RU' : document.documentElement.lang === 'ar' ? 'ar-u-nu-latn' : 'tr-TR';
          altitudeElevation.textContent = `${new Intl.NumberFormat(locale).format(elev)} m`;
        }

        if (heroEl) {
          const heroRect = heroEl.getBoundingClientRect();
          const heroH = Math.max(heroRect.height, 400);
          const p = clamp(scrollY / heroH, 0, 1);

          if (heroBg) {
            heroBg.style.transform = `translate3d(0, ${(p * 28).toFixed(1)}px, 0) scale(${(
              1 +
              p * 0.05
            ).toFixed(4)})`;
          }
          if (heroRidge) {
            heroRidge.style.transform = `translate3d(0, ${(p * -34).toFixed(1)}px, 0)`;
          }
          if (heroHeadline) {
            const isMobile = width < 768;
            if (isMobile) {
              heroHeadline.style.transform = 'none';
              heroHeadline.style.filter = 'none';
              const fadeP = clamp((p - 0.55) / 0.45, 0, 1);
              heroHeadline.style.opacity = `${(1 - fadeP * 0.7).toFixed(3)}`;
            } else {
              const delayedP = clamp((p - 0.45) / 0.55, 0, 1);
              heroHeadline.style.transform = `scale(${(1 + delayedP * 0.04).toFixed(4)})`;
              heroHeadline.style.opacity = `${(1 - delayedP * 0.72).toFixed(3)}`;
              heroHeadline.style.filter =
                delayedP > 0 ? `blur(${(delayedP * 3).toFixed(2)}px)` : 'none';
            }
          }
          if (scrollCue) {
            scrollCue.style.opacity = `${clamp(1 - p * 5, 0, 1).toFixed(3)}`;
          }
        }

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

      let ticking = false;
      const onScroll = () => {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(() => {
          ticking = false;
          updateScrollChoreography(window.scrollY);
        });
      };

      updateScrollChoreography(window.scrollY);
      window.addEventListener('scroll', onScroll, { passive: true });
      cleanups.push(() => window.removeEventListener('scroll', onScroll));

      cleanupCurrent = () => {
        observer?.disconnect();
        for (const fn of cleanups) fn();
      };
    };

    const alignRouteScroll = () => {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const rawHash = window.location.hash;
      if (!rawHash || rawHash === '#') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
        return;
      }
      const targetId = decodeURIComponent(rawHash.slice(1));
      window.requestAnimationFrame(() => {
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          targetEl.scrollIntoView({
            behavior: reducedMotion ? ('instant' as ScrollBehavior) : 'smooth',
            block: 'start',
          });
        }
      });
    };

    let hasMountedOnce = false;
    const onPageLoad = () => {
      mountEngine();
      if (hasMountedOnce) {
        alignRouteScroll();
      } else {
        hasMountedOnce = true;
      }
    };

    onPageLoad();
    document.addEventListener('astro:after-swap', alignRouteScroll);
    document.addEventListener('astro:page-load', onPageLoad);
    const onBeforeSwap = () => {
      cleanupCurrent?.();
      cleanupCurrent = null;
    };
    document.addEventListener('astro:before-swap', onBeforeSwap);

    return () => {
      document.removeEventListener('astro:after-swap', alignRouteScroll);
      document.removeEventListener('astro:page-load', onPageLoad);
      document.removeEventListener('astro:before-swap', onBeforeSwap);
      cleanupCurrent?.();
    };
  }, []);

  return null;
}
