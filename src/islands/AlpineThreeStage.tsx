import { useEffect, useRef, useState } from 'preact/hooks';
import type { Lang } from '../lib/types';

export interface AlpineThreeStageProps {
  lang: Lang;
}

const LABELS: Record<Lang, { ridge: string; snow: string }> = {
  tr: { ridge: 'Topoğrafya', snow: 'Kar Akışı' },
  en: { ridge: 'Topo', snow: 'Snow' },
  ru: { ridge: 'Топо', snow: 'Снег' },
  ar: { ridge: 'طبوغرافيا', snow: 'ثلج' },
};

const VERT_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying float vElev;
  varying vec3 vNormal;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    vElev = position.y;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAG_SHADER = /* glsl */ `
  uniform float uModeMix;
  uniform float uNightMix;
  uniform float uPeakY;
  uniform vec2 uPeakXZ;
  uniform float uTime;

  varying vec3 vWorldPos;
  varying float vElev;
  varying vec3 vNormal;

  float contourLine(float h, float stepSize, float widthPx) {
    float v = h / stepSize;
    float f = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 0.0001);
    return 1.0 - smoothstep(0.0, widthPx, f);
  }

  void main() {
    // Anti-aliased Swiss topographic elevation isolines
    float minorLine = contourLine(vElev, 0.24, 1.25);
    float majorLine = contourLine(vElev, 0.96, 1.85);

    // Subtle directional slope shading
    vec3 lightDir = normalize(vec3(0.45, 0.85, 0.55));
    float ndl = max(dot(normalize(vNormal), lightDir), 0.0);

    vec3 basalt = mix(vec3(0.04, 0.05, 0.065), vec3(0.025, 0.032, 0.048), uNightMix);
    vec3 ridgeLit = mix(vec3(0.11, 0.13, 0.16), vec3(0.08, 0.11, 0.16), uNightMix);
    vec3 baseCol = mix(basalt, ridgeLit, ndl * 0.72);

    vec3 minorCol = mix(vec3(0.76, 0.80, 0.85), vec3(0.62, 0.71, 0.82), uNightMix);
    vec3 majorCol = vec3(0.95, 0.96, 0.97);
    vec3 orange = vec3(0.941, 0.353, 0.102);

    // Rescue Orange highlight ring at the 3.176 m summit contour
    float summitBand = smoothstep(uPeakY - 0.72, uPeakY - 0.08, vElev);
    float distPeak = length(vWorldPos.xz - uPeakXZ);
    float ringDist = abs(distPeak - (0.62 + 0.06 * sin(uTime * 1.4)));
    float summitRing = (1.0 - smoothstep(0.0, 0.055, ringDist)) * summitBand;

    vec3 col = baseCol;
    col = mix(col, minorCol, minorLine * 0.28);
    col = mix(col, majorCol, majorLine * 0.58);
    col = mix(col, orange, summitRing * 0.95);

    // Soft radial edge fade so the massif dissolves cleanly into the hero photo
    float edgeX = smoothstep(14.5, 8.2, abs(vWorldPos.x));
    float edgeZ = smoothstep(9.2, 4.2, abs(vWorldPos.z + 1.0));
    float mask = edgeX * edgeZ;

    float topoAlpha = (0.34 + majorLine * 0.42 + minorLine * 0.16 + summitRing * 0.65) * mask;
    float finalAlpha = topoAlpha * (1.0 - uModeMix);
    if (finalAlpha < 0.01) discard;

    gl_FragColor = vec4(col, finalAlpha);
  }
`;

