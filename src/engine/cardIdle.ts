/** Waiting for the graphics card. */
import type * as THREE from 'three/webgpu';

/**
 * Resolves when the card has done everything it was given, compiling included. A draw call returns at once, and the
 * browser builds the shaders it needs later, in another process: until then no frame reaches the screen, although the
 * page itself stands idle. WebGL 2 has no such signal and needs none: there the draw call itself waits.
 */
export async function cardIdle(renderer: THREE.WebGPURenderer): Promise<void> {
  const { device } = renderer.backend as unknown as {
    device?: { queue?: { onSubmittedWorkDone?(): Promise<unknown> } } | null;
  };
  await device?.queue?.onSubmittedWorkDone?.();
}
