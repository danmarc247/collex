/**
 * Gets the figure of the character screen ready while the player is busy with something else: some time after play has
 * begun, in idle time, one small step after the other. How much depends on the device.
 */

/** Play goes first: so long after its start nothing is prepared. */
export const CALM_MS = 3000;

/**
 * `figure`: everything up to a drawn picture. `files`: only what is downloaded, because WebGL 2 compiles in the frame.
 * `none`: tiers without a drawn line have neither the time nor the memory.
 */
export type RigPreloadKind = 'none' | 'files' | 'figure';

export function rigPreloadKind(contours: boolean, sharesDevice: boolean): RigPreloadKind {
  if (!contours) return 'none';
  return sharesDevice ? 'figure' : 'files';
}

/** Whether to give the figure back on closing: only the lowest tiers, and only where memory is short. */
export function rigReleased(contours: boolean, gigabytes: number | undefined): boolean {
  return !contours && gigabytes !== undefined && gigabytes <= 4;
}

/** A frame longer than this, in ms, says that something still loads or compiles. */
const SMOOTH_MS = 34;

const nextFrame = (): Promise<number> =>
  new Promise((resolve) => {
    if (typeof globalThis.requestAnimationFrame === 'function') globalThis.requestAnimationFrame(resolve);
    else setTimeout(() => resolve(performance.now()), 16);
  });

/** Resolves after `calm` ms of smooth frames in a row, or after `most` ms on a device that is never smooth. */
export async function smoothFrames(calm: number, most: number, frame = nextFrame): Promise<void> {
  const start = await frame();
  let since = start;
  for (let last = start; last - since < calm && last - start < most; ) {
    const now = await frame();
    if (now - last > SMOOTH_MS) since = now;
    last = now;
  }
}

/** Time for the next step: the last one has left the graphics card, and the browser has nothing better to do. */
export async function idle(): Promise<void> {
  await smoothFrames(48, 500);
  await new Promise<void>((resolve) => {
    if (typeof globalThis.requestIdleCallback === 'function')
      globalThis.requestIdleCallback(() => resolve(), { timeout: 1000 });
    else setTimeout(resolve, 0);
  });
}

export function createRigPreload(
  kind: () => RigPreloadKind | Promise<RigPreloadKind>,
  /** `rest`: to be awaited between two steps. */
  load: Record<'files' | 'figure', (rest: () => Promise<void>) => Promise<void>>,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let begun = false;
  const run = async (): Promise<void> => {
    const what = await kind();
    if (what === 'none') return;
    // The first seconds of a Zone can still compile. The clock runs on meanwhile, so frames count here.
    await smoothFrames(1000, 15_000);
    await idle();
    await load[what](idle);
  };
  return {
    /** Behind a loading screen, where no picture can be late: all at once, and nothing is left for play. */
    async now(): Promise<void> {
      if (begun || timer !== undefined) return;
      begun = true;
      const what = await kind();
      if (what !== 'none') await load[what](() => new Promise((resolve) => setTimeout(resolve, 0)));
    },
    /** Called with every state of the HUD. */
    update(flow: string): void {
      if (begun || timer !== undefined || flow !== 'playing') return;
      timer = setTimeout(() => {
        // Whatever fails here is tried again when the screen opens.
        run().catch((error) => console.warn('K-04 could not be prepared ahead', error));
      }, CALM_MS);
    },
    dispose(): void {
      clearTimeout(timer);
    },
  };
}