/**
 * SnowPeak Palandöken — Swiss Federal Alpine Monograph GLSL Contour Relief
 * - Custom GLSL ShaderMaterial with fwidth() anti-aliased minor/major elevation isolines.
 * - Rescue Orange (#F05A1A) summit beacon ring at 3.176 m.
 * - Syncs with HeroDayNightToggle via `sp:mode-change`.
 * - Works cleanly under prefers-reduced-motion with immediate redraw on toggle.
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
        renderer.toneMappingExposure = 1.05;

        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        camera.position.set(0, 5.2, 13.4);
        camera.lookAt(0, 0.5, -1.2);

        const resize = () => {
          const rect = host.getBoundingClientRect();
          const w = Math.max(rect.width, 320);
          const h = Math.max(rect.height, 420);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        };
        resize();

        // High-resolution procedural Palandöken massif
        const ridgeGeo = new THREE.PlaneGeometry(30, 18, 128, 84);
        ridgeGeo.rotateX(-Math.PI / 2);

        const pos = ridgeGeo.attributes.position;
        let peakX = 0;
        let peakY = -999;
        let peakZ = 0;

        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const z = pos.getZ(i);
          const mainPeak = Math.exp(-((x * x) / 32 + ((z + 2.0) * (z + 2.0)) / 18)) * 4.55;
          const eastPeak = Math.exp(-(((x - 7.4) * (x - 7.4)) / 22 + ((z + 0.9) * (z + 0.9)) / 16)) * 3.15;
          const westPeak = Math.exp(-(((x + 7.6) * (x + 7.6)) / 24 + ((z + 0.6) * (z + 0.6)) / 18)) * 2.85;
          const detail =
            Math.sin(x * 0.62) * Math.cos(z * 0.54) * 0.36 +
            Math.sin(x * 1.4 + z * 0.88) * 0.14 +
            Math.cos(x * 2.15 - z * 1.65) * 0.05;
          const y = Math.max(-0.6, mainPeak + eastPeak + westPeak + detail - 0.85);
          pos.setY(i, y);
          if (y > peakY) {
            peakY = y;
            peakX = x;
            peakZ = z;
          }
        }
        ridgeGeo.computeVertexNormals();

        const terrainGroup = new THREE.Group();
        terrainGroup.position.set(0, -1.35, -1.0);
        scene.add(terrainGroup);

        const uniforms = {
          uModeMix: { value: modeRef.current === 'snow' ? 1.0 : 0.0 },
          uNightMix: { value: 0.0 },
          uPeakY: { value: peakY },
          uPeakXZ: { value: new THREE.Vector2(peakX, peakZ - 1.0) },
          uTime: { value: 0.0 },
        };

        const topoMat = new THREE.ShaderMaterial({
          vertexShader: VERT_SHADER,
          fragmentShader: FRAG_SHADER,
          uniforms,
          transparent: true,
          depthWrite: true,
          side: THREE.FrontSide,
        });

        const topoMesh = new THREE.Mesh(ridgeGeo, topoMat);
        terrainGroup.add(topoMesh);

        // Clean technical summit stake at 3.176 m
        const poleGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(peakX, peakY, peakZ),
          new THREE.Vector3(peakX, peakY + 0.72, peakZ),
        ]);
        const poleMat = new THREE.LineBasicMaterial({
          color: 0xf05a1a,
          transparent: true,
          opacity: 0.9,
        });
        const poleLine = new THREE.Line(poleGeo, poleMat);
        terrainGroup.add(poleLine);

        const tipGeo = new THREE.SphereGeometry(0.085, 16, 16);
        const tipMat = new THREE.MeshBasicMaterial({ color: 0xf05a1a });
        const tipMesh = new THREE.Mesh(tipGeo, tipMat);
        tipMesh.position.set(peakX, peakY + 0.76, peakZ);
        terrainGroup.add(tipMesh);

        // Soft radial bokeh snow particles
        const spriteCanvas = document.createElement('canvas');
        spriteCanvas.width = 64;
        spriteCanvas.height = 64;
        const sctx = spriteCanvas.getContext('2d');
        if (sctx) {
          const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
          grad.addColorStop(0, 'rgba(244, 246, 248, 1)');
          grad.addColorStop(0.32, 'rgba(244, 246, 248, 0.78)');
          grad.addColorStop(1, 'rgba(244, 246, 248, 0)');
          sctx.fillStyle = grad;
          sctx.fillRect(0, 0, 64, 64);
        }
        const snowSprite = new THREE.CanvasTexture(spriteCanvas);

        const snowCount = 460;
        const snowPositions = new Float32Array(snowCount * 3);
        const snowSpeeds = new Float32Array(snowCount);
        const snowDrift = new Float32Array(snowCount);

        for (let i = 0; i < snowCount; i++) {
          snowPositions[i * 3] = (Math.random() - 0.5) * 28;
          snowPositions[i * 3 + 1] = Math.random() * 12 - 1;
          snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 16 + 1;
          snowSpeeds[i] = 0.55 + Math.random() * 1.05;
          snowDrift[i] = Math.random() * Math.PI * 2;
        }
        const snowGeo = new THREE.BufferGeometry();
        snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
        const snowMat = new THREE.PointsMaterial({
          color: 0xf4f6f8,
          map: snowSprite,
          size: 0.16,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const snowField = new THREE.Points(snowGeo, snowMat);
        scene.add(snowField);

        let isNight = false;
        const onDayNight = (ev: Event) => {
          const mode = (ev as CustomEvent<{ mode?: 'day' | 'night' }>).detail?.mode;
          isNight = mode === 'night';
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
          const targetMode = isSnowOnly ? 1.0 : 0.0;
          const targetNight = isNight ? 1.0 : 0.0;

          uniforms.uModeMix.value += (targetMode - uniforms.uModeMix.value) * 0.14;
          uniforms.uNightMix.value += (targetNight - uniforms.uNightMix.value) * 0.08;
          uniforms.uTime.value = elapsed;

          poleLine.visible = uniforms.uModeMix.value < 0.85;
          tipMesh.visible = uniforms.uModeMix.value < 0.85;
          poleMat.opacity = (1.0 - uniforms.uModeMix.value) * 0.9;

          const targetCamX = pointer.x * 1.15;
          const targetCamY = 5.15 + pointer.y * 0.35;
          camera.position.x += (targetCamX - camera.position.x) * 0.035;
          camera.position.y += (targetCamY - camera.position.y) * 0.035;
          camera.lookAt(0, 0.45, -1.2);

          const arr = snowGeo.attributes.position.array as Float32Array;
          const speedMult = isSnowOnly ? 2.4 : 0.9;
          const driftMult = isSnowOnly ? 1.3 : 0.32;
          for (let i = 0; i < snowCount; i++) {
            const idx = i * 3;
            arr[idx + 1] -= snowSpeeds[i] * dt * speedMult;
            arr[idx] += Math.sin(elapsed * 0.8 + snowDrift[i]) * dt * driftMult;
            if (arr[idx + 1] < -2.2) {
              arr[idx + 1] = 10.5;
              arr[idx] = (Math.random() - 0.5) * 28;
            }
          }
          snowGeo.attributes.position.needsUpdate = true;
          snowMat.size += ((isSnowOnly ? 0.28 : 0.16) - snowMat.size) * 0.12;
          snowMat.opacity += ((isSnowOnly ? 0.92 : 0.62) - snowMat.opacity) * 0.12;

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
          uniforms.uModeMix.value = isSnowOnly ? 1.0 : 0.0;
          uniforms.uNightMix.value = isNight ? 1.0 : 0.0;
          poleLine.visible = !isSnowOnly;
          tipMesh.visible = !isSnowOnly;
          poleMat.opacity = isSnowOnly ? 0 : 0.9;
          snowMat.size = isSnowOnly ? 0.28 : 0.16;
          snowMat.opacity = isSnowOnly ? 0.92 : 0.62;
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
          poleGeo.dispose();
          tipGeo.dispose();
          snowGeo.dispose();
          snowSprite.dispose();
          topoMat.dispose();
          poleMat.dispose();
          tipMat.dispose();
          snowMat.dispose();
          renderer.dispose();
        };
      } catch {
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
        class={`pointer-events-none absolute inset-0 z-[1] h-full w-full transition-opacity duration-500 ${
          ready ? 'opacity-90' : 'opacity-0'
        }`}
      />
      <div class="hidden sm:flex absolute top-24 end-6 lg:end-11 z-20 items-center gap-0.5 rounded-md border border-white/15 bg-[#0A0C0F]/90 p-0.5">
        <button
          type="button"
          onClick={() => setSceneMode('ridge')}
          aria-pressed={sceneMode === 'ridge'}
          class={`rounded-[4px] px-3 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
            sceneMode === 'ridge'
              ? 'bg-[#F05A1A] text-[#0A0C0F]'
              : 'text-[#939CA8] hover:text-[#F4F6F8]'
          }`}
        >
          {labels.ridge}
        </button>
        <button
          type="button"
          onClick={() => setSceneMode('snow')}
          aria-pressed={sceneMode === 'snow'}
          class={`rounded-[4px] px-3 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
            sceneMode === 'snow'
              ? 'bg-[#F05A1A] text-[#0A0C0F]'
              : 'text-[#939CA8] hover:text-[#F4F6F8]'
          }`}
        >
          {labels.snow}
        </button>
      </div>
    </>
  );
}
