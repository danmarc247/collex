/** Outpost II values for the HUD. */

import { getOutpostMaxCalibrationPip } from './calibration';
import type { OutpostRecipeId, StandingTier } from './ids';
import { OUTPOST_RECIPE_CATALOG } from './recipes.data';
import type { OutpostServicesState } from './schemas';
import { OUTPOST_SERVICE_CATALOG } from './services.data';
import { isOutpostUnlocked } from './standing';

export interface Outpost2ServiceHudState {
  readonly hubId: 'hub_foundry';
  readonly unlocked: boolean;
  readonly restockTier: 1 | 2 | 3;
  readonly restockCostScrip: number;
  readonly repairCostScrip: number;
  readonly standingPoints: number;
  readonly standingTier: StandingTier;
  readonly maxCalibrationPip: number;
  readonly unlockedRecipes: readonly OutpostRecipeId[];
  readonly zoneClearances: Readonly<
    Record<'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew', 'uncleared' | 'in_progress' | 'cleared'>
  >;
  readonly capstoneDefeated: boolean;
  readonly unlockedConsumableIds: readonly string[];
  readonly consumableInventory: Readonly<Record<string, number>>;
  readonly restockCycle: number;
}

export interface Outpost2HubHudOptions {
  readonly restockTier?: 1 | 2 | 3;
  readonly repairCostScrip?: number;
  readonly unlockedConsumableIds?: readonly string[];
  readonly consumableInventory?: Readonly<Record<string, number>>;
  readonly zoneClearances?: Readonly<
    Record<'sodium_lightbox' | 'ferrofluid_forge' | 'amber_dew', 'uncleared' | 'in_progress' | 'cleared'>
  >;
  readonly capstoneDefeated?: boolean;
}

/** Projects a read-only Outpost II (`hub_foundry`) HUD service snapshot. */
export function getOutpost2HubHudState(
  state: OutpostServicesState,
  options: Outpost2HubHudOptions = {},
): Outpost2ServiceHudState {
  const unlocked = isOutpostUnlocked(state, 'hub_foundry');
  const progress = state.hubs.hub_foundry;
  const restockTier = options.restockTier ?? 1;
  const restockCostScrip = restockTier === 1 ? 120 : restockTier === 2 ? 260 : 0;
  const repairCostScrip = Math.max(0, Math.floor(options.repairCostScrip ?? 0));
  const unlockedRecipes = unlocked
    ? OUTPOST_SERVICE_CATALOG.hub_foundry.recipeIds.filter(
        (id) => progress.standingTier >= OUTPOST_RECIPE_CATALOG[id].minStandingTier,
      )
    : [];

  return {
    hubId: 'hub_foundry',
    unlocked,
    restockTier,
    restockCostScrip,
    repairCostScrip,
    standingPoints: progress.standingPoints,
    standingTier: progress.standingTier,
    maxCalibrationPip: getOutpostMaxCalibrationPip(state, 'hub_foundry'),
    unlockedRecipes,
    zoneClearances: options.zoneClearances ?? {
      sodium_lightbox: 'uncleared',
      ferrofluid_forge: 'uncleared',
      amber_dew: 'uncleared',
    },
    capstoneDefeated: Boolean(options.capstoneDefeated),
    unlockedConsumableIds: options.unlockedConsumableIds ? [...options.unlockedConsumableIds] : [],
    consumableInventory: options.consumableInventory ? { ...options.consumableInventory } : {},
    restockCycle: progress.restockCycle,
  };
}
