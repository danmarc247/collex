/** Neither WebGPU nor WebGL 2 works here: nothing on the page can fix that, so the player must be told. */
export class NoGraphicsError extends Error {
  override name = 'NoGraphicsError';
  constructor(cause: unknown) {
    super('WebGPU and WebGL 2 are both unavailable', { cause });
  }
}

/** True when the browser can give a WebGL 2 context. The test context is released at once. */
export function hasWebGl2(create: () => HTMLCanvasElement = () => document.createElement('canvas')): boolean {
  const gl = create().getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return gl !== null;
}
