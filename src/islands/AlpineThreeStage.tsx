import { useEffect, useRef, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';

export interface AlpineThreeStageProps {
  lang: Lang;
}

const LABELS: Record<Lang, { ridge: string; snow: string; elev: string }> = {
  tr: { ridge: '3B Topoğrafya', snow: 'Tipi Modu', elev: '3.176m Zirve' },
  en: { ridge: '3D Terrain', snow: 'Snowfall', elev: '3,176m Peak' },
  ru: { ridge: '3D Рельеф', snow: 'Снегопад', elev: '3 176м Пик' },
  ar: { ridge: 'تضاريس ثلاثية', snow: 'تساقط الثلج', elev: 'قمة 3,176م' },
};

/**
 * SnowPeak Palandoken — Interactive Three.js 3D Alpine Topography & Snowfield
 * - Rendered strictly client-side via dynamic import('three') (zero SSR/Worker impact).
 * - Syncs smoothly with HeroDayNightToggle via `sp:mode-change` custom event.
 * - Respects prefers-reduced-motion & pauses rAF when hidden or offscreen.
 */
export default function AlpineThreeStage({ lang }: AlpineThreeStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [sceneMode, setSceneMode] = useState<'ridge' | 'snow'>('ridge');
  const [ready, setReady] = useState(false);
  const modeRef = useRef<'ridge' | 'snow'>('ridge');
  const rerenderRef = useRef<(() => void) | null>(null);
  const labels = LABELS[lang] ?? LABELS.tr;

  useEffect(() => {
    modeRef.current = sceneMode;
    rerenderRef.current?.();
  }, [sceneMode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const host = canvas.parentElement;
    if (!host) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;
    let cleanup: (() => void) | null = null;

    const boot = async () => {
      try {
        const THREE = await import('three');
        if (disposed || !canvas) return;

        const renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;

        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x06080d, 0.042);

        const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
        camera.position.set(0, 4.4, 12.2);
        camera.lookAt(0, 0.8, 0);

        const resize = () => {
          const rect = host.getBoundingClientRect();
          const w = Math.max(rect.width, 320);
          const h = Math.max(rect.height, 420);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        };
        resize();

        // Day / Night reactive lighting
        const hemi = new THREE.HemisphereLight(0xbae6fd, 0x0b1019, 1.0);
        scene.add(hemi);

        const keyLight = new THREE.DirectionalLight(0xe0f2fe, 1.8);
        keyLight.position.set(6, 10, 8);
        scene.add(keyLight);

        const iceRim = new THREE.PointLight(0x38bdf8, 42, 40, 1.35);
        iceRim.position.set(-6, 4.5, 5);
        scene.add(iceRim);

        const summitBeacon = new THREE.PointLight(0xf97316, 28, 18, 1.5);
        summitBeacon.position.set(0, 4.3, -1.8);
        scene.add(summitBeacon);

        // Procedural Palandoken Alpine Ridge Geometry
        const ridgeGeo = new THREE.PlaneGeometry(28, 15, 68, 40);
        ridgeGeo.rotateX(-Math.PI / 2);

        const pos = ridgeGeo.attributes.position;
        let peakX = 0;
        let peakY = -999;
        let peakZ = 0;

        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          // Compose dramatic main summit + twin flanking ridges
          const mainPeak = Math.exp(-((x * x) / 34 + ((z + 2.2) * (z + 2.2)) / 18)) * 4.4;
          const eastPeak = Math.exp(-(((x - 6.8) * (x - 6.8)) / 22 + ((z + 1.2) * (z + 1.2)) / 16)) * 3.1;
          const westPeak = Math.exp(-(((x + 7.2) * (x + 7.2)) / 24 + ((z + 0.8) * (z + 0.8)) / 18)) * 2.8;
          const detail =
            Math.sin(x * 0.68) * Math.cos(z * 0.55) * 0.42 +
            Math.sin(x * 1.45 + z * 0.9) * 0.16;
          const y = Math.max(-0.5, mainPeak + eastPeak + westPeak + detail - 0.9);
          pos.setY(i, y);
          if (y > peakY) {
            peakY = y;
            peakX = x;
            peakZ = z;
          }
        }
        ridgeGeo.computeVertexNormals();

        const terrainGroup = new THREE.Group();
        terrainGroup.position.set(0, -1.25, -1.2);
        scene.add(terrainGroup);

        const solidMat = new THREE.MeshStandardMaterial({
          color: 0x0b1220,
          metalness: 0.45,
          roughness: 0.72,
          transparent: true,
          opacity: 0.62,
        });
        const solidMesh = new THREE.Mesh(ridgeGeo, solidMat);
        terrainGroup.add(solidMesh);

        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.24,
        });
        const wireMesh = new THREE.Mesh(ridgeGeo, wireMat);
        wireMesh.position.y = 0.03;
        terrainGroup.add(wireMesh);

        // Glowing 3,176m summit marker beacon
        summitBeacon.position.set(peakX, peakY + 0.85, peakZ);
        const beaconMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.16, 0),
          new THREE.MeshBasicMaterial({ color: 0xf97316 })
        );
        beaconMesh.position.set(peakX, peakY + 0.65, peakZ);
        terrainGroup.add(beaconMesh);

        const poleGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(peakX, peakY, peakZ),
          new THREE.Vector3(peakX, peakY + 0.62, peakZ),
        ]);
        const poleLine = new THREE.Line(
          poleGeo,
          new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.75 })
        );
        terrainGroup.add(poleLine);

        // Soft circular radial sprite texture so snow particles never render as squares
        const spriteCanvas = document.createElement('canvas');
        spriteCanvas.width = 64;
        spriteCanvas.height = 64;
        const sctx = spriteCanvas.getContext('2d');
        if (sctx) {
          const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
          grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
          grad.addColorStop(0.35, 'rgba(224, 242, 254, 0.85)');
          grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
          sctx.fillStyle = grad;
          sctx.fillRect(0, 0, 64, 64);
        }
        const snowSprite = new THREE.CanvasTexture(spriteCanvas);

        // 560 drifting 3D powder snow particles
        const snowCount = 560;
        const snowPositions = new Float32Array(snowCount * 3);
        const snowSpeeds = new Float32Array(snowCount);
        const snowDrift = new Float32Array(snowCount);

        for (let i = 0; i < snowCount; i++) {
          snowPositions[i * 3] = (Math.random() - 0.5) * 28;
          snowPositions[i * 3 + 1] = Math.random() * 12 - 1;
          snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 16 + 1;
          snowSpeeds[i] = 0.65 + Math.random() * 1.15;
          snowDrift[i] = Math.random() * Math.PI * 2;
        }
        const snowGeo = new THREE.BufferGeometry();
        snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
        const snowMat = new THREE.PointsMaterial({
          color: 0xe0f2fe,
          map: snowSprite,
          size: 0.24,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const snowField = new THREE.Points(snowGeo, snowMat);
        scene.add(snowField);

        // Sync with HeroDayNightToggle
        let isNight = false;
        const targetWireColor = new THREE.Color(0x38bdf8);
        const targetSolidColor = new THREE.Color(0x0b1220);

        const onDayNight = (ev: Event) => {
          const mode = (ev as CustomEvent<{ mode?: 'day' | 'night' }>).detail?.mode;
          isNight = mode === 'night';
          if (isNight) {
            targetWireColor.set(0x7dd3fc);
            targetSolidColor.set(0x060a14);
          } else {
            targetWireColor.set(0x38bdf8);
            targetSolidColor.set(0x0b1220);
          }
          rerenderRef.current?.();
        };
        window.addEventListener('sp:mode-change', onDayNight);

        const pointer = { x: 0, y: 0 };
        const onMove = (e: PointerEvent) => {
          pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
          pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        window.addEventListener('resize', resize, { passive: true });

        let inView = true;
        let rafId = 0;
        const startMs = performance.now();
        let lastMs = startMs;

        const renderFrame = (dt: number, elapsed: number) => {
          const isSnowOnly = modeRef.current === 'snow';
          const targetTerrainOp = isSnowOnly ? 0.0 : isNight ? 0.34 : 0.24;
          const targetSolidOp = isSnowOnly ? 0.0 : 0.56;

          wireMat.opacity += (targetTerrainOp - wireMat.opacity) * 0.16;
          solidMat.opacity += (targetSolidOp - solidMat.opacity) * 0.16;
          const showRidge = wireMat.opacity > 0.025 || !isSnowOnly;
          terrainGroup.visible = showRidge;
          beaconMesh.visible = !isSnowOnly;
          poleLine.visible = !isSnowOnly;

          wireMat.color.lerp(targetWireColor, 0.06);
          solidMat.color.lerp(targetSolidColor, 0.06);

          // Gentle mountain camera drift + mouse parallax
          const targetCamX = pointer.x * 1.45;
          const targetCamY = 4.35 + pointer.y * 0.45;
          camera.position.x += (targetCamX - camera.position.x) * 0.04;
          camera.position.y += (targetCamY - camera.position.y) * 0.04;
          camera.lookAt(0, 0.75, -1.2);

          beaconMesh.rotation.y = elapsed * 1.8;
          summitBeacon.intensity = isSnowOnly ? 8 : (isNight ? 48 : 26) + Math.sin(elapsed * 2.8) * 6;
          iceRim.intensity += ((isNight ? 62 : 36) - iceRim.intensity) * 0.06;

          // Update falling powder snow
          const arr = snowGeo.attributes.position.array as Float32Array;
          const speedMult = isSnowOnly ? 2.6 : 1.0;
          const driftMult = isSnowOnly ? 1.4 : 0.35;
          for (let i = 0; i < snowCount; i++) {
            const idx = i * 3;
            arr[idx + 1] -= snowSpeeds[i] * dt * speedMult;
            arr[idx] += Math.sin(elapsed * 0.9 + snowDrift[i]) * dt * driftMult;
            if (arr[idx + 1] < -2.2) {
              arr[idx + 1] = 10.5;
              arr[idx] = (Math.random() - 0.5) * 28;
            }
          }
          snowGeo.attributes.position.needsUpdate = true;
          snowMat.size += ((isSnowOnly ? 0.38 : 0.22) - snowMat.size) * 0.14;
          snowMat.opacity += ((isSnowOnly ? 0.98 : 0.82) - snowMat.opacity) * 0.14;

          renderer.render(scene, camera);
        };

        const loop = () => {
          if (disposed || document.hidden || !inView) {
            rafId = 0;
            return;
          }
          const now = performance.now();
          const dt = Math.min((now - lastMs) * 0.001, 0.05);
          lastMs = now;
          renderFrame(dt, (now - startMs) * 0.001);
          rafId = requestAnimationFrame(loop);
        };

        const io = new IntersectionObserver(
          (entries) => {
            inView = entries.some((en) => en.isIntersecting);
            if (inView && !document.hidden && !rafId && !disposed && !reducedMotion) {
              lastMs = performance.now();
              rafId = requestAnimationFrame(loop);
            }
          },
          { threshold: 0.02 }
        );
        io.observe(host);

        const onVis = () => {
          if (!document.hidden && inView && !rafId && !disposed && !reducedMotion) {
            lastMs = performance.now();
            rafId = requestAnimationFrame(loop);
          }
        };
        document.addEventListener('visibilitychange', onVis);

        setReady(true);

        rerenderRef.current = () => {
          const isSnowOnly = modeRef.current === 'snow';
          wireMat.opacity = isSnowOnly ? 0.0 : isNight ? 0.34 : 0.24;
          solidMat.opacity = isSnowOnly ? 0.0 : 0.56;
          wireMat.color.copy(targetWireColor);
          solidMat.color.copy(targetSolidColor);
          terrainGroup.visible = !isSnowOnly;
          beaconMesh.visible = !isSnowOnly;
          poleLine.visible = !isSnowOnly;
          snowMat.size = isSnowOnly ? 0.38 : 0.22;
          snowMat.opacity = isSnowOnly ? 0.98 : 0.82;
          renderer.render(scene, camera);
        };

        if (reducedMotion) {
          rerenderRef.current();
        } else {
          rafId = requestAnimationFrame(loop);
        }

        cleanup = () => {
          disposed = true;
          rerenderRef.current = null;
          if (rafId) cancelAnimationFrame(rafId);
          window.removeEventListener('sp:mode-change', onDayNight);
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('resize', resize);
          document.removeEventListener('visibilitychange', onVis);
          io.disconnect();
          ridgeGeo.dispose();
          snowGeo.dispose();
          snowSprite.dispose();
          solidMat.dispose();
          wireMat.dispose();
          snowMat.dispose();
          renderer.dispose();
        };
      } catch (_) {
        /* graceful fallback when WebGL unavailable */
      }
    };

    void boot();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        class={`pointer-events-none absolute inset-0 z-[1] h-full w-full transition-opacity duration-700 ${
          ready ? 'opacity-85' : 'opacity-0'
        }`}
      />
      <div class="hidden sm:flex absolute top-24 end-6 lg:end-11 z-20 items-center gap-1 rounded-full border border-white/15 bg-[#06080D]/88 p-1 backdrop-blur-xl shadow-lg">
        <button
          type="button"
          onClick={() => setSceneMode('ridge')}
          aria-pressed={sceneMode === 'ridge'}
          class={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors cursor-pointer ${
            sceneMode === 'ridge'
              ? 'bg-[#38BDF8]/20 text-[#7DD3FC] border border-[#38BDF8]/40'
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          {labels.ridge}
        </button>
        <button
          type="button"
          onClick={() => setSceneMode('snow')}
          aria-pressed={sceneMode === 'snow'}
          class={`rounded-full px-3 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase transition-colors cursor-pointer ${
            sceneMode === 'snow'
              ? 'bg-[#F97316]/20 text-[#FDBA74] border border-[#F97316]/40'
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          {labels.snow}
        </button>
      </div>
    </>
  );
}
