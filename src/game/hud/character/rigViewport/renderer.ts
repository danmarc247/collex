/** Renderer of the preview: started on the first opening, WebGPU or WebGL 2, none in tests without a canvas. */

import * as THREE from 'three/webgpu';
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

/** `width` and `height` are the size the renderer starts with. */
export function createPreviewRenderer(
  options: RigViewportOptions,
  canvas: HTMLCanvasElement | null,
  width: number,
  height: number,
  isDisposed: () => boolean,
) {
  const forceWebGL = detectForceWebGL(options.forceWebGL);
  let renderCount = 0;
  let backend: 'webgpu' | 'webgl2' | 'headless' = 'headless';
  let renderer: RigViewportRenderer | null = null;
  let rendererInitStarted = false;

  const initRendererOnce = (): void => {
    if (rendererInitStarted || !canvas || isDisposed()) return;
    rendererInitStarted = true;
    const targetCanvas = canvas;

    const finishSetup = (r: RigViewportRenderer): void => {
      if (isDisposed()) {
        r.dispose?.();
        return;
      }
      renderer = r;
      const pr = finiteOr(
        options.pixelRatio,
        typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      );
      renderer.setPixelRatio?.(pr);
      renderer.setSize?.(width, height, false);
      backend = r.backend?.isWebGPUBackend ? 'webgpu' : 'webgl2';
    };

    if (options.createRenderer) {
      void options
        .createRenderer(targetCanvas, forceWebGL)
        .then(finishSetup)
        .catch(() => {
          backend = 'headless';
        });
      return;
    }

    try {
      const webgpuRenderer = new THREE.WebGPURenderer({
        canvas: targetCanvas,
        antialias: false,
        forceWebGL,
        powerPreference: 'high-performance',
      });
      void webgpuRenderer
        .init()
        .then(() => finishSetup(webgpuRenderer as unknown as RigViewportRenderer))
        .catch(() => {
          backend = 'headless';
        });
    } catch {
      backend = 'headless';
    }
  };

  return {
    initOnce: initRendererOnce,
    draw(scene: THREE.Scene, camera: THREE.Camera): void {
      if (renderer) {
        try {
          renderer.render(scene, camera);
          renderCount += 1;
        } catch {
          // Ignore headless render target failures in mocked environments
        }
      }
    },
    resize(w: number, h: number): void {
      renderer?.setSize?.(w, h, false);
    },
    backend: () => backend,
    renderCount: () => renderCount,
    dispose(): void {
      renderer?.dispose?.();
      renderer = null;
    },
  };
}
