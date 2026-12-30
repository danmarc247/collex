/** The viewport: canvas, frame loop, opening, closing and disposal. */

import { isReducedMotion } from '../../../../engine/reducedMotion';
import { createPlayerGlowRig } from '../../../view/actors/playerGlow';
import { createWeaponMountRig } from '../../../view/actors/weaponMounts';
import { createRigAppearance } from './appearance';
import { buildCoutureK04Preview } from './model';
import { finiteOr } from './numbers';
import { createRigOrbitState, ORBIT_CAMERA_TARGET_Y } from './orbit';
import { createOrbitInput } from './orbitInput';
import { createPreviewRenderer } from './renderer';
import { createPreviewScene } from './scene';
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

  const { scene, camera, rimLight } = createPreviewScene(orbit, width, height);

  const couture = buildCoutureK04Preview();
  scene.add(couture.rigGroup);
  // Keep the soles and pedestal planted. Move the fitted pieces with the shoulders.
  const upper = couture.rigGroup.children
    .filter((o) => /^k04_(helmet|visor|harness|carapace|pauldron|arm|bracer|hand|loadout)/.test(o.name))
    .map((o) => ({ o, y: o.position.y }));

  const weaponRig = createWeaponMountRig(couture.handSocketR);
  const glowRig = createPlayerGlowRig(scene);

  const appearance = createRigAppearance(
    { couture, weaponRig, glowRig, rimLight, orbit },
    initialReducedMotion,
  );

  // Loop & lifecycle state
  let active = false;
  let disposed = false;
  let rafId = 0;
  let lastNowMs = -1;
  let elapsedTime = 0;
  let tickCount = 0;
  let dirty = true;
  let drawnYaw = Number.NaN;
  let drawnPitch = Number.NaN;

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
  );
  const input = createOrbitInput(orbit, () => active && !disposed);

  const tick = (dtSeconds: number): boolean => {
    if (!active || disposed) return false;
    const dt = Number.isFinite(dtSeconds) && dtSeconds > 0 ? Math.min(dtSeconds, 0.1) : 0;
    elapsedTime += dt;
    tickCount += 1;

    input.step(dt);

    orbit.stepDampedOrbit(dt);
    // Keep polling input while a static preview reuses its last composited frame.
    const still = appearance.reducedMotion();
    if (still && !dirty && drawnYaw === orbit.yaw && drawnPitch === orbit.pitch) return true;
    drawnYaw = orbit.yaw;
    drawnPitch = orbit.pitch;
    orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);

    const breath = still ? 0 : 0.0048 * Math.sin(elapsedTime * 1.79 + 0.16 * Math.sin(elapsedTime * 0.61));
    for (const { o, y } of upper) o.position.y = y + breath;

    if (!still) appearance.applyGlowAtTime(elapsedTime);
    preview.draw(scene, camera);
    dirty = preview.renderCount() === 0;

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
      preview.setActive(true);
      orbit.applyToCamera(camera, 0, ORBIT_CAMERA_TARGET_Y, 0);
      scheduleNextLoop();
    } else {
      active = false;
      preview.setActive(false);
      input.releaseKeys();
      if (el) el.dataset.rigActive = '0';
      cancelLoop();
    }
  };

  const resize = (nextW: number, nextH: number): void => {
    if (disposed) return;
    const w = Math.max(1, Math.floor(finiteOr(nextW, width)));
    const h = Math.max(1, Math.floor(finiteOr(nextH, height)));
    dirty = true;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (canvas) {
      canvas.width = w;
      canvas.height = h;
    }
    preview.resize(w, h);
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
    isActive: () => active,
    isLoopScheduled: () => rafId !== 0,
    isDisposed: () => disposed,
    tick,
    resize,
    getTelemetry,
    dispose,
  };
}
