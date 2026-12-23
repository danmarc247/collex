import { DEBUG_WEAPONS, type DebugLevel } from '../shared/debugBuilds';
import { generateItem, type Tier } from './items';
import { capTierForLevel } from './items/dynamicRarityScaling';
import { ITEM_SLOTS } from './items/types';
import { createRng } from './rng';
import { type ChassisProfileId, setActiveChassisProfile } from './systems/chassisProfiles';
import { CHASSIS_SKILL_UNLOCKS } from './systems/chassisSkillGrants';
import { refreshStats } from './systems/flowState';
import { inventory, run, type SimInternal } from './systems/internal';
import { xpForLevel } from './systems/rating';
import { assignSkill, createSkillLoadout, getSkillLoadout } from './systems/skills/loadout';
import type { SkillSlotIndex } from './systems/skills/types';
import { Health, Player, Run } from './traits';

// Weapon, helmet, rig, gloves, boots, lanyard. Mix recent drops with older pieces.
const tiers: Record<DebugLevel, readonly Tier[]> = {
  1: [],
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
    if (grant.unlockLevel <= level) assignSkill(loadout, i as SkillSlotIndex, grant.skillId);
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
