/** How full the loading circle is, and which glitches it shows (openspec/changes/loading-circle). */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ORBITAL_GLITCH_PROFILES } from '../../../src/engine/orbitalGlitchVariants';
import {
  createCirclePainter,
  GLITCH_SECONDS,
  glitchAt,
} from '../../../src/game/overlays/loadingCircle/paint';
import { BOOT_STEPS, TRAVEL_STEPS } from '../../../src/game/overlays/loadingCircle/plans';
import {
  createLoadProgress,
  type LoadProgress,
  rememberedSteps,
  rememberTimes,
} from '../../../src/game/overlays/loadingCircle/progress';
import { runCircle } from '../../../src/game/overlays/loadingCircle/run';

const FRAME = 1 / 60;
const run = (p: LoadProgress, seconds: number): number[] =>
  Array.from({ length: Math.round(seconds / FRAME) }, () => p.advance(FRAME));
const largestStep = (values: readonly number[]) =>
  Math.max(...values.map((v, i) => v - (values[i - 1] ?? values[0] ?? 0)));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('progress', () => {
  test('a prepared place opens within 650 ms even from zero, without skipping numbers', () => {
    const p = createLoadProgress(TRAVEL_STEPS);
    p.finish();
    const seen = [0, ...run(p, 0.65)];
    expect(largestStep(seen)).toBeLessThan(3);
    expect(p.full).toBe(true);
  });

  // Scenario: No jumps
  test.each([
    ['usual times', 1],
    ['four times as fast', 0.25],
    ['three times as slow', 3],
  ])('the number passes every tenth and never leaps: %s', (_name, pace) => {
    const p = createLoadProgress(TRAVEL_STEPS);
    const seen: number[] = [];
    for (const step of TRAVEL_STEPS) {
      p.begin(step.id);
      seen.push(...run(p, (step.ms / 1000) * pace));
    }
    p.finish();
    seen.push(...run(p, 1.2));
    expect(p.full).toBe(true);
    expect(largestStep(seen)).toBeLessThan(3);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1] ?? 0);
    for (let ten = 10; ten < 100; ten += 10) expect(seen.some((v) => v >= ten && v < ten + 10)).toBe(true);
  });

  // Scenario: Work takes longer
  test('a step that takes long never claims the next one, and still moves', () => {
    const p = createLoadProgress(TRAVEL_STEPS);
    p.begin('build');
    const total = TRAVEL_STEPS.reduce((sum, s) => sum + s.ms, 0);
    const end = ((TRAVEL_STEPS[0].ms + TRAVEL_STEPS[1].ms) / total) * 100;
    const before = run(p, 3).at(-1) ?? 0;
    const after = run(p, 1).at(-1) ?? 0;
    expect(after).toBeGreaterThan(before);
    expect(run(p, 60).at(-1)).toBeLessThanOrEqual(end);
  });

  test('counted work decides over the clock', () => {
    const p = createLoadProgress(BOOT_STEPS);
    p.begin('files');
    p.part(0);
    const waiting = run(p, 30).at(-1) ?? 0;
    p.part(1);
    expect(run(p, 2).at(-1)).toBeGreaterThan(waiting + 5);
  });

  test('a step cannot take the number back', () => {
    const p = createLoadProgress(TRAVEL_STEPS);
    p.begin('shaders');
    const high = run(p, 2).at(-1) ?? 0;
    p.begin('place');
    p.begin('unknown');
    expect(run(p, 0.1).at(-1)).toBeGreaterThanOrEqual(high);
  });

  test('the times of the last load are used, damaged ones are not', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
    });
    rememberTimes('travel', { build: 900, shaders: Number.NaN });
    const steps = rememberedSteps('travel', TRAVEL_STEPS);
    expect(steps.find((s) => s.id === 'build')?.ms).toBe(900);
    expect(steps.find((s) => s.id === 'shaders')?.ms).toBe(2500);
    store.set('collex:load-times:travel', '{broken');
    expect(rememberedSteps('travel', TRAVEL_STEPS)).toEqual(TRAVEL_STEPS);
  });
});

