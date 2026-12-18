import * as THREE from 'three/webgpu';
import { applyLook, createPipeline } from '../engine/look';
import { createEngine } from '../engine/renderer';
import type { Actions } from '../sim/actions';
import { createSim, STEP, step, summarize } from '../sim/step';
import { type GameHooks, stats } from './hooks';
import { CAMERA_NAMES, type CameraName, createReferenceScene } from './scenes/reference';
import { STRINGS } from './strings';

const params = new URLSearchParams(location.search);
const testMode = params.get('test') === '1';
const forceWebGL = params.get('forceWebGL') === '1';
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const sceneId = params.get('scene') ?? 'reference';
const exposeHooks = testMode || import.meta.env.DEV;

const raf = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

const hooks: GameHooks = {
  ready: false,
  error: null,
  snapshot: () => {
    throw new Error('not ready');
  },
  step: () => {},
  frame: async () => {},
  setActions: () => {},
  setCamera: async () => {},
  bench: async () => ({ cpuMs: stats([]), frameMs: stats([]), drawCalls: 0, triangles: 0 }),
};
if (exposeHooks) window.__game = hooks;

/** One crash path: sets the hook error and shows the HTML overlay. */
function fail(reason: unknown): void {
  const message = reason instanceof Error ? `${reason.name}: ${reason.message}` : String(reason);
  if (hooks.error === null) hooks.error = message;
  const overlay = document.getElementById('overlay');
  if (!overlay?.hidden) return;
  const title = document.createElement('p');
  title.textContent = STRINGS.crashTitle;
  const hint = document.createElement('p');
  hint.textContent = STRINGS.crashHint;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = STRINGS.reload;
  button.addEventListener('click', () => location.reload());
  overlay.replaceChildren(title, hint, button);
  overlay.hidden = false;
}
window.addEventListener('error', (e) => fail(e.error ?? e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const { renderer, backend, resize } = await createEngine(canvas, forceWebGL);
  applyLook(renderer);
  renderer.onDeviceLost = (info) => fail(new Error(`device lost: ${info.message}`));

  const world = createSim({ seed });
  const view = createReferenceScene(canvas.clientWidth / Math.max(1, canvas.clientHeight));
  const pipeline = createPipeline(renderer, view.scene, view.camera);
  const actions: Actions = { moveX: 0, moveZ: 0 };

  const hud = document.getElementById('hud');
  if (hud) {
    const title = document.createElement('strong');
    title.textContent = STRINGS.title;
    const note = document.createElement('span');
    note.textContent = ` // ${STRINGS.scaffold}`;
    hud.replaceChildren(title, note);
  }

  window.addEventListener('resize', () => {
    resize();
    view.resize(canvas.clientWidth / Math.max(1, canvas.clientHeight));
  });

  // Keyboard to actions. Game code reads actions only.
  const held = new Set<string>();
  const readKeys = () => {
    actions.moveX = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
    actions.moveZ = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
  };
  if (!testMode) {
    window.addEventListener('keydown', (e) => {
      held.add(e.code);
      readKeys();
    });
    window.addEventListener('keyup', (e) => {
      held.delete(e.code);
      readKeys();
    });
  }

  await renderer.compileAsync(view.scene, view.camera);

  const timer = new THREE.Timer();
  let acc = 0;
  const renderOnce = (alpha: number) => {
    view.sync(world, alpha);
    pipeline.render();
  };

  renderer.setAnimationLoop(() => {
    timer.update();
    if (testMode) return; // test mode ignores wall-clock time; hooks drive steps and renders
    acc += Math.min(timer.getDelta(), 0.1);
    while (acc >= STEP) {
      step(world, actions, STEP);
      acc -= STEP;
    }
    renderOnce(acc / STEP);
  });

  hooks.snapshot = () => ({
    ...summarize(world),
    scene: sceneId,
    flow: 'playing',
    backend,
    drawCalls: renderer.info.render.drawCalls,
    triangles: renderer.info.render.triangles,
  });
  hooks.step = (n) => {
    for (let i = 0; i < n; i++) step(world, actions, STEP);
  };
  hooks.frame = async () => {
    step(world, actions, STEP);
    await raf();
    renderOnce(1);
  };
  hooks.setActions = (a) => {
    Object.assign(actions, a);
  };
  hooks.setCamera = async (name) => {
    if (!CAMERA_NAMES.includes(name as CameraName)) throw new Error(`unknown camera: ${name}`);
    view.setCamera(name as CameraName);
    await raf();
    renderOnce(1);
  };
  hooks.bench = async (frames) => {
    const cpu: number[] = [];
    const gap: number[] = [];
    let last = await raf();
    for (let i = 0; i < frames; i++) {
      const now = await raf();
      gap.push(now - last);
      last = now;
      const t = performance.now();
      step(world, actions, STEP);
      renderOnce(1);
      cpu.push(performance.now() - t);
    }
    return {
      cpuMs: stats(cpu),
      frameMs: stats(gap),
      drawCalls: renderer.info.render.drawCalls,
      triangles: renderer.info.render.triangles,
    };
  };

  // First frame, so a screenshot right after ready shows the scene.
  await raf();
  renderOnce(1);
  hooks.ready = true;
}

boot().catch(fail);
