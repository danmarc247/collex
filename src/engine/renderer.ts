import * as THREE from 'three/webgpu';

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
  await renderer.init();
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
