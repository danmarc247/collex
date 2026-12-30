// Scenario: Crowd animation LOD reduces mixer updates on large crowds without breaking near-actor smoothness or test determinism
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { QUALITY } from '../../../src/engine/quality';
import type { Actor } from '../../../src/game/view/actors/actorState';
import { createCrowdDraw, resolveCrowdAnimStride } from '../../../src/game/view/actors/crowdDraw';
import { FigureBatches } from '../../../src/game/view/actors/figureBatches';
import { CROWD } from '../../../src/game/view/actors/tuning';
import type { FrameInfo, ViewContext } from '../../../src/game/view/types';

function makeCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 80);
  camera.position.set(0, 14, 14);
  camera.lookAt(0, 0, -10);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

function makeViewContext(camera: THREE.PerspectiveCamera, testMode: boolean): ViewContext {
  return {
    renderer: {} as THREE.WebGPURenderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.high, // crowdFull = 72
    testMode,
    reducedMotion: false,
    reduceFlashing: false,
  };
}

function makeMockActor(
  ent: number,
  x: number,
  z: number,
  opts?: { type?: 'player' | 'enemy'; frameSkip?: number; speedNow?: number },
): { actor: Actor; mixerCalls: () => number; matrixWorldSpy: ReturnType<typeof vi.spyOn> } {
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  const lean = new THREE.Group();
  root.add(lean);
  const mesh = new THREE.Mesh();
  lean.add(mesh);

  let calls = 0;
  const rig = {
    root,
    lean,
    mesh,
    current: 'Running_A',
    speedNow: opts?.speedNow ?? 1,
    acc: 0,
    update: vi.fn(() => {
      calls++;
    }),
  };

  const matrixWorldSpy = vi.spyOn(root, 'updateMatrixWorld');

  const actor = {
    ent,
    type: opts?.type ?? 'enemy',
    role: opts?.type === 'player' ? 'hero' : 'foe',
    meshId: 'standin',
    rig,
    kind: opts?.type === 'player' ? null : 'standin',
    elite: false,
    size: 1,
    height: 1.7,
    seed: (ent * 0.6180339887) % 1,
    weaponKey: '',
    weapon: null,
    ornament: null,
    kit: null,
    ailments: 0,
    flashT0: -10,
    flinchT0: -10,
    mem: {} as Actor['mem'],
    windup: 0,
    dodgeAngle: 0,
    corpse: false,
    deathStep: -1,
    deathTilt: 0,
    deathFlash: -1,
    deathFinished: false,
    seen: 0,
    dist2: x * x + z * z,
    x,
    z,
    cast: null,
    frameSkip: opts?.frameSkip ?? ent % CROWD.offscreenEvery,
    castingShadow: false,
    onScreen: false,
  } as unknown as Actor;

  return { actor, mixerCalls: () => calls, matrixWorldSpy };
}

