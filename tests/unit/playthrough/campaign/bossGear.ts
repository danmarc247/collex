/** What the character wears when a zone boss wakes, and the same fight again in an empty arena. */
import type { Entity } from 'koota';
import { createSim, destroySim } from '../../../../src/sim/create';
import { type InventoryState, ITEM_SLOTS, type Item, type WeaponClass } from '../../../../src/sim/items';
import { isBossInvulnerable, registerLiveBoss } from '../../../../src/sim/systems/bossChoreography';
import {
  enemyMaxHp,
  getEnemyLiveState,
  setEnemyLiveState,
  spawnEnemy,
} from '../../../../src/sim/systems/combat';
import { initializeLiveEnemies } from '../../../../src/sim/systems/enemies';
import { refreshStats } from '../../../../src/sim/systems/flow';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { Enemy, Health, Inventory, Player, Run } from '../../../../src/sim/world/traits';
import { descentOf } from '../../fixtures/campaignRun';
import { ScriptedPlayer } from './scriptedPlayer';

export interface BossMeeting {
  zoneId: string;
  playerLevel: number;
  bossLevel: number;
  bossHealth: number;
  equipped: InventoryState['equipped'];
}

const ARENA_LIMIT_STEPS = 60 * 900;

export function meetBoss(sim: SimInternal, boss: Entity): BossMeeting {
  return {
    zoneId: descentOf(sim)?.zoneId ?? sim.level.zoneId ?? sim.level.tilesetId ?? '',
    playerLevel: sim.world.get(Run)?.level ?? 1,
    bossLevel: boss.get(Enemy)?.level ?? 1,
    bossHealth: boss.get(Health)?.max ?? 1,
    equipped: structuredClone(sim.world.get(Inventory)?.equipped) as InventoryState['equipped'],
  };
}

/** Weapon level and rarity, then the mean level and the rarities of all worn pieces. */
export function gearText(m: BossMeeting): string {
  const worn: Item[] = ITEM_SLOTS.flatMap((slot) => m.equipped[slot] ?? []);
  const mean = worn.reduce((n, i) => n + i.level, 0) / Math.max(1, worn.length);
  const w = m.equipped.weapon;
  const tiers = worn.map((i) => i.tier).join('');
  return `weapon lv ${w?.level} T${w?.tier} +${w?.calibration}, mean lv ${mean.toFixed(1)}, T${tiers}`;
}

/** Seconds until the boss is down in the arena, or null after 15 minutes. The player cannot be hurt. */
export function arenaSeconds(
  m: BossMeeting,
  seed: number,
  weapon: WeaponClass,
  skills: boolean,
): number | null {
  const result = arenaTiming(m, seed, weapon, skills);
  return result ? result.steps / 60 : null;
}

/** Isolated timing with the recorded gear. Only boss phase protection counts as immunity. */
export function arenaTiming(
  m: BossMeeting,
  seed: number,
  weapon: WeaponClass,
  skills: boolean,
): { steps: number; firstHitStep: number | null; firstDamageStep: number; immuneSteps: number } | null {
  const sim = createSim({ seed, scene: 'reference' }) as SimInternal;
  try {
    const run = sim.world.get(Run);
    const inv = sim.world.get(Inventory);
    if (!run || !inv) return null;
    sim.world.set(Run, { ...run, level: m.playerLevel });
    inv.equipped = structuredClone(m.equipped);
    refreshStats(sim);
    const boss = spawnRecordedBoss(sim, m);
    const p = new ScriptedPlayer(sim, weapon);
    p.skills = skills;
    const startHp = boss.get(Health)?.hp ?? 0;
    let firstHitStep: number | null = null;
    let firstDamageStep = 0;
    let immuneSteps = 0;
    for (let steps = 1; steps <= ARENA_LIMIT_STEPS; steps++) {
      const P = sim.player?.get(Player);
      if (P) sim.player?.set(Player, { ...P, iframes: Math.max(P.iframes, 10) });
      if (isBossInvulnerable(sim.world, boss)) immuneSteps++;
      p.play();
      if (
        firstHitStep === null &&
        sim.events.some((e) => e.type === 'hit' && !e.player && e.target === boss && e.amount > 0)
      )
        firstHitStep = steps;
      if (!sim.world.has(boss) || !boss.has(Enemy))
        return { steps, firstHitStep, firstDamageStep: firstDamageStep || steps, immuneSteps };
      if (!firstDamageStep && (boss.get(Health)?.hp ?? startHp) < startHp) firstDamageStep = steps;
    }
    return null;
  } finally {
    destroySim(sim);
  }
}

/** Match the recorded opponent before the mortal and timing trials diverge. */
export function spawnRecordedBoss(sim: SimInternal, m: BossMeeting) {
  const boss = spawnEnemy(sim, 'understudy', 12, 9, {
    pack: 9999,
    elite: false,
    level: m.bossLevel,
    awake: true,
    hpMult: m.bossHealth / enemyMaxHp('understudy', m.bossLevel, false),
  });
  // Reference encounters roll a new level on their first step. Finish that
  // initialization before restoring the recorded fight level and health.
  initializeLiveEnemies(sim);
  const live = getEnemyLiveState(sim.world, boss);
  if (!live) throw new Error('Missing arena boss state');
  setEnemyLiveState(sim.world, boss, { ...live, spawnLevel: m.bossLevel });
  boss.set(Enemy, { level: m.bossLevel });
  boss.set(Health, { hp: m.bossHealth, max: m.bossHealth });
  registerLiveBoss(sim, boss, { zoneId: m.zoneId, isCapstone: m.zoneId === 'amber_dew' });
  return boss;
}
