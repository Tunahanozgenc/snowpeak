export interface SnowParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  baseAlpha: number;
  alpha: number;
  age: number;
  maxAge: number;
  phase: number;
  rot: number;
  vRot: number;
  kind: 'clump' | 'mist';
}

export type SnowPhysicsEvent =
  | {
      type: 'drop';
      x: number;
      y: number;
      width: number;
      swipeVx?: number;
      count?: number;
    }
  | {
      type: 'burst';
      x: number;
      y: number;
      count?: number;
    }
  | {
      type: 'puff';
      x: number;
      y: number;
      count?: number;
    };

type Listener = (ev: SnowPhysicsEvent) => void;

const listeners = new Set<Listener>();
let activeParticles = 0;

export function subscribeSnowPhysics(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emit(ev: SnowPhysicsEvent): void {
  if (typeof window === 'undefined') return;
  for (const listener of listeners) {
    listener(ev);
  }
}

export function triggerSnowDrop(opts: {
  x: number;
  y: number;
  width: number;
  swipeVx?: number;
  count?: number;
}): void {
  emit({ type: 'drop', ...opts });
}

export function triggerPowderBurst(opts: {
  x: number;
  y: number;
  count?: number;
}): void {
  emit({ type: 'burst', ...opts });
}

export function triggerSnowPuff(opts: {
  x: number;
  y: number;
  count?: number;
}): void {
  emit({ type: 'puff', ...opts });
}

export function setActiveParticleCount(count: number): void {
  activeParticles = count;
}

export function getActiveParticleCount(): number {
  return activeParticles;
}
