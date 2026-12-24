/**
 * How large and how fast a species is, next to the enemy kind it is built on. The view draws a kind at
 * `KIND_SIZE`, the simulation gives it a body and a reach; a species multiplies all of them by one factor.
 */

import type { EnemyKind } from '../../shared/worldVocab';
import type { SpeciesSpec } from './ecology';

/** Figure height of a kind relative to the player's 1.7 m. A drone counts as its usual core species. */
export const KIND_SIZE: Readonly<Record<EnemyKind, number>> = {
  standin: 0.9,
  runner: 0.95,
  enforcer: 1.24,
  heretic: 1.04,
  drone: 0.95,
  understudy: 2.45,
};

/** How much larger an elite is drawn than an ordinary enemy of its kind. */
export const ELITE_SIZE = 1.52;

/** Factors on the size and the speed of the enemy kind. */
export interface SpeciesBody {
  readonly size: number;
  readonly speed: number;
}

export const PLAIN_BODY: SpeciesBody = { size: 1, speed: 1 };

/**
 * The scale of an elite species already holds the growth of an elite; any other species grows on top of
 * its scale when it is one. Guards and bosses keep the body and the speed they are tuned with.
 */
export function speciesBody(species: SpeciesSpec | undefined): SpeciesBody {
  if (!species || species.tier === 'boss' || species.baseKind === 'understudy') return PLAIN_BODY;
  const drawn = KIND_SIZE[species.baseKind] * (species.tier === 'elite' ? ELITE_SIZE : 1);
  return { size: species.scale / drawn, speed: species.speedMult };
}
