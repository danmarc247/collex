/**
 * What the first minute of play uses besides the level itself. It takes part in every build of the views, so the
 * loading screen stays until it is done, and nothing of it has to be loaded, made or compiled while the player walks.
 */
import type { AudioEngine } from '../../engine/audio/api';
import { resolveTileset } from '../../shared/tilesets';
import { drawFirstFade } from './firstFade';
import type { ViewFactory } from './modules';

/** Only the optional inventory preview and HUD fade can time out. */
const LONGEST = 8000;

export interface ArrivalWork {
  readonly audio: Pick<AudioEngine, 'setScene' | 'ready'> | null;
  /** The figure of the character screen. */
  figure(): Promise<void>;
  /** The drawing programs the browser needs when the HUD fades in. */
  fade?(): Promise<void>;
}

type Level = Parameters<ViewFactory>[1]['level'];

export function arrivalWork({ audio, figure, fade = drawFirstFade }: ArrivalWork) {
  const prepare = async (level: Level) => {
    const { theme, depth, lights } = level;
    audio?.setScene(theme, depth, lights, resolveTileset(level).id);
    const sounds = audio?.ready?.();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const enough = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, LONGEST);
    });
    const preview = Promise.race([Promise.allSettled([figure(), fade()]), enough]);
    await Promise.allSettled([sounds, preview]);
    clearTimeout(timer);
  };
  let early: { level: Level; pending: Promise<void> } | undefined;
  const make: ViewFactory = async (_ctx, sim) => {
    const pending = early?.level === sim.level ? early.pending : prepare(sim.level);
    early = undefined;
    await pending;
    return { update() {}, dispose() {} };
  };
  return Object.assign(make, {
    begin({ level }: Parameters<ViewFactory>[1]) {
      // The factory may run seconds later or never, so handle rejection immediately.
      early = { level, pending: prepare(level).catch(() => undefined) };
    },
  });
}
