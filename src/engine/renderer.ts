import * as THREE from 'three/webgpu';

export type Backend = 'webgpu' | 'webgl2';

export interface Engine {
  renderer: THREE.WebGPURenderer;
  backend: Backend;
  resize(): void;
}

/** Creates and initializes the renderer. Must be awaited before the first render. */
export async function createEngine(canvas: HTMLCanvasElement, forceWebGL: boolean): Promise<Engine> {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL });
  await renderer.init();
  const backend: Backend = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend
    ? 'webgpu'
    : 'webgl2';

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
  };
  resize();
  return { renderer, backend, resize };
}
