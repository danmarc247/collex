/** Name of a boss in the boss bar, and the place of the bar over its head. */

import { TILESET_ECOLOGIES } from '../../sim/enemies/ecology';
import type { Level } from '../../sim/level';
import { bossSpecForTileset, drawnBossHeight } from '../view/actors/bossSpecs';
import { resolveTileset } from '../view/level/tilesets';

/** Metres between the head of a boss and its bar. */
const BAR_GAP = 0.35;

/** Height of the bar over the floor. The boss of a floor is an elite and drawn larger. */
export function bossBarHeight(level: Level, elite: boolean): number {
  return drawnBossHeight(bossSpecForTileset(resolveTileset(level).id), elite) + BAR_GAP;
}

/** Sector II names its bosses by their model, because its last zone has a boss of its own and a capstone. */
const SECTOR2_BOSS_NAMES: Readonly<Record<string, string>> = Object.freeze({
  cobalt_leviathan: 'COBALT LEVIATHAN',
  monolith_arbiter: 'MONOLITH ARBITER',
  copper_oxide_king: 'COPPER-OXIDE PRIME',
  copper_oxide_prime: 'COPPER-OXIDE PRIME',
  amber_hydra: 'AMBER MANIFOLD',
  amber_manifold: 'AMBER MANIFOLD',
});

/** The boss's own name, else the boss of the zone, else `fallback` (a level outside the campaign). */
export function bossDisplayName(
  archetypeId: string | undefined,
  tilesetId: string | undefined,
  fallback: string,
): string {
  return SECTOR2_BOSS_NAMES[archetypeId ?? ''] ?? TILESET_ECOLOGIES[tilesetId ?? '']?.boss.name ?? fallback;
}
