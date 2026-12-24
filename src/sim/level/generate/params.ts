import type { SectorTheme } from '../../../shared/worldVocab';
import { densityRange } from '../placement';
import { SECTOR_PARAMS, type SectorParams } from '../tuning';

/** Theme parameters with the enemy total of enemy placement (placementTuning.ts). */
export function sectorParams(theme: SectorTheme): SectorParams {
  return { ...SECTOR_PARAMS[theme], spawnTotal: densityRange(theme) };
}

export const MAP_LAYOUTS = ['maze', 'prairie', 'cave', 'courtyard', 'spoke_ring', 'catwalk_islands'] as const;
export type MapLayout = (typeof MAP_LAYOUTS)[number];

/** Adapts BSP & carving parameters for each macro-scale map archetype. */
export function applyLayoutParams(base: SectorParams, layout: MapLayout): SectorParams {
  switch (layout) {
    case 'maze':
      return {
        ...base,
        minLeaf: 10,
        maxLeaf: 16,
        minRoom: 6,
        corridorWidth: [2, 3],
        loopChance: 0.68,
        loopReach: 28,
      };
    case 'prairie':
      return {
        ...base,
        minLeaf: 16,
        maxLeaf: 28,
        minRoom: 10,
        corridorWidth: [4, 6],
        loopChance: 0.6,
        loopReach: 32,
      };
    case 'cave':
      return {
        ...base,
        minLeaf: 15,
        maxLeaf: 25,
        minRoom: 6,
        corridorWidth: [2, 3],
        loopChance: 0.34,
        loopReach: 26,
      };
    case 'courtyard':
      return {
        ...base,
        minLeaf: 18,
        maxLeaf: 30,
        minRoom: 12,
        corridorWidth: [4, 6],
        loopChance: 0.55,
        loopReach: 34,
      };
    case 'spoke_ring':
      return {
        ...base,
        minLeaf: 14,
        maxLeaf: 24,
        minRoom: 7,
        corridorWidth: [3, 5],
        loopChance: 0.5,
        loopReach: 28,
      };
    case 'catwalk_islands':
      return {
        ...base,
        minLeaf: 13,
        maxLeaf: 22,
        minRoom: 7,
        corridorWidth: [3, 4],
        loopChance: 0.52,
        loopReach: 28,
      };
  }
}
