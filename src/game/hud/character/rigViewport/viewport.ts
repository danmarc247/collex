/** The viewport: canvas, frame loop, opening, closing and disposal. */

import { isReducedMotion } from '../../../../engine/reducedMotion';
import { loadHero } from '../../../view/actors/heroFile';
import { idleAt } from '../../../view/actors/heroIdle';
import { createPlayerGlowRig } from '../../../view/actors/playerGlow';
import { createWeaponMountRig } from '../../../view/actors/weaponMounts';
import { createRigAppearance } from './appearance';
import { loadPreviewFigure, previewLevel } from './figure';
import { cornersOf, frameFor, PLATES } from './framing';
import { buildPreviewRig } from './model';
import { finiteOr } from './numbers';
import { createRigOrbitState } from './orbit';
import { createOrbitInput } from './orbitInput';
import { createPreviewRenderer } from './renderer';
import { createPreviewScene, TURN, turnAt } from './scene';
import { texturesOf, unpacked } from './textures';
import type { RigViewport, RigViewportOptions, RigViewportSyncState, RigViewportTelemetry } from './types';

/**
 * Creates the interactive orbital 3D K-04 Rig Viewport controller.
 * Starts paused until `setActive(true)` is called so closed tabs incur zero frame cost.
 */
export function createRigViewport(options: RigViewportOptions = {}): RigViewport {
  const width = Math.max(1, Math.floor(finiteOr(options.width, 280)));
  const height = Math.max(1, Math.floor(finiteOr(options.height, 340)));
  const initialReducedMotion =
    typeof options.reducedMotion === 'boolean'
      ? options.reducedMotion
      : isReducedMotion(options.container ?? undefined);

  const orbit = createRigOrbitState({
    ...options.orbit,
    reducedMotion: options.orbit?.reducedMotion ?? initialReducedMotion,
  });

  const { scene, camera, rimLight, studio, light } = createPreviewScene(orbit, width, height);

  const couture = buildPreviewRig(studio);
  scene.add(couture.rigGroup);

  const weaponRig = createWeaponMountRig(couture.handSocketR);
  const glowRig = createPlayerGlowRig(scene);

  const appearance = createRigAppearance(
    { couture, weaponRig, glowRig, rimLight, orbit },
    initialReducedMotion,
  );

  // Loop & lifecycle state
  let active = false;
  /** Between two steps of a preparation; ends when the view opens. */
  let pause = (): Promise<void> => Promise.resolve();
  let opened = (): void => {};
  let rehearsing = false;
  let disposed = false;
  let rafId = 0;
  let lastNowMs = -1;
  let elapsedTime = 0;
  let tickCount = 0;
  let dirty = true;
  let size = { w: width, h: height };
  let drawnYaw = Number.NaN;
  let drawnPitch = Number.NaN;
  /** The turn rests while the player turns the figure. */
  let turnTime = 0;
  let measured = true;
  let held = cornersOf(couture.rigGroup, couture.handSocketR);

  const look = (): void => {
    const turn = appearance.reducedMotion() ? 0 : turnAt(turnTime);
    const { x, y, zoom } = frameFor(held, {
      yaw: orbit.yaw,
      pitch: orbit.pitch,
      distance: orbit.distance,
      turn: TURN.most,
      fov: camera.fov,
      aspect: camera.aspect,
    });
    const yaw = orbit.yaw + turn;
    orbit.applyToCamera(camera, x * Math.cos(yaw), y, -x * Math.sin(yaw), turn);
    light(yaw, turn);
    if (Math.abs(camera.zoom - zoom) < 1e-5) return;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  };

  const scheduleFrameFn =
    options.scheduleFrame ??
    (typeof globalThis.requestAnimationFrame === 'function'
      ? (cb: FrameRequestCallback) => globalThis.requestAnimationFrame(cb)
      : null);
  const cancelFrameFn =
    options.cancelFrame ??
    (typeof globalThis.cancelAnimationFrame === 'function'
      ? (id: number) => globalThis.cancelAnimationFrame(id)
      : null);

  // Optional DOM / Canvas setup when running in a browser or DOM test harness
  let el: HTMLElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let notice: HTMLElement | null = null;
  let abortController: AbortController | null = null;

  if (typeof document !== 'undefined' && options.container) {
    el = document.createElement('div');
    el.className = 'rig-viewport';
    el.tabIndex = 0;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Unit K-04 3D Rig Viewport — drag or use Arrow/Q/E keys to orbit');
    el.setAttribute('data-testid', 'rig-viewport');
    el.dataset.rigActive = '0';

    canvas = document.createElement('canvas');
    canvas.className = 'rig-viewport-canvas';
    canvas.width = width;
    canvas.height = height;
    canvas.style.touchAction = 'none';
    el.appendChild(canvas);
    // Until the first picture is drawn. A black frame looks broken.
    notice = document.createElement('p');
    notice.className = 'rig-viewport-wait';
    notice.setAttribute('role', 'status');
    notice.textContent = 'LOADING FIGURE';
    el.setAttribute('aria-busy', 'true');
    el.appendChild(notice);
    options.container.appendChild(el);
  }

  const preview = createPreviewRenderer(
    options,
    canvas,
    width,
    height,
    () => disposed,
    () => {
      if (disposed) return;
      dispose();
      options.onRendererFailure?.();
    },
    async (renderer) => {
      const figure = await loadPreviewFigure(
        previewLevel(appearance.qualityTier()),
        options.loadFigure ?? loadHero,
      );
      await pause();
      if (disposed) return;
      couture.setFigure(figure);
      appearance.applyGlowAtTime(elapsedTime);
      for (const map of texturesOf(scene)) {
        await unpacked(map);
        await pause();
        if (disposed) return;
        renderer.initTexture?.(map);
      }
      await pause();
      if (disposed) return;
      look();
      await renderer.compileAsync?.(scene, camera);
    },
  );
  const input = createOrbitInput(orbit, () => active && !disposed);

  const tick = (dtSeconds: number): boolean => {
    if (!(active || rehearsing) || disposed) return false;
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(dtSeconds, 0.1) : 0;
    elapsedTime += dt;
    tickCount += 1;

    input.step(dt);

    orbit.stepDampedOrbit(dt);
    // Keep polling input while a static preview reuses its last composited frame.
    const still = appearance.reducedMotion();
    if (still) couture.idle.set(0, 0, 0);
    else {
      idleAt(elapsedTime, couture.idle);
      if (orbit.isSettled) turnTime += dt;
    }
    couture.follow();
    if (appearance.holdWeapon(elapsedTime)) {
      dirty = true;
      measured = false;
    }
    if (still && !dirty && drawnYaw === orbit.yaw && drawnPitch === orbit.pitch) return true;
    drawnYaw = orbit.yaw;
    drawnPitch = orbit.pitch;
    if (!measured) {
      held = cornersOf(couture.rigGroup, couture.handSocketR);
      if (appearance.plated()) held.push(...PLATES);
    }
    measured = true;
    look();

    if (!still) appearance.applyGlowAtTime(elapsedTime);
    preview.draw(scene, camera);
    dirty = preview.renderCount() === 0;
    if (!dirty && notice) {
      notice.remove();
      notice = null;
      el?.removeAttribute('aria-busy');
    }

    return true;
  };

  const onFrame = (nowMs: number): void => {
    rafId = 0;
    if (!active || disposed) return;
    const dt = lastNowMs < 0 ? 1 / 60 : Math.max(0, (nowMs - lastNowMs) / 1000);
    lastNowMs = nowMs;
    tick(dt);
    if (active && !disposed && scheduleFrameFn) {
      rafId = scheduleFrameFn(onFrame);
    }
  };

  const scheduleNextLoop = (): void => {
    if (!active || disposed || rafId !== 0 || !scheduleFrameFn) return;
    rafId = scheduleFrameFn(onFrame);
  };

  const cancelLoop = (): void => {
    if (rafId !== 0) {
      cancelFrameFn?.(rafId);
      rafId = 0;
    }
    lastNowMs = -1;
  };

  // Bind DOM pointer/touch & keyboard orbit controls when mounted into a DOM container
  if (el) {
    abortController = new AbortController();
    input.bind(el, abortController.signal);
    canvas?.addEventListener(
      'webglcontextrestored',
      () => {
        dirty = true;
      },
      { signal: abortController.signal },
    );
  }

  const sync = (state: RigViewportSyncState): void => {
    if (disposed) return;
    if (appearance.sync(state)) {
      dirty = true;
      measured = false;
      appearance.applyGlowAtTime(elapsedTime);
    }
  };

  const setActive = (open: boolean): void => {
    if (disposed) return;
    if (open) {
      if (active) return;
      active = true;
      dirty = true;
      if (el) el.dataset.rigActive = '1';
      opened();
      preview.setActive(true);
      look();
      // A prepared figure is there in the frame that opens the view.
      if (preview.ready()) tick(0);
      scheduleNextLoop();
    } else {
      active = false;
      preview.setActive(false);
      input.releaseKeys();
      if (el) el.dataset.rigActive = '0';
      cancelLoop();
    }
  };

  const prepare = async (idle: () => Promise<void>): Promise<void> => {
    if (active || disposed || preview.ready()) return;
    const open = new Promise<void>((resolve) => {
      opened = resolve;
    });
    let isOpen = false;
    void open.then(() => {
      isOpen = true;
    });
    pause = () => (isOpen ? Promise.resolve() : Promise.race([idle(), open]));
    await pause();
    await preview.start();
    await pause();
    if (active || disposed || !preview.ready()) return;
    rehearsing = true;
    tick(0);
    rehearsing = false;
  };

  const resize = (nextW: number, nextH: number): void => {
    if (disposed) return;
    const w = Math.max(1, Math.floor(finiteOr(nextW, width)));
    const h = Math.max(1, Math.floor(finiteOr(nextH, height)));
    if (w === size.w && h === size.h) return;
    size = { w, h };
    dirty = true;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    preview.resize(w, h);
    // The new size empties the canvas. It is filled again before the browser shows it.
    if (active && preview.ready()) tick(0);
  };

  const getTelemetry = (): RigViewportTelemetry => ({
    active,
    disposed,
    loopScheduled: rafId !== 0,
    tickCount,
    renderCount: preview.renderCount(),
    backend: preview.backend(),
    ...appearance.telemetry(),
  });

  const dispose = (): void => {
    if (disposed) return;
    setActive(false);
    disposed = true;
    abortController?.abort();
    abortController = null;
    appearance.dispose();
    weaponRig.dispose();
    glowRig.dispose();
    couture.dispose();
    scene.clear();
    preview.dispose();
    el?.remove();
    el = null;
    canvas = null;
  };

  // Apply initial glow state so headless inspection has valid defaults
  appearance.applyGlowAtTime(0);

  if (options.autoStart) {
    setActive(true);
  }

  return {
    get el() {
      return el;
    },
    get canvas() {
      return canvas;
    },
    scene,
    camera,
    rigGroup: couture.rigGroup,
    orbit,
    weaponRig,
    glowRig,
    sync,
    setActive,
    prepare,
    isActive: () => active,
    isLoopScheduled: () => rafId !== 0,
    isDisposed: () => disposed,
    tick,
    resize,
    getTelemetry,
    dispose,
  };
}
