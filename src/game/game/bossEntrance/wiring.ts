/** Puts the entrances into the running game. */
import type { GameOptions } from '../types';
import { createBossEntrances } from './index';
import { createBossNameplate } from './nameplate';

type Deps = Omit<Parameters<typeof createBossEntrances>[0], 'nameplate'>;

/** Bots and test mode run without the halt, and so do reviews of something else. */
const wanted = ({ testMode, review }: GameOptions) =>
  !testMode && (!review || review.id.startsWith('entrance-'));

export const bossEntrances = (opts: GameOptions, deps: Deps) =>
  createBossEntrances({
    ...deps,
    wanted: wanted(opts),
    playing: () => wanted(opts) && deps.rig.arrivalProgress === 1 && deps.playing(),
    nameplate: createBossNameplate(opts.hudRoot),
  });
