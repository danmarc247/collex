/**
 * Pure TypeScript motion counters, denial shake, and bounded toast queue helpers.
 *
 * Zero external runtime dependencies (`three`, `gsap`, `motion`) so every primitive
 * steps deterministically in Node unit tests and browser render loops alike, with an
 * optional `requestAnimationFrame` driver for standalone browser usage.
 */

/** Shared Swiss-brutalist grid, typography floor, motion timing, and toast bounds. */
export const SWISS_GRID_TOKENS = {
  unitPx: 4,
  gapPx: 8,
  minFontPx: 12,
  revealMinMs: 160,
  revealMaxMs: 240,
  pressFeedbackMaxMs: 120,
  maxVisibleToasts: 4,
} as const;

const DEFAULT_ROLL_DURATION_MS = 220;
const MAX_DENIAL_SHAKE_MS = 180;
const DEFAULT_DENIAL_SHAKE_MS = 160;
const DEFAULT_DENIAL_AMPLITUDE_PX = 4;
const DEFAULT_TOAST_DURATION_MS = 3200;
const MAX_RAF_STEP_MS = 100;

/**
 * Logarithmic `expo.out` deceleration curve (`[0, 1] -> [0, 1]`).
 * Clamps out-of-range and non-finite inputs safely.
 */