describe('glitches', () => {
  // Scenario: Glitches take turns
  test('one follows the other, neighbours differ, and every kind has its turn', () => {
    const row = [glitchAt(7, 0)];
    for (let i = 1; i < 64; i++) row.push(glitchAt(7, i, row.at(-1)?.id));
    for (let i = 1; i < row.length; i++) expect(row[i]?.id).not.toBe(row[i - 1]?.id);
    expect(new Set(row.map((v) => v.glitchProfile))).toEqual(new Set(ORBITAL_GLITCH_PROFILES));
    expect(new Set(row.slice(0, 5).map((v) => v.glitchProfile)).size).toBeGreaterThan(2);
  });

  // Scenario: Calm circle
  test('Calm loader with Reduce flashing the picture is never torn', () => {
    for (const calm of [true, false]) {
      let copies = 0;
      let boxes = 0;
      const ctx = new Proxy({} as Record<string, unknown>, {
        get: (target, key) =>
          key === 'drawImage'
            ? () => copies++
            : key === 'fillRect'
              ? () => boxes++
              : (target[String(key)] ?? (() => {})),
      }) as unknown as CanvasRenderingContext2D;
      const painter = createCirclePainter(ctx, () => ({ seed: 7, calm, still: false }));
      let frames = 0;
      for (let time = 0; time < GLITCH_SECONDS * 14; time += 0.05, frames++)
        painter.draw(640, 360, { time, percent: 40, open: 0 });
      expect(copies).toBe(0);
      // The calm drawing only fills the black background.
      if (calm) expect(boxes).toBe(frames);
      else expect(boxes).toBeGreaterThan(frames);
    }
  });
});

test('successive journeys draw distinct paths and reduced motion holds the drawing still', () => {
  function lines(seed: number, time: number, still: boolean) {
    const points: number[][] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (target, key) =>
        key === 'lineTo' ? (...xy: number[]) => points.push(xy) : (target[String(key)] ?? (() => {})),
    }) as unknown as CanvasRenderingContext2D;
    const painter = createCirclePainter(ctx, () => ({ seed, calm: true, still, holdAtFull: true }));
    painter.draw(720, 480, { time, percent: 40, open: 0 });
    return points;
  }
  const paths = [1, 2, 3].map((i) => lines(i * 7919, 1, false));
  expect(new Set(paths.map((p) => JSON.stringify(p))).size).toBe(3);
  expect(lines(7919, 0, true)).toEqual(lines(7919, 9, true));
});

// Scenario: Travel circle keeps animating at 100
test('holdAtFull emits full once and keeps painting until stop', () => {
  vi.useFakeTimers();
  let nextId = 1;
  vi.stubGlobal('requestAnimationFrame', () => nextId++);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  let draws = 0;
  const ctx = new Proxy({ canvas: { width: 640, height: 360 }, globalAlpha: 1 } as Record<string, unknown>, {
    get: (target, key) => (key === 'fillRect' ? () => draws++ : (target[String(key)] ?? (() => {}))),
  }) as unknown as CanvasRenderingContext2D;
  const events: (string | number)[] = [];
  const order = runCircle(ctx, { seed: 7, calm: true, still: false, holdAtFull: true }, TRAVEL_STEPS, (e) =>
    events.push(e),
  );
  try {
    order({ type: 'finish' });
    vi.advanceTimersByTime(1200);
    expect(events.filter((e) => e === 'full')).toHaveLength(1);
    expect(events).not.toContain('gone');
    const drawsAtFull = draws;

    vi.advanceTimersByTime(500);
    expect(draws).toBeGreaterThan(drawsAtFull + 10);
    expect(events.filter((e) => e === 'full')).toHaveLength(1);
    expect(events).not.toContain('gone');

    order({ type: 'stop' });
    const drawsAtStop = draws;
    vi.advanceTimersByTime(500);
    expect(draws).toBe(drawsAtStop);
  } finally {
    order({ type: 'stop' });
  }
});
