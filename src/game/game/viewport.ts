/** Size and resolution of the picture. The one place that sets the pixel ratio. */
import type * as THREE from 'three/webgpu';
import { createAdaptiveResolution } from '../../engine/adaptiveResolution';
import { basePixelRatio, type Quality } from '../../engine/quality';
import type { CameraRig } from '../camera';

export interface Viewport {
  /** Stable CSS dimensions shared with HUD projection, independent of resolution scaling. */
  readonly cssSize: Readonly<{ w: number; h: number }>;
  /** Real-time loop only: tells how long the last frame took. True when the resolution changed. */
  adapt(frameMs: number): boolean;
  /** Frames that say nothing about speed (hidden tab, level change). */
  pause(): void;
  /** Share of the full resolution, 0..1. */
  readonly scale: number;
  dispose(): void;
}

export function createViewport(deps: {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGPURenderer;
  rig: Pick<CameraRig, 'resize'>;
  quality: Quality;
  testMode: boolean;
}): Viewport {
  const { canvas, renderer, rig, quality, testMode } = deps;
  // The tier's capped base times the adaptive scale; test mode stays at 1.
  const adaptive = createAdaptiveResolution({
    budgetMs: quality.frameBudgetMs,
    overFactor: 1.1,
    overSeconds: 0.65,
    down: 0.85,
  });
  const cssSize = { w: 0, h: 0 };
  let base = 0;
  const applySize = (w: number, h: number) => {
    const nextBase = basePixelRatio(quality, window.devicePixelRatio, w, h);
    const changed = cssSize.w !== w || cssSize.h !== h;
    if (!changed && nextBase === base) return;
    cssSize.w = w;
    cssSize.h = h;
    base = nextBase;
    // Update logical size and pixel ratio in one backing buffer resize.
    renderer.setDrawingBufferSize(w, h, base * adaptive.scale);
    if (changed) rig.resize(w / Math.max(1, h));
  };
  const resize = () =>
    applySize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  resize();
  const listeners = new AbortController();
  const { signal } = listeners;
  const observer = new ResizeObserver(([entry]) => {
    if (!entry || signal.aborted) return;
    const { width, height } = entry.contentRect;
    if (width >= 1 && height >= 1) applySize(Math.round(width), Math.round(height));
  });
  observer.observe(canvas);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  window.addEventListener('resize', resize, { signal });
  // Moving the window to another display can change only its pixel density.
  function watchDensity() {
    const density = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    density.addEventListener('change', onDensityChange, { once: true, signal });
  }
  function onDensityChange() {
    applySize(cssSize.w, cssSize.h);
    watchDensity();
  }
  watchDensity();

  return {
    cssSize,
    adapt(frameMs) {
      if (testMode || !adaptive.update(frameMs)) return false;
      renderer.setPixelRatio(base * adaptive.scale);
      return true;
    },
    pause: () => adaptive.reset(),
    get scale() {
      return adaptive.scale;
    },
    dispose() {
      listeners.abort();
    },
  };
}
