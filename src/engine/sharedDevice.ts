/**
 * The graphics device of the game, for a second small renderer such as the one of the character screen. A device of
 * its own would cost another start of the graphics backend, which holds up a frame of play.
 */
let device: GPUDevice | undefined;

/** Called once the main renderer is ready. WebGL 2 has no device to share. */
export function shareDevice(renderer: { readonly backend: object }): void {
  device = (renderer.backend as { device?: GPUDevice | null }).device ?? undefined;
}

export const sharedDevice = (): GPUDevice | undefined => device;

/** Starts another renderer on the shared device. Its errors still go to the renderer that was there first. */
export async function startOnShared(start: () => Promise<unknown>): Promise<void> {
  const held = device;
  const listener = held?.onuncapturederror;
  try {
    await start();
  } finally {
    if (held) held.onuncapturederror = listener ?? null;
  }
}
