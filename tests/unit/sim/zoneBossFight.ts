/** A scripted player with gear of the zone's level against the zone boss. */

import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { BOSS_LEVEL_DELTA } from '../../../src/sim/enemies/enemyLevelScaling';
import type { WeaponClass } from '../../../src/sim/items/types';
import {
  sector1Adapter,
  sector2Adapter,
  sector3Adapter,
  sector4Adapter,
  sector5Adapter,
} from '../../../src/sim/sectors';
import { registerLiveBoss } from '../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../src/sim/systems/combat';
import { refreshStats } from '../../../src/sim/systems/flow';
import {
  computeFloorDifficultyProfile,
  resolveZoneFloorCount,
} from '../../../src/sim/systems/sectorFloorDescent';
import { assignSkillToSlot } from '../../../src/sim/systems/skills';
import { inv, must } from './helpers';
import { alive, equipFighter, type Fighter, fightStep } from './scriptedFighter';

/** The player gains about two levels in a zone before its boss (campaign-zone-level-table.md). */
const LEVELS_GAINED_IN_ZONE = 2;
const SECTORS = [sector1Adapter, sector2Adapter, sector3Adapter, sector4Adapter, sector5Adapter];

function zoneLevel(zoneId: string): number {
  for (const sector of SECTORS) {
    const zone = sector.zones.find((z) => z.id === zoneId);
    if (zone) return zone.targetLevel;
  }
  throw new Error(`unknown zone ${zoneId}`);
}

export function fightSeconds(
  zoneId: string,
  weapon: WeaponClass,
  seed: number,
  skills: boolean | 'cryo_vent' = false,
): number {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  // so the abilities of the boss and its helpers run, as in play
  sim.level.tilesetId = zoneId;
  const level = zoneLevel(zoneId);
  const fighter: Fighter = {
    weapon,
    level: level + LEVELS_GAINED_IN_ZONE,
    tier: level < 3 ? 1 : level < 5 ? 2 : 3,
    skills: Boolean(skills),
  };
  equipFighter(sim, fighter);
  if (skills === 'cryo_vent') {
    const bag = inv(sim);
    for (const item of Object.values(bag.equipped)) if (item) item.grantedSkills = [];
    must(bag.equipped.head).grantedSkills = [skills];
    refreshStats(sim);
    // A Rare helmet can carry a reserve action that is never bound automatically.
    if (!assignSkillToSlot(sim, 0, skills)) throw Error('Could not bind Cryo Vent for the cold comparison');
  }
  const floors = resolveZoneFloorCount(seed, zoneId);
  const profile = computeFloorDifficultyProfile(floors, floors, zoneId);
  const boss = spawnEnemy(sim, 'understudy', 12, 9, {
    pack: 9999,
    elite: false,
    level: level + BOSS_LEVEL_DELTA,
    awake: true,
    hpMult: must(TILESET_ECOLOGIES[zoneId]).boss.hpMult * profile.bossHpMultiplier,
  });
  registerLiveBoss(sim, boss, { zoneId });
  let n = 0;
  while (n < 60 * 300 && alive(sim, boss)) fightStep(sim, boss, fighter, n++);
  destroySim(sim);
  return n < 60 * 300 ? n / 60 : Number.POSITIVE_INFINITY;
}
