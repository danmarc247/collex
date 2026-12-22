import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  addTrauma,
  CAMERA_TRAUMA_DEFAULT_MAX_OFFSET_M,
  CAMERA_TRAUMA_DEFAULT_SMOOTH_TIME_S,
  CAMERA_TRAUMA_MAX_SMOOTH_TIME_S,
  CAMERA_TRAUMA_MIN_SMOOTH_TIME_S,
  type CombatActionKind,
  consumeHitstopFrame,
  createCameraTrauma,
  createHitstopState,
  type HitstopKind,
  isHitstopActive,
  MAX_ACTION_LATENCY_FRAMES,
  MIN_ACTION_CHANNELS,
  resolveActionFeedback,
  setHitstopReducedMotion,
  stepCameraTrauma,
  triggerHitstop,
} from '../../../src/engine/combatFeel';

const ALL_ACTIONS: readonly CombatActionKind[] = [
  'attack',
  'crit',
  'dodge',
  'skill',
  'stim',
  'parry',
  'stagger_break',
];

describe('combatFeel module purity', () => {
  test('contains zero three imports, zero DOM references, and zero Math.random calls', () => {
    const srcPath = join(import.meta.dirname, '../../../src/engine/combatFeel.ts');
    const source = readFileSync(srcPath, 'utf8');
    expect(source).not.toMatch(/from\s+['"]three(\/|['"])/);
    expect(source).not.toMatch(/\bMath\.random\s*\(/);
    expect(source).not.toMatch(/\b(document|window|navigator)\./);
  });
});

describe('resolveActionFeedback (Two-Channel Action Response Dispatcher)', () => {
  test.each(ALL_ACTIONS)('dispatches >= 2 distinct channels within <= 2 frames for %s', (actionKind) => {
    const dispatch = resolveActionFeedback(actionKind);
    expect(dispatch.actionKind).toBe(actionKind);
    expect(dispatch.channels.length).toBeGreaterThanOrEqual(MIN_ACTION_CHANNELS);
    expect(new Set(dispatch.channels).size).toBe(dispatch.channels.length);
    expect(dispatch.cues.length).toBe(dispatch.channels.length);
    expect(dispatch.latencyFrames).toBeLessThanOrEqual(MAX_ACTION_LATENCY_FRAMES);
    expect(dispatch.latencyFrames).toBeGreaterThanOrEqual(0);
    for (const cue of dispatch.cues) {
      expect(cue.latencyFrames).toBeLessThanOrEqual(MAX_ACTION_LATENCY_FRAMES);
      expect(cue.latencyFrames).toBeGreaterThanOrEqual(0);
    }
  });

  test('melee strike connecting with enemy hitbox triggers foley and pooled particles within <= 2 frames', () => {
    const dispatch = resolveActionFeedback('attack', { hitConnected: true });
    expect(dispatch.channels).toContain('foley');
    expect(dispatch.channels).toContain('particles');
    expect(dispatch.channels).toContain('animation');
    expect(dispatch.latencyFrames).toBeLessThanOrEqual(2);
    expect(dispatch.hitstopKind).toBe('light_melee');
    expect(dispatch.cameraTrauma).toBeGreaterThan(0);
  });

  test('dodge-cancel triggers animation blend and dust particle burst within <= 2 frames', () => {
    const dispatch = resolveActionFeedback('dodge');
    expect(dispatch.channels).toContain('animation');
    expect(dispatch.channels).toContain('particles');
    const animCue = dispatch.cues.find((c) => c.channel === 'animation');
    const particleCue = dispatch.cues.find((c) => c.channel === 'particles');
    expect(animCue?.cue).toBe('dodge_dash_blend');
    expect(particleCue?.cue).toBe('dust_burst');
    expect(dispatch.latencyFrames).toBeLessThanOrEqual(2);
  });

  test('whiffed attack still satisfies >= 2 distinct channels without hitstop or camera trauma', () => {
    const dispatch = resolveActionFeedback('attack', { hitConnected: false });
    expect(dispatch.channels.length).toBeGreaterThanOrEqual(2);
    expect(new Set(dispatch.channels).size).toBe(dispatch.channels.length);
    expect(dispatch.hitstopKind).toBeNull();
    expect(dispatch.cameraTrauma).toBe(0);
  });

  test('clamps requested latencyFrames into [0, 2]', () => {
    expect(resolveActionFeedback('skill', { latencyFrames: 5 }).latencyFrames).toBe(2);
    expect(resolveActionFeedback('skill', { latencyFrames: -3 }).latencyFrames).toBe(0);
    expect(resolveActionFeedback('skill', { latencyFrames: Number.NaN }).latencyFrames).toBe(0);
    expect(resolveActionFeedback('skill', { latencyFrames: 1 }).latencyFrames).toBe(1);
  });

  test.each(ALL_ACTIONS)(
    'under reducedMotion, %s suppresses camera channel and hitstop while keeping >= 2 active channels',
    (actionKind) => {
      const dispatch = resolveActionFeedback(actionKind, { reducedMotion: true });
      expect(dispatch.reducedMotion).toBe(true);
      expect(dispatch.channels).not.toContain('camera');
      expect(dispatch.channels.length).toBeGreaterThanOrEqual(MIN_ACTION_CHANNELS);
      expect(new Set(dispatch.channels).size).toBe(dispatch.channels.length);
      expect(dispatch.cameraTrauma).toBe(0);
      expect(dispatch.hitstopKind).toBeNull();
    },
  );
});

describe('Deterministic Hitstop Controller', () => {
  test.each<[HitstopKind, number]>([
    ['light_melee', 2],
    ['heavy_melee', 2],
    ['parry', 2],
    ['crit', 3],
    ['stagger_break', 4],
  ])('triggerHitstop(%s) applies %i render pause frames', (kind, expectedFrames) => {
    const state = createHitstopState();
    const requested = triggerHitstop(state, kind);
    expect(requested).toBe(expectedFrames);
    expect(state.remainingFrames).toBe(expectedFrames);
    expect(isHitstopActive(state)).toBe(true);

    let pausedCount = 0;
    while (consumeHitstopFrame(state)) {
      pausedCount += 1;
    }
    expect(pausedCount).toBe(expectedFrames);
    expect(state.remainingFrames).toBe(0);
    expect(state.totalPausedFrames).toBe(expectedFrames);
    expect(isHitstopActive(state)).toBe(false);
    expect(consumeHitstopFrame(state)).toBe(false);
  });

  test('combines multiple triggers in the same frame by maximum', () => {
    const state = createHitstopState();
    triggerHitstop(state, 'crit');
    expect(state.remainingFrames).toBe(3);

    triggerHitstop(state, 'light_melee');
    expect(state.remainingFrames).toBe(3);

    triggerHitstop(state, 'stagger_break');
    expect(state.remainingFrames).toBe(4);
  });

  test('returns 0 and never pauses when reducedMotion is active', () => {
    const state = createHitstopState({ reducedMotion: true });
    expect(triggerHitstop(state, 'crit')).toBe(0);
    expect(state.remainingFrames).toBe(0);
    expect(consumeHitstopFrame(state)).toBe(false);
    expect(state.totalPausedFrames).toBe(0);

    const activeState = createHitstopState();
    triggerHitstop(activeState, 'stagger_break');
    setHitstopReducedMotion(activeState, true);
    expect(activeState.remainingFrames).toBe(0);
    expect(consumeHitstopFrame(activeState)).toBe(false);
  });

  test('preserves exact fixed-step simulation determinism across render pauses', () => {
    const runSim = (withHitstop: boolean) => {
      const hitstop = createHitstopState();
      let simTick = 0;
      let accumulator = 0;
      let pos = 0;
      const fixedStep = 1 / 60;
      const renderDt = 1 / 60;
      let renderFrames = 0;

      while (simTick < 20 && renderFrames < 40) {
        renderFrames += 1;
        if (withHitstop && simTick === 5 && hitstop.totalPausedFrames === 0) {
          triggerHitstop(hitstop, 'crit');
        }
        if (withHitstop && consumeHitstopFrame(hitstop)) {
          // Render-only pause: accumulator and simulation tick must not advance or mutate.
          continue;
        }
        accumulator += renderDt;
        while (accumulator >= fixedStep) {
          simTick += 1;
          pos += simTick * 0.5;
          accumulator -= fixedStep;
        }
      }
      return { simTick, pos, accumulator, paused: hitstop.totalPausedFrames };
    };

    const baseline = runSim(false);
    const paused = runSim(true);
    expect(paused.paused).toBe(3);
    expect(paused.simTick).toBe(baseline.simTick);
    expect(paused.pos).toBe(baseline.pos);
    expect(paused.accumulator).toBe(baseline.accumulator);
  });
});

describe('Critically Damped Camera Trauma', () => {
  test('clamps smoothTime within [0.08, 0.2] s', () => {
    expect(createCameraTrauma().smoothTime).toBe(CAMERA_TRAUMA_DEFAULT_SMOOTH_TIME_S);
    expect(createCameraTrauma({ smoothTime: 0.01 }).smoothTime).toBe(CAMERA_TRAUMA_MIN_SMOOTH_TIME_S);
    expect(createCameraTrauma({ smoothTime: 1.5 }).smoothTime).toBe(CAMERA_TRAUMA_MAX_SMOOTH_TIME_S);
    expect(createCameraTrauma({ smoothTime: 0.15 }).smoothTime).toBe(0.15);
  });

  test('applies normalized directional kick bounded by maxOffsetMetres', () => {
    const trauma = createCameraTrauma();
    addTrauma(trauma, 0.8, 3, 4);

    // 3-4-5 triangle -> x/z ratio is 0.75
    expect(trauma.offsetX).toBeGreaterThan(0);
    expect(trauma.offsetZ).toBeGreaterThan(0);
    expect(trauma.offsetX / trauma.offsetZ).toBeCloseTo(3 / 4, 6);

    // Repeated heavy hits stay capped within maxOffsetMetres
    for (let i = 0; i < 5; i++) {
      addTrauma(trauma, 1.0, 1, 0);
    }
    expect(Math.hypot(trauma.offsetX, trauma.offsetZ)).toBeLessThanOrEqual(
      CAMERA_TRAUMA_DEFAULT_MAX_OFFSET_M + 1e-9,
    );
  });

  test('decays monotonically with critically damped spring (zero overshoot) and settles to zero', () => {
    const trauma = createCameraTrauma({ smoothTime: 0.12 });
    addTrauma(trauma, 1.0, 1, 0);

    let prevX = trauma.offsetX;
    expect(prevX).toBeGreaterThan(0);

    for (let i = 0; i < 60; i++) {
      const sample = stepCameraTrauma(trauma, 1 / 60, false);
      expect(sample.x).toBeGreaterThanOrEqual(0); // Never overshoots negative
      expect(sample.x).toBeLessThanOrEqual(prevX); // Strictly non-increasing
      expect(sample.z).toBe(0);
      prevX = sample.x;
    }

    // After 1 second (> 8 * smoothTime), spring and trauma have fully settled to zero
    expect(trauma.offsetX).toBe(0);
    expect(trauma.offsetZ).toBe(0);
    expect(trauma.trauma).toBe(0);
  });

  test('closed-form critically damped integration is frame-rate invariant', () => {
    const sixtyHz = createCameraTrauma({ smoothTime: 0.12 });
    const oneTwentyHz = createCameraTrauma({ smoothTime: 0.12 });
    const singleStep = createCameraTrauma({ smoothTime: 0.12 });

    addTrauma(sixtyHz, 0.75, 1, -1);
    addTrauma(oneTwentyHz, 0.75, 1, -1);
    addTrauma(singleStep, 0.75, 1, -1);

    for (let i = 0; i < 6; i++) stepCameraTrauma(sixtyHz, 1 / 60, false);
    for (let i = 0; i < 12; i++) stepCameraTrauma(oneTwentyHz, 1 / 120, false);
    const sSingle = stepCameraTrauma(singleStep, 0.1, false);

    expect(sixtyHz.offsetX).toBeCloseTo(sSingle.x, 10);
    expect(sixtyHz.offsetZ).toBeCloseTo(sSingle.z, 10);
    expect(oneTwentyHz.offsetX).toBeCloseTo(sSingle.x, 10);
    expect(oneTwentyHz.offsetZ).toBeCloseTo(sSingle.z, 10);
  });

  test('keeps camera translation strictly zero under reducedMotion without kick or oscillation', () => {
    const trauma = createCameraTrauma({ reducedMotion: true });
    addTrauma(trauma, 1.0, 1, -1);
    expect(Object.is(trauma.offsetX, 0)).toBe(true);
    expect(Object.is(trauma.offsetZ, 0)).toBe(true);
    expect(trauma.trauma).toBe(0);

    for (let i = 0; i < 10; i++) {
      const sample = stepCameraTrauma(trauma, 1 / 60, true);
      expect(Object.is(sample.x, 0)).toBe(true);
      expect(Object.is(sample.z, 0)).toBe(true);
      expect(sample.trauma).toBe(0);
    }

    // Toggling reducedMotion on mid-flight immediately clears active offset and velocity
    const dynamic = createCameraTrauma();
    addTrauma(dynamic, 0.9, -1, 0.5);
    expect(dynamic.offsetX).toBeLessThan(0);
    const cleared = stepCameraTrauma(dynamic, 1 / 60, true);
    expect(Object.is(cleared.x, 0)).toBe(true);
    expect(Object.is(cleared.z, 0)).toBe(true);
    expect(cleared.trauma).toBe(0);

    // Subsequent step with reducedMotion off remains zero (no leftover spring velocity)
    const after = stepCameraTrauma(dynamic, 1 / 60, false);
    expect(Object.is(after.x, 0)).toBe(true);
    expect(Object.is(after.z, 0)).toBe(true);
  });

  test('handles invalid inputs and supports zero-allocation sample reuse', () => {
    const trauma = createCameraTrauma();
    addTrauma(trauma, -0.5, 1, 0);
    addTrauma(trauma, Number.NaN, 1, 0);
    addTrauma(trauma, 0.5, 0, 0);
    expect(trauma.offsetX).toBe(0);
    expect(trauma.offsetZ).toBe(0);

    addTrauma(trauma, 0.6, 1, 0);
    const reused = { x: 0, z: 0, trauma: 0 };
    const returned = stepCameraTrauma(trauma, 1 / 60, false, reused);
    expect(returned).toBe(reused);
    expect(reused.x).toBeGreaterThan(0);
    expect(Object.is(reused.z, 0)).toBe(true);
  });
});
