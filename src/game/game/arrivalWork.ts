/**
 * What the first minute of play uses besides the level itself. It takes part in every build of the views, so the
 * loading screen stays until it is done, and nothing of it has to be loaded, made or compiled while the player walks.
 */
import type { AudioEngine } from '../../engine/audio/api';
import { resolveTileset } from '../../shared/tilesets';
import { drawFirstFade } from './firstFade';
import type { ViewFactory } from './modules';

/** A slow device or line gets the rest during play instead of a loading screen that never ends. */
const LONGEST = 8000;

export interface ArrivalWork {
  readonly audio: Pick<AudioEngine, 'setScene' | 'ready'> | null;
  /** The figure of the character screen. */
  figure(): Promise<void>;
  /** The drawing programs the browser needs when the HUD fades in. */
  fade?(): Promise<void>;
}

export function arrivalWork({ audio, figure, fade = drawFirstFade }: ArrivalWork): ViewFactory {
  return async (_ctx, sim) => {
    const { theme, depth, lights } = sim.level;
    // The sounds depend on the place, and the scene is only set once all views stand.
    audio?.setScene(theme, depth, lights, resolveTileset(sim.level).id);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const enough = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, LONGEST);
    });
    // Whatever fails here is tried again where it is used.
    await Promise.race([Promise.allSettled([audio?.ready?.(), figure(), fade()]), enough]);
    clearTimeout(timer);
    return { update() {}, dispose() {} };
  };
}
