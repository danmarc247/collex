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
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    cssSize.w = w;
    cssSize.h = h;
    const base = basePixelRatio(quality, window.devicePixelRatio, w, h);
    renderer.setPixelRatio(base * (testMode ? 1 : adaptive.scale));
    renderer.setSize(w, h, false);
    rig.resize(w / Math.max(1, h));
  };
  resize();
  window.addEventListener('resize', resize);

  return {
    cssSize,
    adapt(frameMs) {
      if (!adaptive.update(frameMs)) return false;
      resize();
      return true;
    },
    pause: () => adaptive.reset(),
    get scale() {
      return adaptive.scale;
    },
    dispose: () => window.removeEventListener('resize', resize),
  };
}
