import * as THREE from 'three/webgpu';
import { initKtx2Support } from './assets';
import { hasWebGl2, NoGraphicsError } from './graphicsSupport';
import { shareDevice } from './sharedDevice';

export type Backend = 'webgpu' | 'webgl2';

export interface Engine {
  renderer: THREE.WebGPURenderer;
  backend: Backend;
  resize(): void;
}

/**
 * Creates and initializes the renderer. Must be awaited before the first render.
 * No renderer-wide MSAA: the scene pass sets its own samples per tier (look.ts), and the
 * post-processing quad and the canvas need none. The pixel ratio is set by the game, per tier.
 */
export async function createEngine(canvas: HTMLCanvasElement, forceWebGL: boolean): Promise<Engine> {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: false,
    forceWebGL,
    powerPreference: 'high-performance',
  });
  try {
    await renderer.init();
  } catch (reason) {
    // The renderer falls back to WebGL 2 by itself, so without it there is nothing left to try.
    throw hasWebGl2() ? reason : new NoGraphicsError(reason);
  }
  shareDevice(renderer);
  await initKtx2Support(renderer).catch(() => false);
  const backend: Backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend
    ? 'webgpu'
    : 'webgl2';

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
  };
  resize();
  return { renderer, backend, resize };
}
