/**
 * Benchmark: 150-enemy distance-tiered crowd animation LOD cadence vs unthrottled baseline.
 */
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { QUALITY } from '../../src/engine/quality';
import type { Actor } from '../../src/game/view/actors/actorState';
import { createCrowdDraw } from '../../src/game/view/actors/crowdDraw';
import { FigureBatches } from '../../src/game/view/actors/figureBatches';
import { CROWD } from '../../src/game/view/actors/tuning';
import type { ViewContext } from '../../src/game/view/types';

function createBenchRig(testMode: boolean): {
  tick: () => void;
  mixerUpdates: () => number;
  dispose: () => void;
} {
  const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.5, 80);
  camera.position.set(0, 14, 14);
  camera.lookAt(0, 0, -10);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  const ctx: ViewContext = {
    renderer: {} as THREE.WebGPURenderer,
    scene: new THREE.Scene(),
    camera,
    quality: QUALITY.ultra, // crowdFull = 128
    testMode,
    reducedMotion: false,
    reduceFlashing: false,
  };

  const group = new THREE.Group();
  const batches = new FigureBatches();
  const actors = new Map<number, Actor>();
  let updates = 0;

  // 150 enemies distributed across near (30), mid (55), far (40), and off-screen (25).
  for (let i = 0; i < 150; i++) {
    let x: number;
    let z: number;
    if (i < 30) {
      x = ((i % 6) - 2.5) * 1.8;
      z = -2 - Math.floor(i / 6) * 1.8;
    } else if (i < 85) {
      const k = i - 30;
      x = ((k % 11) - 5) * 1.2;
      z = -13 - Math.floor(k / 11) * 1.5;
    } else if (i < 125) {
      const k = i - 85;
      x = ((k % 8) - 3.5) * 1.8;
      z = -23 - Math.floor(k / 8) * 1.1;
    } else {
      const k = i - 125;
      x = ((k % 5) - 2) * 2.5;
      z = 22 + Math.floor(k / 5) * 1.4;
    }

    const root = new THREE.Group();
    root.position.set(x, 0, z);
    const lean = new THREE.Group();
    root.add(lean);
    const mesh = new THREE.Mesh();
    lean.add(mesh);

    // Simulate realistic skeletal mixer cost (~20 bone quaternion slerps per update).
    const qA = new THREE.Quaternion();
    const qB = new THREE.Quaternion(0.1, 0.2, 0.3, 0.9).normalize();
    const qOut = new THREE.Quaternion();
    const rig = {
      root,
      lean,
      mesh,
      current: 'Running_A',
      speedNow: 1,
      acc: 0,
      update(dt: number) {
        updates++;
        const t = Math.min(1, dt * 6);
        for (let b = 0; b < 20; b++) qOut.slerpQuaternions(qA, qB, t);
      },
    };

    const actor = {
      ent: i + 1,
      type: 'enemy',
      role: 'foe',
      meshId: 'standin',
      rig,
      kind: 'standin',
      elite: false,
      size: 1,
      height: 1.7,
      seed: (i * 0.6180339887) % 1,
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
      frameSkip: i % CROWD.offscreenEvery,
      castingShadow: false,
      onScreen: false,
    } as unknown as Actor;
    actors.set(actor.ent, actor);
  }

  const draw = createCrowdDraw(ctx, group, actors, batches);
  let frameNo = 0;

  return {
    tick: () => {
      const f = frameNo++;
      const time = (f + 1) / 60;
      draw.runMixers({ tick: f + 1, alpha: 1, time, dt: 1 / 60, focus: { x: 0, z: 0 }, azimuth: 0 }, f);
      batches.begin();
      draw.drawFigures(time);
    },
    mixerUpdates: () => updates,
    dispose: () => batches.dispose(),
  };
}

test('150-enemy crowd animation LOD cadence stays within budget and cuts mixer work vs baseline', async ({
  bench,
}) => {
  const live = createBenchRig(false);
  const baseline = createBenchRig(true);
  try {
    // Measure exact mixer updates over 60 frames before benchmarking.
    for (let i = 0; i < 60; i++) {
      live.tick();
      baseline.tick();
    }
    const liveUpdates = live.mixerUpdates();
    const baseUpdates = baseline.mixerUpdates();
    const reductionPct = ((baseUpdates - liveUpdates) / baseUpdates) * 100;
    expect(reductionPct).toBeGreaterThan(30);

    const liveName = '150-enemy crowd LOD (live tiered cadence)';
    const baseName = '150-enemy crowd baseline (testMode unthrottled)';
    const results = await bench.compare(bench(liveName, live.tick), bench(baseName, baseline.tick));
    const liveMean = results.get(liveName)?.latency?.mean ?? Number.POSITIVE_INFINITY;
    const baseMean = results.get(baseName)?.latency?.mean ?? Number.POSITIVE_INFINITY;
    console.info('150-enemy crowd LOD bench', {
      liveMeanMs: liveMean,
      baseMeanMs: baseMean,
      liveUpdates60f: liveUpdates,
      baseUpdates60f: baseUpdates,
      reductionPct: Number(reductionPct.toFixed(1)),
    });
    expect(liveMean).toBeLessThan(2);
  } finally {
    live.dispose();
    baseline.dispose();
  }
});
