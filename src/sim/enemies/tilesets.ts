/**
 * Which regional tileset (and so which ecology roster) a sector uses, decided in the sim.
 *
 * This is the same rule as `resolveTileset` in `src/game/view/level/tilesets.ts` (without the
 * view's `?tileset=` URL override, which is a look-only debug switch). The sim may not import the
 * view, so the rule is repeated here; `tests/unit/level/placement.test.ts` checks that both agree.
 * `seed` is the level's own seed (`level.seed`, the attempt seed after any retries).
 */

import type { SectorTheme } from '../../shared/worldVocab';
import type { TilesetEcology } from './ecology';
import { TILESET_ECOLOGIES } from './ecology';

/** Looks of the scene `stacks`, picked by seed (same order as the view). */
export const STACKS_TILESET_ROTATION: readonly string[] = [
  'splintered_web',
  'bloom_gallery',
  'white_void',
  'astrolabe_abyss',
  'synaptic_cortex',
  'schematic_vellum',
  'amber_dew',
  'cyanotype_vault',
  'triptych_monolith',
  'polarized_prism',
  'frost_monolith',
  'ferrofluid_forge',
  'subdeck_media',
  'wet_room_finale',
];

/** Tileset id of a sector. */
export function sectorTileset(theme: SectorTheme, seed: number, depth: number): string {
  switch (theme) {
    case 'tenement':
      return (Math.abs(seed) & 1) === 0 ? 'subdeck_media' : 'corroded_noir';
    case 'foundry':
      return (Math.abs(seed) & 1) === 0 ? 'ferrofluid_forge' : 'sodium_lightbox';
    case 'stacks': {
      const idx = Math.abs(depth + (seed & 0xff)) % STACKS_TILESET_ROTATION.length;
      return STACKS_TILESET_ROTATION[idx] ?? 'splintered_web';
    }
  }
}

/** Ecology roster of a sector. */
export function sectorEcology(theme: SectorTheme, seed: number, depth: number): TilesetEcology {
  return (
    TILESET_ECOLOGIES[sectorTileset(theme, seed, depth)] ??
    (TILESET_ECOLOGIES.corroded_noir as TilesetEcology)
  );
}

/** Every species of every roster by id, for the spawn call site (health multiplier). */
const BY_ID = new Map(
  Object.values(TILESET_ECOLOGIES).flatMap((e) =>
    [...e.swarm, ...e.core, ...e.heavy, ...e.elite, e.boss].map((s) => [s.id, s] as const),
  ),
);

export function speciesById(id: string) {
  return BY_ID.get(id);
}

/** Floor guards fight alongside escorts. Allow for the longer breaks between hits in these rooms. */
export function floorGuardHp(zone: string, foundry: boolean, late: boolean): number {
  if (zone === 'amber_dew') return 3.5;
  if (foundry) return 3;
  if (zone === 'bloom_gallery') return 3;
  if (zone === 'white_void') return 4.5;
  if (zone === 'schematic_vellum') return 3;
  return late ? 6 : 4;
}
