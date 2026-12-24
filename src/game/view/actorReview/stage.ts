/**
 * The picture of the MODELS tab: one figure in three panes, seen from 8, 20 and 40 m. The floor runs
 * past at the speed of the figure, so a sliding foot shows. It has a renderer of its own, which lives
 * only while the tab is open.
 */
import * as THREE from 'three/webgpu';
import { type Act, createReviewFigure, type ReviewFigure } from './figure';
import type { ReviewModel } from './registry';

export const DISTANCES = [8, 20, 40] as const;
/** Seconds each act is shown before the next one. */
const TURN = 2.6;
const TILE = 1;

export interface ActorStage {
  /** Shows a figure; the promise ends when it is on screen. */
  show(model: ReviewModel): Promise<void>;
  /** Holds one act; null plays all of them in turn. */
  hold(act: Act | null): void;
  pause(on: boolean): void;
  /** What is on screen right now. */
  readonly now: { readonly act: Act | null; readonly acts: readonly Act[]; readonly frames: number };
  dispose(): void;
}

function scenery(): { scene: THREE.Scene; floor: THREE.GridHelper } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2a3036);
  const key = new THREE.DirectionalLight(0xfff0da, 3.8);
  key.position.set(3, 5, 4);
  const rim = new THREE.DirectionalLight(0x89d7ff, 2.5);
  rim.position.set(-4, 3, -4);
  const floor = new THREE.GridHelper(40, 40 / TILE, 0x46535b, 0x46535b);
  scene.add(key, rim, new THREE.HemisphereLight(0xbcc8d8, 0x30343c, 1.6), floor);
  return { scene, floor };
}

export async function createActorStage(canvas: HTMLCanvasElement, forceWebGL: boolean): Promise<ActorStage> {
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL, antialias: true });
  await renderer.init();
  const { scene, floor } = scenery();
  const cameras = DISTANCES.map(() => new THREE.PerspectiveCamera(24, 1, 0.1, 120));
  let figure: ReviewFigure | null = null;
  let model: ReviewModel | null = null;
  let held: Act | null = null;
  let turn = 0;
  let time = 0;
  let last = 0;
  let paused = false;
  let ticket = 0;
  let gone = false;
  let frames = 0;

  const act = () => (figure ? (held ?? figure.acts[turn % figure.acts.length] ?? 'move') : null);
  const start = () => {
    time = 0;
    const next = act();
    if (next) figure?.play(next);
  };

  function frame(now: number) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (!figure || !model) return;
    if (!paused) {
      time += dt;
      if (time > TURN) {
        if (!held) turn += 1;
        start();
      }
      figure.update(dt);
      if (act() === 'move') floor.position.z = (floor.position.z - model.speed * dt) % TILE;
    }
    const width = canvas.clientWidth || 720;
    const height = canvas.clientHeight || 260;
    renderer.setSize(width, height, false);
    renderer.setScissorTest(true);
    const pane = width / cameras.length;
    for (const [i, camera] of cameras.entries()) {
      const far = DISTANCES[i] ?? 8;
      camera.aspect = pane / height;
      camera.position.set(far * 0.62, far * 0.42, far * 0.66);
      camera.lookAt(0, model.height * 0.5, 0);
      camera.updateProjectionMatrix();
      renderer.setViewport(i * pane, 0, pane, height);
      renderer.setScissor(i * pane, 0, pane, height);
      renderer.render(scene, camera);
    }
    frames += 1;
  }

  await renderer.setAnimationLoop(frame);

  return {
    async show(next) {
      const mine = ++ticket;
      const made = await createReviewFigure(next);
      if (gone || mine !== ticket) return made.dispose();
      figure?.dispose();
      figure = made;
      model = next;
      held = null;
      turn = 0;
      scene.add(made.root);
      start();
    },
    hold(next) {
      held = next;
      if (!next) turn = 0;
      start();
    },
    pause(on) {
      paused = on;
    },
    get now() {
      return { act: act(), acts: figure?.acts ?? [], frames };
    },
    dispose() {
      gone = true;
      void renderer.setAnimationLoop(null);
      figure?.dispose();
      figure = null;
      floor.geometry.dispose();
      (floor.material as THREE.Material).dispose();
      renderer.dispose();
    },
  };
}
