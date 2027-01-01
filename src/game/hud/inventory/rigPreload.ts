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
  let pending: Promise<void> | undefined;
  let disposed = false;
  const prepare = async (rest: () => Promise<void>) => {
    const what = await kind();
    if (!disposed && what !== 'none') await load[what](rest);
  };
  const run = async (): Promise<void> => {
    await smoothFrames(1000, 15_000);
    if (disposed || pending) return;
    await idle();
    if (disposed) return;
    pending ??= prepare(idle);
    await pending;
  };
  return {
    /** Loading takes priority over a queued idle job, and joins an upload already in progress. */
    async now(): Promise<void> {
      clearTimeout(timer);
      if (disposed) return;
      pending ??= prepare(() => new Promise((resolve) => setTimeout(resolve, 0)));
      await pending;
    },
    /** Called with every state of the HUD. */
    update(flow: string): void {
      if (disposed || pending || timer !== undefined || flow !== 'playing') return;
      timer = setTimeout(() => {
        run().catch((error) => console.warn('K-04 could not be prepared ahead', error));
      }, CALM_MS);
    },
    dispose(): void {
      disposed = true;
      clearTimeout(timer);
    },
  };
}
