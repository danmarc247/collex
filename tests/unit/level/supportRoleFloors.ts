import { expect } from 'vitest';
import { SECTOR_CATALOG } from '../../../src/shared/sectorCatalog';
import { buildLevel, type Spawn } from '../../../src/sim/level';

export const SEEDS = 100;

/** The 15 campaign Zones in the order of play. */
export const ZONES = Object.values(SECTOR_CATALOG).flatMap((s) =>
  s.zoneTilesets.map((id) => ({ id, theme: s.id === 1 ? ('tenement' as const) : ('foundry' as const) })),
);

/** The enemies of one Zone on 100 seeds. */
export const floorsOf = ({ id, theme }: (typeof ZONES)[number]): Spawn[][] =>
  Array.from({ length: SEEDS }, (_, seed) => buildLevel(theme, seed + 1, 0, id).spawns);

export const rolesOn = (floors: readonly Spawn[][]) => new Set(floors.flat().flatMap((s) => s.support ?? []));

/** No pack holds two, at most 1 in 3 packs holds one, and only plain stand-ins become one. */
export function expectPackLimit(floors: readonly Spawn[][]): void {
  for (const spawns of floors) {
    const helpers = spawns.filter((s) => s.support);
    const packs = new Set(spawns.map((s) => s.pack));
    expect(new Set(helpers.map((s) => s.pack)).size).toBe(helpers.length);
    expect(helpers.length * 3).toBeLessThanOrEqual(packs.size);
    expect(helpers.every((s) => s.kind === 'standin' && !s.elite)).toBe(true);
  }
}
