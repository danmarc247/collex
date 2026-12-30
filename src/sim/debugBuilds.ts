import { DEBUG_WEAPONS, type DebugLevel } from '../shared/debugBuilds';
import { createRng } from './core';
import { capTierForLevel, generateItem, type Tier } from './items';
import { ITEM_SLOTS } from './items/types';
import {
  assignSkill,
  CHASSIS_SKILL_UNLOCKS,
  type ChassisProfileId,
  createSkillLoadout,
  getSkillLoadout,
  inventory,
  isStarterPairSkill,
  refreshStats,
  run,
  type SimInternal,
  setActiveChassisProfile,
  xpForLevel,
} from './systems';
import type { SkillSlotIndex } from './systems/skills/types';
import { Health, Player, Run } from './world/traits';

// Weapon, helmet, rig, gloves, boots, lanyard. Mix recent drops with older pieces.
const tiers: Record<DebugLevel, readonly Tier[]> = {
  1: [1], // Tier 1 has no affixes.
  5: [2, 1, 2],
  10: [3, 2, 3, 2, 2, 1],
  15: [4, 3, 3, 2, 3, 2],
  20: [5, 3, 4, 3, 3, 4],
  27: [5, 4, 5, 4, 4, 3],
  30: [5, 5, 5, 4, 5, 4],
};
export function applyDebugBuild(sim: SimInternal, profile: ChassisProfileId, level: DebugLevel) {
  const inv = inventory(sim.world);
  const rng = createRng(7000 + level);
  sim.world.set(Run, { ...run(sim.world), level, xp: 0, xpNext: xpForLevel(level) });
  setActiveChassisProfile(sim, profile);
  for (const [i, kind] of ITEM_SLOTS.entries()) {
    const tier = tiers[level][i];
    inv.equipped[kind] = tier
      ? generateItem(rng, inv, {
          level,
          kind,
          tier: capTierForLevel(tier, level),
          weaponClass: kind === 'weapon' ? DEBUG_WEAPONS[profile] : undefined,
        })
      : null;
  }
  const loadout = getSkillLoadout(sim);
  Object.assign(loadout, createSkillLoadout());
  for (const [i, grant] of CHASSIS_SKILL_UNLOCKS[profile].entries()) {
    // The pair of every chassis comes last, onto keys that gear leaves empty.
    if (grant.unlockLevel <= level && !isStarterPairSkill(grant.skillId))
      assignSkill(loadout, i as SkillSlotIndex, grant.skillId);
  }
  // Standard equipment sync fills unclaimed slots from actual item grants.
  refreshStats(sim);
  const player = sim.player;
  const health = player?.get(Health),
    state = player?.get(Player);
  if (player && health && state) {
    player.set(Health, { ...health, hp: health.max });
    player.set(Player, { ...state, energy: state.energyMax });
  }
}
