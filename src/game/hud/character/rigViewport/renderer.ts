/** Renderer of the preview: started on the first opening, WebGPU or WebGL 2, none in tests without a canvas. */

import * as THREE from 'three/webgpu';
import { sharedDevice, startOnShared } from '../../../../engine/sharedDevice';
import { finiteOr } from './numbers';
import type { RigViewportOptions, RigViewportRenderer } from './types';

function detectForceWebGL(explicit?: boolean): boolean {
  if (typeof explicit === 'boolean') return explicit;
  if (typeof window === 'undefined') return false;
  try {
    return new URLSearchParams(window.location.search).get('forceWebGL') === '1';
  } catch {
    return false;
  }
}

async function release(renderer: RigViewportRenderer): Promise<void> {
  try {
    await renderer.dispose?.();
  } catch (error) {
    console.warn('Could not release the character preview renderer', error);
  }
}

/** `width` and `height` are the size the renderer starts with. */
export function createPreviewRenderer(
  options: RigViewportOptions,
  canvas: HTMLCanvasElement | null,
  width: number,
  height: number,
  isDisposed: () => boolean,
  fail: () => void,
  /** Fills the scene and prepares its shaders. Nothing is drawn, and no backend reported, before it is done. */
  prepare: (renderer: RigViewportRenderer) => Promise<void>,
) {
  const forceWebGL = detectForceWebGL(options.forceWebGL);
  let renderCount = 0;
  let backend: 'webgpu' | 'webgl2' | 'headless' = 'headless';
  let renderer: RigViewportRenderer | null = null;
  let started: Promise<void> | null = null;
  let drawable = false;
  let active = false;

  const initRendererOnce = (): Promise<void> => {
    if (started) return started;
    if (!canvas || isDisposed()) return Promise.resolve();
    const targetCanvas = canvas;

    const finishSetup = async (r: RigViewportRenderer): Promise<void> => {
      if (isDisposed()) {
        void release(r);
        return;
      }
      renderer = r;
      renderer.frameAutoUpdate = active;
      const pr = finiteOr(
        options.pixelRatio,
        typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      );
      renderer.setPixelRatio?.(pr);
      renderer.setSize?.(width, height, false);
      await prepare(r);
      if (isDisposed()) return;
      drawable = true;
      backend = r.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
    };

    const initialize = async (): Promise<void> => {
      if (options.createRenderer) {
        await finishSetup(await options.createRenderer(targetCanvas, forceWebGL));
        return;
      }
      const gpu = new THREE.WebGPURenderer({
        canvas: targetCanvas,
        antialias: true,
        forceWebGL,
        device: forceWebGL ? undefined : sharedDevice(),
        powerPreference: 'high-performance',
      });
      gpu.onDeviceLost = fail;
      gpu.onError = fail;
      try {
        await startOnShared(() => gpu.init());
      } catch (error) {
        void release(gpu as unknown as RigViewportRenderer);
        throw error;
      }
      await finishSetup(gpu as unknown as RigViewportRenderer);
    };
    started = initialize().catch(fail);
    return started;
  };

  return {
    setActive(open: boolean): void {
      active = open;
      if (renderer) renderer.frameAutoUpdate = open;
      if (open) void initRendererOnce();
    },
    /** Resolves when pictures can be drawn, or never will be. */
    start: initRendererOnce,
    ready: () => drawable && renderer !== null,
    draw(scene: THREE.Scene, camera: THREE.Camera): void {
      if (renderer && drawable) {
        try {
          renderer.render(scene, camera);
          renderCount += 1;
        } catch {
          fail();
        }
      }
    },
    resize(w: number, h: number): void {
      width = w;
      height = h;
      renderer?.setSize?.(w, h, false);
    },
    backend: () => backend,
    renderCount: () => renderCount,
    dispose(): void {
      if (renderer) void release(renderer);
      renderer = null;
    },
  };
}
