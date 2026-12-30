/** Name of a boss in the boss bar. */

import { TILESET_ECOLOGIES } from '../../sim/enemies';

/** Sector II names its bosses by their model, because its last zone has a boss of its own and a capstone. */
const SECTOR2_BOSS_NAMES: Readonly<Record<string, string>> = Object.freeze({
  cobalt_leviathan: 'COBALT LEVIATHAN',
  monolith_arbiter: 'MONOLITH ARBITER',
  copper_oxide_king: 'COPPER-OXIDE PRIME',
  copper_oxide_prime: 'COPPER-OXIDE PRIME',
  amber_hydra: 'AMBER MANIFOLD',
  amber_manifold: 'AMBER MANIFOLD',
});
export const NAMED_BOSS_ARCHETYPES: readonly string[] = Object.keys(SECTOR2_BOSS_NAMES);

/** The boss's own name, else the boss of the zone, else `fallback` (a level outside the campaign). */
export function bossDisplayName(
  archetypeId: string | undefined,
  tilesetId: string | undefined,
  fallback: string,
): string {
  return SECTOR2_BOSS_NAMES[archetypeId ?? ''] ?? TILESET_ECOLOGIES[tilesetId ?? '']?.boss.name ?? fallback;
}
