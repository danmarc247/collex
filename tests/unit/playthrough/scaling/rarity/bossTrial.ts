/** One zone boss against one set of gear, once without dying for the time and once mortal for survival. */
import { createSim, destroySim } from '../../../../../src/sim/create';
import type { InventoryState, WeaponClass } from '../../../../../src/sim/items';
import { refreshStats } from '../../../../../src/sim/systems/flow';
import { must, type SimInternal } from '../../../../../src/sim/systems/internal';
import { Enemy, Health, Inventory, Player, Run } from '../../../../../src/sim/world/traits';
import { spawnRecordedBoss } from '../../campaign/bossGear';
import { Recorder } from '../../campaign/record';
import { ScriptedPlayer } from '../../campaign/scriptedPlayer';
import type { LoggedBoss } from './dropLog';

/** What the enemies are multiplied with, next to the game's own numbers. */
export interface EnemyFactors {
  readonly health: number;
  readonly damage: number;
}
export const SAME_ENEMIES: EnemyFactors = { health: 1, damage: 1 };

const LIMIT_STEPS = 60 * 600;
const STIMS = 3;

export interface TrialSetup {
  readonly seed: number;
  readonly weapon: WeaponClass;
  readonly zone: string;
  readonly boss: LoggedBoss;
  readonly equipped: InventoryState['equipped'];
  readonly enemies: EnemyFactors;
  readonly mortal: boolean;
}

export interface TrialResult {
  readonly result: 'won' | 'dead' | 'timeout';
  readonly seconds: number;
  /** Health lost, in shares of the maximum; stims make more than 1 possible. */
  readonly lost: number;
}

export function bossTrial(t: TrialSetup): TrialResult {
  const sim = createSim({ seed: t.seed, scene: 'reference' }) as SimInternal;
  try {
    sim.world.set(Run, { ...must(sim.world.get(Run)), level: t.boss.playerLevel });
    const inv = must(sim.world.get(Inventory));
    inv.equipped = structuredClone(t.equipped);
    inv.items = [];
    inv.stims = STIMS;
    refreshStats(sim);
    const boss = spawnRecordedBoss(sim, {
      zoneId: t.zone,
      playerLevel: t.boss.playerLevel,
      bossLevel: t.boss.bossLevel,
      bossHealth: Math.round(t.boss.bossHealth * t.enemies.health),
      equipped: t.equipped,
    });
    must(sim.enemyExtra.get(boss)).floorDamage = t.boss.floorDamage * t.enemies.damage;
    const player = new ScriptedPlayer(sim, t.weapon);
    const recorder = new Recorder(sim);
    let steps = 0;
    let result: TrialResult['result'] = 'timeout';
    while (steps < LIMIT_STEPS) {
      steps++;
      const hero = sim.player?.get(Player);
      if (!t.mortal && hero) sim.player?.set(Player, { ...hero, iframes: Math.max(hero.iframes, 10) });
      player.play((a) => {
        a.commands = a.commands.filter((c) => c.type === 'useStim');
      });
      recorder.afterStep();
      if (!sim.world.has(boss) || !boss.has(Enemy)) {
        result = 'won';
        break;
      }
      if (sim.world.get(Run)?.flow === 'dead' || (sim.player?.get(Health)?.hp ?? 0) <= 0) {
        result = 'dead';
        break;
      }
    }
    const lost = Object.values(recorder.record.lost).reduce((n, v) => n + v, 0) - recorder.record.absorbed;
    return { result, seconds: steps / 60, lost };
  } finally {
    destroySim(sim);
  }
}
