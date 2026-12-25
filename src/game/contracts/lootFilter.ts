/**
 * Pure loot filter contract (types and default filter).
 * Shared by `src/game/contracts/hudState.ts` and `src/game/lootFilter.ts`.
 */
import type { ItemSlot, WeaponClass } from '../../sim/items/types';

export interface LootConditions {
  tierMin?: 1 | 2 | 3 | 4 | 5 | 6;
  tierMax?: 1 | 2 | 3 | 4 | 5 | 6;
  kinds?: (ItemSlot | 'lens' | 'cue' | 'prop')[];
  weaponClasses?: WeaponClass[];
  bases?: string[];
  affixGroups?: ('flat' | 'plain' | 'conditional' | 'refund' | 'paradox')[];
  affixIds?: string[];
}

export interface LootAction {
  label: 'full' | 'compact' | 'hidden';
  beam: boolean;
  sound: 'default' | 'none' | 'alert';
}

export interface LootRule {
  name: string;
  enabled: boolean;
  conditions: LootConditions;
  action: LootAction;
}

export type LootPreset = 'all' | 'tier2' | 'tier3' | 'strict';

export interface LootFilter {
  v: 1;
  preset: LootPreset | 'custom';
  rules: LootRule[];
}

export const DEFAULT_LOOT_FILTER: LootFilter = { v: 1, preset: 'all', rules: [] };
