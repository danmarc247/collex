/**
 * Finale Silence beat 480 visual contract under WebGL 2 (`openspec/specs/finale-stage/spec.md`
 * "Silence beats"): glass-flat water, hovering paint decals sourced solely from `PaintLayer.texture`,
 * zero draw-call regression before beat 480, calm reduced-motion hover, and clean disposal.
 */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { applyLook, createPipeline } from '../../src/engine/look';
import { QUALITY } from '../../src/engine/quality';
import { createCameraRig } from '../../src/game/camera';
import { FINALE_SILENCE_LEAD_STEPS, prepareFinaleSilenceReview } from '../../src/game/game/reviewScenes';
import { createLevelView } from '../../src/game/view/level';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import { debugTravel } from '../../src/sim/debugTravel';
import { FINALE_CHAIR } from '../../src/sim/level/wetRoomFinale';
import { step } from '../../src/sim/step';
import { FINALE, finaleSilence } from '../../src/sim/systems';
import { noActions } from '../../src/sim/world/actions';
import { Paint, type SimEvent } from '../../src/sim/world/events';

const W = 480;
const H = 270;
const FLOODED_FOCUS = { x: FINALE_CHAIR.x, z: FINALE_CHAIR.z + 6 };

let renderer: THREE.WebGPURenderer;
beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.info.autoReset = false;
  renderer.setSize(W, H);
  applyLook(renderer);
});
afterAll(() => renderer.dispose());

function makeFloodedSplats(): SimEvent[] {
  return [
    {
      type: 'splat',
      x: FLOODED_FOCUS.x - 1.6,
      z: FLOODED_FOCUS.z - 0.8,
      radius: 2.3,
      paint: Paint.CRIMSON,
      angle: 0.4,
      streak: 2.6,
      kill: true,
    },
    {
      type: 'splat',
      x: FLOODED_FOCUS.x + 1.5,
      z: FLOODED_FOCUS.z + 0.6,
      radius: 2.4,
      paint: Paint.CYAN,
      angle: 2.1,
      streak: 2.8,
      kill: true,
    },
    {
      type: 'splat',
      x: FLOODED_FOCUS.x,
      z: FLOODED_FOCUS.z - 2.1,
      radius: 2.0,
      paint: Paint.AMBER,
      angle: 1.2,
      streak: 2.2,
      kill: true,
    },
  ];
}

async function openFinale(options: { testMode?: boolean; reducedMotion?: boolean } = {}) {
  const { testMode = true, reducedMotion = false } = options;
  const sim = createSim({ scene: 'stacks', seed: 7, skipPrologue: true }) as SimInternal;
  prepareFinaleSilenceReview(sim);
  const scene = new THREE.Scene();
  const rig = createCameraRig(W / H, { testMode: true });
  const quality = { ...QUALITY.mid, rainStreaks: 0 };
  const ctx = { scene, renderer, quality, camera: rig.camera, testMode, reducedMotion };
  const pipeline = createPipeline(renderer, scene, rig.camera, quality);
  const level = createLevelView(ctx, sim);
  await level.ready;

  const paintEvents = makeFloodedSplats();
  const frameAt = (time: number, dt = 1 / 60) => ({
    focus: FLOODED_FOCUS,
    alpha: 1,
    time,
    tick: 1,
    dt,
    azimuth: rig.azimuth,
  });
  rig.snap(FLOODED_FOCUS.x, FLOODED_FOCUS.z);
  rig.update(FLOODED_FOCUS, null, 1 / 60, 1);
  // Paint splats onto the flooded chamber floor and let the light pool settle.
  level.update(sim, paintEvents, frameAt(10));
  for (let i = 0; i < 20; i++) level.update(sim, [], frameAt(10, 1));

  const renderFrame = async (time = 10, dt = 1 / 60) => {
    level.update(sim, [], frameAt(time, dt));
    await new Promise(requestAnimationFrame);
    renderer.info.reset();
    pipeline.render();
    const calls = renderer.info.render.drawCalls;
    const copy = document.createElement('canvas');
    copy.width = W;
    copy.height = H;
    const g = copy.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(renderer.domElement, 0, 0, W, H);
    return { data: g.getImageData(0, 0, W, H).data, calls };
  };

  return {
    sim,
    scene,
    level,
    hoverMesh: scene.getObjectByName('finale-hover-paint') as THREE.Mesh | undefined,
    renderFrame,
    close() {
      level.dispose();
      rig.dispose();
      destroySim(sim);
    },
  };
}

