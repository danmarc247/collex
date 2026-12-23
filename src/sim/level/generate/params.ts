import { linear, stepped } from '../../curves';
import { densityRange } from '../placement';
import { SECTOR_PARAMS, type SectorParams, type SectorTheme, STACKS_SCALING } from '../tuning';

/** Plywood floor share of a Stacks floor: 0 before the staging depth, then it grows per floor up to the cap. */
export function stacksPlywood(depth: number): number {
  const s = STACKS_SCALING;
  if (depth < s.stagingDepth) return 0;
  return Math.min(s.maxPlywood, linear(0, s.plywoodPerDepth, depth - s.stagingDepth + 1));
}

/** Theme parameters with the endless-floor scaling applied. */
export function sectorParams(theme: SectorTheme, depth: number): SectorParams {
  const base = SECTOR_PARAMS[theme];
  // spawn totals follow the density curve of enemy placement (placementTuning.ts)
  if (theme !== 'stacks') return { ...base, spawnTotal: densityRange(theme, depth) };
  const s = STACKS_SCALING;
  const step = stepped(0, 1, depth, s.packStepDepth);
  // growing-sectors: floor 0 at the base side, every deeper floor at the capped side
  const size = depth >= 1 ? s.cappedSize : base.size;
  return {
    ...base,
    size,
    spawnTotal: densityRange(theme, depth),
    packSize: [Math.min(6, base.packSize[0] + step), Math.min(s.maxPack, base.packSize[1] + step)],
  };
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
