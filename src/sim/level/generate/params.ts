import type { SectorTheme } from '../../../shared/worldVocab';
import { densityRange } from '../placement';
import { SECTOR_PARAMS, type SectorParams } from '../tuning';

/** Theme parameters with the enemy total of enemy placement (placementTuning.ts). */
export function sectorParams(theme: SectorTheme): SectorParams {
  return { ...SECTOR_PARAMS[theme], spawnTotal: densityRange(theme) };
}

export const MAP_LAYOUTS = ['maze', 'prairie', 'cave', 'courtyard', 'spoke_ring', 'catwalk_islands'] as const;
export type MapLayout = (typeof MAP_LAYOUTS)[number];

/** Adapts carving parameters for each macro-scale map archetype. */
export function applyLayoutParams(base: SectorParams, layout: MapLayout): SectorParams {
  switch (layout) {
    case 'maze':
      return {
        ...base,
        minRoom: 6,
        corridorWidth: [2, 3],
      };
    case 'prairie':
      return {
        ...base,
        minRoom: 10,
        corridorWidth: [4, 6],
      };
    case 'cave':
      return {
        ...base,
        minRoom: 6,
        corridorWidth: [2, 3],
      };
    case 'courtyard':
      return {
        ...base,
        minRoom: 12,
        corridorWidth: [4, 6],
      };
    case 'spoke_ring':
      return {
        ...base,
        minRoom: 7,
        corridorWidth: [3, 5],
      };
    case 'catwalk_islands':
      return {
        ...base,
        minRoom: 7,
        corridorWidth: [3, 4],
      };
  }
}