test('Silence step 480 activates still water and hovering paint with visible pixel diff and zero pre-480 draw-call cost', async () => {
  const view = await openFinale();
  try {
    const hoverMesh = view.hoverMesh;
    expect(hoverMesh).toBeInstanceOf(THREE.Mesh);
    if (!hoverMesh) return;
    expect(hoverMesh.visible).toBe(false);
    expect(view.level.uniforms.waterStill.value).toBe(0);
    expect(view.level.uniforms.paintHover.value).toBe(0);

    // Advance to Silence step 479 (1 step before waterStill beat).
    const stepsBeforeBeat = FINALE_SILENCE_LEAD_STEPS + FINALE.silenceBeats.waterStill - 1;
    for (let i = 0; i < stepsBeforeBeat; i++) step(view.sim, noActions());
    expect(finaleSilence(view.sim)).toMatchObject({ active: true, waterStill: false, step: 479 });

    const before = await view.renderFrame(10);
    expect(view.level.uniforms.waterStill.value).toBe(0);
    expect(view.level.uniforms.paintHover.value).toBe(0);
    expect(hoverMesh.visible).toBe(false);
    expect(before.calls).toBeLessThanOrEqual(100);

    // Advance 1 step onto Silence step 480: water turns glass-flat and paint lifts to hover.
    step(view.sim, noActions());
    expect(finaleSilence(view.sim)).toMatchObject({ active: true, waterStill: true, step: 480 });

    const after = await view.renderFrame(10);
    expect(view.level.uniforms.waterStill.value).toBe(1);
    expect(view.level.uniforms.paintHover.value).toBe(1);
    expect(hoverMesh.visible).toBe(true);
    // Exactly +1 draw call for the hover-paint mesh at step 480, confirming 0 extra calls before beat 480.
    expect(after.calls - before.calls).toBe(1);
    expect(after.calls).toBeLessThanOrEqual(100);

    let changed = 0;
    let maxDiff = 0;
    for (let i = 0; i < before.data.length; i += 4) {
      const d = Math.max(
        Math.abs((after.data[i] ?? 0) - (before.data[i] ?? 0)),
        Math.abs((after.data[i + 1] ?? 0) - (before.data[i + 1] ?? 0)),
        Math.abs((after.data[i + 2] ?? 0) - (before.data[i + 2] ?? 0)),
      );
      if (d > maxDiff) maxDiff = d;
      if (d > 12) changed++;
    }
    expect(changed).toBeGreaterThan(200);
    expect(maxDiff).toBeGreaterThan(25);
  } finally {
    view.close();
  }
}, 120000);

test('reducedMotion holds hovering paint still, disposal frees GPU resources, and non-finale levels omit the mesh', async () => {
  const view = await openFinale({ reducedMotion: true });
  let disposedGeo = false;
  let disposedMat = false;
  let hoverMesh: THREE.Mesh | undefined;
  try {
    hoverMesh = view.hoverMesh;
    expect(hoverMesh).toBeInstanceOf(THREE.Mesh);
    if (!hoverMesh) return;
    hoverMesh.geometry.addEventListener('dispose', () => {
      disposedGeo = true;
    });
    (hoverMesh.material as THREE.Material).addEventListener('dispose', () => {
      disposedMat = true;
    });

    const stepsToBeat = FINALE_SILENCE_LEAD_STEPS + FINALE.silenceBeats.waterStill;
    for (let i = 0; i < stepsToBeat; i++) step(view.sim, noActions());
    expect(finaleSilence(view.sim)?.waterStill).toBe(true);

    // Isolate the hover-paint mesh so only its own bobbing motion is measured under reducedMotion.
    for (const child of view.level.group.children) child.visible = child === hoverMesh;
    const t0 = await view.renderFrame(10);
    const t1 = await view.renderFrame(12);
    let maxDiff = 0;
    for (let i = 0; i < t0.data.length; i += 4) {
      const d = Math.max(
        Math.abs((t1.data[i] ?? 0) - (t0.data[i] ?? 0)),
        Math.abs((t1.data[i + 1] ?? 0) - (t0.data[i + 1] ?? 0)),
        Math.abs((t1.data[i + 2] ?? 0) - (t0.data[i + 2] ?? 0)),
      );
      if (d > maxDiff) maxDiff = d;
    }
    expect(maxDiff).toBe(0);
  } finally {
    view.close();
  }
  expect(disposedGeo).toBe(true);
  expect(disposedMat).toBe(true);
  expect(hoverMesh?.parent).toBeNull();

  // Non-finale tilesets must never instantiate the finale hover-paint mesh.
  const otherSim = createSim({ scene: 'hub', seed: 7, skipPrologue: true }) as SimInternal;
  expect(debugTravel(otherSim, 'synaptic_cortex')).toBe(true);
  const otherScene = new THREE.Scene();
  const otherRig = createCameraRig(W / H, { testMode: true });
  const otherLevel = createLevelView(
    {
      scene: otherScene,
      renderer,
      quality: { ...QUALITY.low, rainStreaks: 0 },
      camera: otherRig.camera,
      testMode: true,
      reducedMotion: false,
    },
    otherSim,
  );
  try {
    await otherLevel.ready;
    expect(otherScene.getObjectByName('finale-hover-paint')).toBeUndefined();
    expect(otherLevel.uniforms.waterStill.value).toBe(0);
    expect(otherLevel.uniforms.paintHover.value).toBe(0);
  } finally {
    otherLevel.dispose();
    otherRig.dispose();
    destroySim(otherSim);
  }
}, 120000);
