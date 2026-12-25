import type { AudioEngine } from '../../engine/audio/api';
import type { TierName } from '../../engine/quality';
import type { TilesetId } from '../../shared/tilesets';
import type { Sim } from '../../sim/world/sim';
import type { Narrator, StoryDialogState } from '../contracts/narrator';
import type { createQuarksFx } from '../view/fx/quarks';
import type { View, ViewContext } from '../view/types';

export type { Narrator, StoryDialogState };

/** Builds a view for the current level. May load assets first. */
export interface ViewFactory {
  (ctx: ViewContext, sim: Sim, signal?: AbortSignal): View | Promise<View>;
  /** Release shared resources only when this factory leaves the game. */
  release?(): void;
}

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
  placeFiles?: (place: TilesetId, tier: TierName, phase?: 'title' | 'level') => Promise<string[]>;
}