describe('Distance-tiered crowd animation LOD', () => {
  test('resolveCrowdAnimStride returns exact strides across all 4 distance rings and preserves testMode', () => {
    const mid2 = CROWD.midDistance * CROWD.midDistance;
    const far2 = CROWD.farDistance * CROWD.farDistance;

    // Ring 1: Near on-screen within budget -> 1 (60 Hz)
    expect(resolveCrowdAnimStride(0, true, true, false)).toBe(1);
    expect(resolveCrowdAnimStride(mid2, true, true, false)).toBe(1);

    // Ring 2: Mid-range on-screen within budget -> CROWD.midEvery (2, 30 Hz)
    expect(resolveCrowdAnimStride(mid2 + 0.01, true, true, false)).toBe(CROWD.midEvery);
    expect(resolveCrowdAnimStride(far2, true, true, false)).toBe(CROWD.midEvery);

    // Ring 3: Far on-screen (beyond farDistance or beyond crowdFull budget) -> CROWD.farEvery (3, 20 Hz)
    expect(resolveCrowdAnimStride(far2 + 0.01, true, true, false)).toBe(CROWD.farEvery);
    expect(resolveCrowdAnimStride(4 * 4, true, false, false)).toBe(CROWD.farEvery);

    // Ring 4: Off-screen -> CROWD.offscreenEvery (6, 10 Hz)
    expect(resolveCrowdAnimStride(4 * 4, false, true, false)).toBe(CROWD.offscreenEvery);
    expect(resolveCrowdAnimStride(far2 + 10, false, false, false)).toBe(CROWD.offscreenEvery);

    // testMode: 100% deterministic legacy cadence (no mid/far throttling within budget)
    expect(resolveCrowdAnimStride(mid2 + 10, true, true, true)).toBe(1);
    expect(resolveCrowdAnimStride(far2 + 10, true, true, true)).toBe(1);
    expect(resolveCrowdAnimStride(far2 + 10, true, false, true)).toBe(CROWD.midEvery);
    expect(resolveCrowdAnimStride(4 * 4, false, true, true)).toBe(CROWD.offscreenEvery);
  });

  test('off-screen actors skip cosmetic flash, lean, and hit-squash writes', () => {
    const camera = makeCamera();
    const ctx = makeViewContext(camera, false);
    const group = new THREE.Group();
    const batches = new FigureBatches();
    // Place actor far behind the camera (z = 26 -> off-screen, dist < hideDistance=30).
    const off = makeMockActor(1, 0, 26, { frameSkip: 0 });
    off.actor.flashT0 = 1.0;
    off.actor.flinchT0 = 1.0;
    off.actor.rig.mesh.userData.flash = -1;
    off.actor.rig.lean.rotation.set(0.123, 0, 0.456);
    off.actor.rig.root.scale.set(1, 1, 1);

    const actors = new Map<number, Actor>([[1, off.actor]]);
    const draw = createCrowdDraw(ctx, group, actors, batches);
    const frame: FrameInfo = { tick: 1, alpha: 1, time: 1.02, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 };

    // frameNo = 6 -> (6 + 0) % 6 === 0, so mixer runs, yet cosmetic writes must still be skipped off-screen.
    draw.runMixers(frame, 6);
    expect(off.actor.onScreen).toBe(false);
    expect(off.mixerCalls()).toBe(1);
    expect(off.actor.rig.mesh.userData.flash).toBe(-1);
    expect(off.actor.rig.lean.rotation.x).toBeCloseTo(0.123, 6);
    expect(off.actor.rig.lean.rotation.z).toBeCloseTo(0.456, 6);
    expect(off.actor.rig.root.userData.squashing).toBeUndefined();

    batches.dispose();
  });

  // Scenario: Normal hit
  // Scenario: A reacting enemy keeps its size
  test('A reacting enemy keeps its size', () => {
    const camera = makeCamera();
    const batches = new FigureBatches();
    const plain = makeMockActor(1, -1, 0, { frameSkip: 0 });
    const reacting = makeMockActor(2, 1, 0, { frameSkip: 0 });
    for (const { actor } of [plain, reacting]) actor.flinchT0 = 1;
    reacting.actor.reactions = { urgent: false } as Actor['reactions'];
    const actors = new Map<number, Actor>([plain, reacting].map(({ actor }) => [actor.ent, actor]));
    const draw = createCrowdDraw(makeViewContext(camera, false), new THREE.Group(), actors, batches);
    const at = (time: number): FrameInfo => ({
      tick: 1,
      alpha: 1,
      time,
      dt: 1 / 60,
      focus: { x: 0, z: 0 },
      azimuth: 0,
    });
    const size = (of: typeof plain) => of.actor.rig.root.scale;
    draw.runMixers(at(1), 6);
    expect(size(plain).x / size(plain).y).toBeCloseTo(1.11 / 0.901, 3);
    expect(size(reacting).x).toBe(1);
    expect(size(reacting).y).toBe(1);
    expect(reacting.actor.rig.lean.rotation.x).toBe(0);
    batches.dispose();
  });

  test('drawFigures skips redundant updateMatrixWorld for stationary actors on skipped mixer frames', () => {
    const camera = makeCamera();
    const ctx = makeViewContext(camera, false);
    const group = new THREE.Group();
    const batches = new FigureBatches();

    // Place stationary enemy in mid-range on-screen (x = 0, z = -22 -> dist = 22, stride = 2).
    const mid = makeMockActor(2, 0, -22, { frameSkip: 0 });
    const actors = new Map<number, Actor>([[2, mid.actor]]);
    const draw = createCrowdDraw(ctx, group, actors, batches);

    // Frame 0: mixer runs (0 % 2 === 0) -> drawFigures updates matrix world once.
    draw.runMixers({ tick: 1, alpha: 1, time: 0.016, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 }, 0);
    expect(mid.actor.onScreen).toBe(true);
    expect(mid.actor.rig.acc).toBe(0);
    batches.begin();
    draw.drawFigures(0.016);
    expect(mid.matrixWorldSpy).toHaveBeenCalledTimes(1);

    // Frame 1: mixer skipped (1 % 2 !== 0, acc > 0) and transform unchanged -> zero updateMatrixWorld calls.
    draw.runMixers({ tick: 2, alpha: 1, time: 0.032, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 }, 1);
    expect(mid.actor.rig.acc).toBeGreaterThan(0);
    batches.begin();
    draw.drawFigures(0.032);
    expect(mid.matrixWorldSpy).toHaveBeenCalledTimes(1);

    batches.dispose();
  });

  test('100-actor crowd over 60 frames significantly reduces mixer updates while keeping near actors at 60 Hz and testMode unthrottled', () => {
    const camera = makeCamera();

    const buildCrowd = () => {
      const actors = new Map<number, Actor>();
      const nearCounters: (() => number)[] = [];
      const midCounters: (() => number)[] = [];
      const farCounters: (() => number)[] = [];
      const allCounters: (() => number)[] = [];

      // 20 near on-screen (dist 3..10m, z in [-8, 2])
      for (let i = 0; i < 20; i++) {
        const x = ((i % 5) - 2) * 2;
        const z = -2 - Math.floor(i / 5) * 2;
        const m = makeMockActor(i + 1, x, z, { frameSkip: i % CROWD.offscreenEvery });
        actors.set(m.actor.ent, m.actor);
        nearCounters.push(m.mixerCalls);
        allCounters.push(m.mixerCalls);
      }
      // 40 mid-range on-screen (dist 19..26m, visible along -Z)
      for (let i = 0; i < 40; i++) {
        const x = ((i % 8) - 3.5) * 1.4;
        const z = -19 - Math.floor(i / 8) * 1.5;
        const m = makeMockActor(21 + i, x, z, { frameSkip: i % CROWD.offscreenEvery });
        actors.set(m.actor.ent, m.actor);
        midCounters.push(m.mixerCalls);
        allCounters.push(m.mixerCalls);
      }
      // 25 far on-screen (dist 29..36m, visible along -Z)
      for (let i = 0; i < 25; i++) {
        const x = ((i % 5) - 2) * 2.5;
        const z = -29 - Math.floor(i / 5) * 1.5;
        const m = makeMockActor(61 + i, x, z, { frameSkip: i % CROWD.offscreenEvery });
        actors.set(m.actor.ent, m.actor);
        farCounters.push(m.mixerCalls);
        allCounters.push(m.mixerCalls);
      }
      // 15 off-screen (behind camera, z = 22..27)
      for (let i = 0; i < 15; i++) {
        const x = ((i % 5) - 2) * 2;
        const z = 22 + Math.floor(i / 5) * 2;
        const m = makeMockActor(86 + i, x, z, { frameSkip: i % CROWD.offscreenEvery });
        actors.set(m.actor.ent, m.actor);
        allCounters.push(m.mixerCalls);
      }

      return { actors, nearCounters, midCounters, farCounters, allCounters };
    };

    const run60 = (testMode: boolean) => {
      const crowd = buildCrowd();
      const ctx = makeViewContext(camera, testMode);
      const group = new THREE.Group();
      const batches = new FigureBatches();
      const draw = createCrowdDraw(ctx, group, crowd.actors, batches);
      for (let f = 0; f < 60; f++) {
        draw.runMixers(
          { tick: f + 1, alpha: 1, time: (f + 1) / 60, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 },
          f,
        );
      }
      batches.dispose();
      const sum = (fns: (() => number)[]) => fns.reduce((acc, fn) => acc + fn(), 0);
      return {
        near: sum(crowd.nearCounters),
        mid: sum(crowd.midCounters),
        far: sum(crowd.farCounters),
        total: sum(crowd.allCounters),
      };
    };

    const live = run60(false);
    const deterministic = run60(true);

    // Near on-screen actors stay at full 60 Hz in both live and testMode (20 * 60 = 1200).
    expect(live.near).toBe(20 * 60);
    expect(deterministic.near).toBe(20 * 60);

    // Mid-range on-screen actors run at 30 Hz in live mode (40 * 30 = 1200) vs 60 Hz in testMode (40 * 60 = 2400).
    expect(live.mid).toBe(40 * 30);
    expect(deterministic.mid).toBe(40 * 60);

    // Far on-screen actors run at 20 Hz in live mode (25 * 20 = 500).
    expect(live.far).toBe(25 * 20);

    // Overall mixer update reduction across 100 actors over 60 frames is substantial (> 30% vs testMode).
    const reductionPct = ((deterministic.total - live.total) / deterministic.total) * 100;
    expect(reductionPct).toBeGreaterThan(30);
  });
});