export function expoOut(t: number): number {
  if (Number.isNaN(t) || t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - 2 ** (-10 * t);
}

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

export interface CounterRollOptions<T = string> {
  durationMs?: number;
  instant?: boolean;
  format?: (value: number) => T;
}

export interface CounterRollerOptions {
  autoRaf?: boolean;
  defaultDurationMs?: number;
}

export interface CounterRoller {
  roll<T = string>(
    key: string,
    from: number,
    to: number,
    onUpdate: (formatted: T, raw: number) => void,
    opts?: CounterRollOptions<T>,
  ): void;
  cancel(key: string): void;
  cancelAll(): void;
  step(dtMs: number): void;
  isActive(key: string): boolean;
  activeCount(): number;
}

interface ActiveRoll {
  elapsedMs: number;
  durationMs: number;
  from: number;
  to: number;
  format: (value: number) => unknown;
  onUpdate: (formatted: unknown, raw: number) => void;
}

const defaultFormat = (value: number): string => String(Math.round(value));

/**
 * Creates a keyed numeric counter roller using logarithmic `expoOut` easing.
 * Starting a new roll on an active key cancels the previous roll cleanly, and
 * `instant: true` snaps synchronously to `to` without queuing animation frames.
 */
export function createCounterRoller(rollerOpts: CounterRollerOptions = {}): CounterRoller {
  const defaultDurationMs = Math.max(1, rollerOpts.defaultDurationMs ?? DEFAULT_ROLL_DURATION_MS);
  const active = new Map<string, ActiveRoll>();
  const driver = rollerOpts.autoRaf
    ? createRafDriver((dtMs) => {
        step(dtMs);
        return active.size > 0;
      })
    : null;

  const step = (dtMs: number): void => {
    if (!Number.isFinite(dtMs) || dtMs <= 0 || active.size === 0) return;
    for (const [key, entry] of [...active.entries()]) {
      if (active.get(key) !== entry) continue;
      entry.elapsedMs = Math.min(entry.durationMs, entry.elapsedMs + dtMs);
      const t = entry.elapsedMs / entry.durationMs;
      const raw = t >= 1 ? entry.to : entry.from + (entry.to - entry.from) * expoOut(t);
      if (t >= 1) active.delete(key);
      entry.onUpdate(entry.format(raw), raw);
    }
    if (active.size === 0) driver?.stop();
  };

  return {
    roll<T = string>(
      key: string,
      from: number,
      to: number,
      onUpdate: (formatted: T, raw: number) => void,
      opts?: CounterRollOptions<T>,
    ): void {
      active.delete(key);
      const format = (opts?.format ?? (defaultFormat as (value: number) => T)) as (value: number) => unknown;
      const durationMs = opts?.durationMs ?? defaultDurationMs;

      if (opts?.instant === true || !Number.isFinite(durationMs) || durationMs <= 0 || from === to) {
        if (active.size === 0) driver?.stop();
        onUpdate(format(to) as T, to);
        return;
      }

      active.set(key, {
        elapsedMs: 0,
        durationMs,
        from,
        to,
        format,
        onUpdate: onUpdate as (formatted: unknown, raw: number) => void,
      });
      driver?.start();
    },

    cancel(key: string): void {
      active.delete(key);
      if (active.size === 0) driver?.stop();
    },

    cancelAll(): void {
      active.clear();
      driver?.stop();
    },

    step,

    isActive(key: string): boolean {
      return active.has(key);
    },

    activeCount(): number {
      return active.size;
    },
  };
}

export interface DenialShakeTriggerOptions {
  instant?: boolean;
  durationMs?: number;
  amplitudePx?: number;
}

export interface DenialShakeOptions {
  autoRaf?: boolean;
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
  const driver = shakeOpts.autoRaf
    ? createRafDriver((dtMs) => {
        step(dtMs);
        return active.size > 0;
      })
    : null;

  const step = (dtMs: number): void => {
    if (!Number.isFinite(dtMs) || dtMs <= 0 || active.size === 0) return;
    for (const [key, entry] of [...active.entries()]) {
      entry.elapsedMs += dtMs;
      if (entry.elapsedMs >= entry.durationMs) {
        active.delete(key);
      }
    }
    if (active.size === 0) driver?.stop();
  };

  return {
    trigger(key: string, opts?: DenialShakeTriggerOptions): void {
      active.delete(key);
      if (opts?.instant === true) {
        if (active.size === 0) driver?.stop();
        return;
      }
      const durationMs = Math.min(MAX_DENIAL_SHAKE_MS, Math.max(1, opts?.durationMs ?? baseDurationMs));
      const amplitudePx = Math.max(0, opts?.amplitudePx ?? baseAmplitudePx);
      if (amplitudePx === 0) {
        if (active.size === 0) driver?.stop();
        return;
      }
      active.set(key, {
        elapsedMs: 0,
        durationMs,
        amplitudePx,
      });
      driver?.start();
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
      if (active.size === 0) driver?.stop();
    },

    cancelAll(): void {
      active.clear();
      driver?.stop();
    },

    isActive(key: string): boolean {
      return active.has(key);
    },
  };
}

export type ToastKind = 'bark' | 'pickup' | 'levelup' | 'info' | 'warn' | 'error' | (string & {});

export interface ToastItem {
  readonly id: number;
  readonly message: string;
  readonly kind: ToastKind;
  readonly remainingMs: number;
  readonly durationMs: number;
}

export interface BoundedToastQueue {
  push(msg: string, kind: ToastKind, opts?: { durationMs?: number }): ToastItem;
  step(dtMs: number): void;
  visible(): ToastItem[];
  clear(): void;
}

interface MutableToast {
  id: number;
  message: string;
  kind: ToastKind;
  remainingMs: number;
  durationMs: number;
}

/**
 * Creates a FIFO-evicting toast queue bounded to `maxVisible` active entries.
 */
export function createBoundedToastQueue(
  maxVisible: number = SWISS_GRID_TOKENS.maxVisibleToasts,
): BoundedToastQueue {
  const limit = Number.isFinite(maxVisible) ? Math.max(0, Math.floor(maxVisible)) : 0;
  let nextId = 1;
  let items: MutableToast[] = [];

  return {
    push(msg: string, kind: ToastKind, opts?: { durationMs?: number }): ToastItem {
      const durationMs = Math.max(1, opts?.durationMs ?? DEFAULT_TOAST_DURATION_MS);
      const item: MutableToast = {
        id: nextId++,
        message: msg,
        kind,
        remainingMs: durationMs,
        durationMs,
      };
      if (limit === 0) return { ...item };
      while (items.length >= limit) {
        items.shift();
      }
      items.push(item);
      return { ...item };
    },

    step(dtMs: number): void {
      if (!Number.isFinite(dtMs) || dtMs <= 0 || items.length === 0) return;
      for (const item of items) {
        item.remainingMs -= dtMs;
      }
      items = items.filter((item) => item.remainingMs > 0);
    },

    visible(): ToastItem[] {
      return items.map((item) => ({ ...item }));
    },

    clear(): void {
      items = [];
    },
  };
}
