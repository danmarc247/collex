/**
 * The damped shake of a refused control, and the frame driver that steps it.
 * Pure state: no DOM and no library, so it steps the same in tests and in the browser.
 */

const MAX_DENIAL_SHAKE_MS = 180;
const DEFAULT_DENIAL_SHAKE_MS = 160;
const DEFAULT_DENIAL_AMPLITUDE_PX = 4;
const MAX_RAF_STEP_MS = 100;

export interface RafDriver {
  start(): void;
  stop(): void;
  isRunning(): boolean;
}

/**
 * Optional `requestAnimationFrame` loop driver.
 * Safe no-op in Node/non-DOM environments where `requestAnimationFrame` is absent.
 * Stops automatically if `onStep` returns `false`.
 */
export function createRafDriver(onStep: (dtMs: number) => boolean | undefined): RafDriver {
  let running = false;
  let rafId: number | null = null;
  let lastMs: number | null = null;

  const tick = (nowMs: number): void => {
    if (!running) return;
    rafId = null;
    const dtMs = lastMs === null ? 1000 / 60 : Math.max(0, Math.min(MAX_RAF_STEP_MS, nowMs - lastMs));
    lastMs = nowMs;
    const keepGoing = onStep(dtMs);
    if (!running || keepGoing === false) {
      running = false;
      lastMs = null;
      return;
    }
    if (typeof globalThis.requestAnimationFrame === 'function') {
      rafId = globalThis.requestAnimationFrame(tick);
    } else {
      running = false;
      lastMs = null;
    }
  };

  return {
    start(): void {
      if (running || typeof globalThis.requestAnimationFrame !== 'function') return;
      running = true;
      lastMs = null;
      rafId = globalThis.requestAnimationFrame(tick);
    },
    stop(): void {
      running = false;
      lastMs = null;
      if (rafId !== null && typeof globalThis.cancelAnimationFrame === 'function') {
        globalThis.cancelAnimationFrame(rafId);
      }
      rafId = null;
    },
    isRunning(): boolean {
      return running;
    },
  };
}

export interface DenialShakeTriggerOptions {
  instant?: boolean;
  durationMs?: number;
  amplitudePx?: number;
}

export interface DenialShakeOptions {
  durationMs?: number;
  amplitudePx?: number;
}

export interface DenialShake {
  trigger(key: string, opts?: DenialShakeTriggerOptions): void;
  offsetPx(key: string): number;
  step(dtMs: number): void;
  cancel(key: string): void;
  cancelAll(): void;
  isActive(key: string): boolean;
}

interface ActiveShake {
  elapsedMs: number;
  durationMs: number;
  amplitudePx: number;
}

/**
 * Creates a keyed damped horizontal denial shake (`<= 180 ms`).
 * Returns `0` immediately when `instant === true` or once the pulse settles.
 */
export function createDenialShake(shakeOpts: DenialShakeOptions = {}): DenialShake {
  const baseDurationMs = Math.min(
    MAX_DENIAL_SHAKE_MS,
    Math.max(1, shakeOpts.durationMs ?? DEFAULT_DENIAL_SHAKE_MS),
  );
  const baseAmplitudePx = Math.max(0, shakeOpts.amplitudePx ?? DEFAULT_DENIAL_AMPLITUDE_PX);
  const active = new Map<string, ActiveShake>();

  const step = (dtMs: number): void => {
    if (!Number.isFinite(dtMs) || dtMs <= 0 || active.size === 0) return;
    for (const [key, entry] of [...active.entries()]) {
      entry.elapsedMs += dtMs;
      if (entry.elapsedMs >= entry.durationMs) {
        active.delete(key);
      }
    }
  };

  return {
    trigger(key: string, opts?: DenialShakeTriggerOptions): void {
      active.delete(key);
      if (opts?.instant === true) return;
      const durationMs = Math.min(MAX_DENIAL_SHAKE_MS, Math.max(1, opts?.durationMs ?? baseDurationMs));
      const amplitudePx = Math.max(0, opts?.amplitudePx ?? baseAmplitudePx);
      if (amplitudePx === 0) return;
      active.set(key, {
        elapsedMs: 0,
        durationMs,
        amplitudePx,
      });
    },

    offsetPx(key: string): number {
      const entry = active.get(key);
      if (!entry) return 0;
      const t = Math.max(0, Math.min(1, entry.elapsedMs / entry.durationMs));
      if (t >= 1) return 0;
      const decay = (1 - t) ** 1.5;
      const oscillation = Math.cos(2 * Math.PI * 2.15 * t);
      return entry.amplitudePx * decay * oscillation;
    },

    step,

    cancel(key: string): void {
      active.delete(key);
    },

    cancelAll(): void {
      active.clear();
    },

    isActive(key: string): boolean {
      return active.has(key);
    },
  };
}
