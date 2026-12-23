import type { AudioEngine } from '../engine/audio/api';
import type { TierName } from '../engine/quality';
import type { Sim } from '../sim/sim';
import type { Narrator, StoryDialogState } from './contracts/narrator';
import type { createQuarksFx } from './view/fx/quarks';
import type { TilesetId } from './view/level/tilesets';
import type { View, ViewContext } from './view/types';

export type { Narrator, StoryDialogState };

/** Builds a view for the current level. May load assets first. */
export type ViewFactory = (ctx: ViewContext, sim: Sim) => View | Promise<View>;

/**
 * Everything the game loop plugs in. Each entry can be swapped or left out: the loop runs
 * (silently and invisibly) with an empty set, which is what the loop's own tests use.
 */
export interface GameModules {
  views: ViewFactory[];
  createParticles?: typeof createQuarksFx;
  audio: AudioEngine | null;
  narrator: Narrator | null;
  /** Files a place needs, for downloads ahead of time. */
  placeFiles?: (place: TilesetId, tier: TierName) => string[];
}
