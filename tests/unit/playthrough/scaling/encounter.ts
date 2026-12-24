/** A short, mortal equipment comparison. No gear pickups or equipment changes mid-fight. */
import { createSim, destroySim, type SimInternal } from '../../../../src/sim/create';
import { TILESET_ECOLOGIES } from '../../../../src/sim/enemies/ecology';
import type { WeaponClass } from '../../../../src/sim/items';
import { registerLiveBoss } from '../../../../src/sim/systems/bossChoreography';
import { spawnEnemy } from '../../../../src/sim/systems/combat';
import { initializeLiveEnemies } from '../../../../src/sim/systems/enemies';
import { enterFinale, finaleRuntime } from '../../../../src/sim/systems/finaleRuntime';
import { must } from '../../../../src/sim/systems/internal';
import {
  computeFloorDifficultyProfile,
  resolveZoneFloorCount,
} from '../../../../src/sim/systems/sectorFloorDescent';
import { Enemy, Health, Position, Run } from '../../../../src/sim/world/traits';
import { type BossMeeting, spawnRecordedBoss } from '../campaign/bossGear';
import { Recorder } from '../campaign/record';
import { ScriptedPlayer } from '../campaign/scriptedPlayer';
import { type Equipment, equipProfile, type Profile, power } from './loadouts';

interface Trial {
  level: number;
  seed: number;
  profile: Profile;
  weapon: WeaponClass;
  kind: 'pack' | 'elite' | 'boss' | 'finale';
  earned: Equipment;
  reactToMarks?: boolean;
  recorded?: BossMeeting;
}

export function encounter({
  level,
  seed,
  profile,
  weapon,
  kind,
  earned,
  recorded,
  reactToMarks = true,
}: Trial) {
  const sim = createSim({ scene: 'reference', seed }) as SimInternal;
  try {
    equipProfile(sim, level, weapon, profile, earned);
    const stats = power(sim);
    if (kind === 'finale') {
      enterFinale(sim, { freeRoam: false, chapterTold: true, sovereignRisen: false });
    } else if (kind === 'boss' && recorded) {
      sim.level.tilesetId = recorded.zoneId;
      spawnRecordedBoss(sim, recorded);
    } else if (kind === 'boss') {
      const zoneId = 'synaptic_cortex';
      sim.level.tilesetId = zoneId;
      const floors = resolveZoneFloorCount(seed, zoneId);
      const floor = computeFloorDifficultyProfile(floors, floors, zoneId);
      const boss = spawnEnemy(sim, 'understudy', 12, 9, {
        pack: 9999,
        elite: false,
        awake: true,
        level,
        hpMult: must(TILESET_ECOLOGIES[zoneId]).boss.hpMult * floor.bossHpMultiplier,
      });
      registerLiveBoss(sim, boss, { zoneId });
    } else {
      const { x, z } = must(sim.player?.get(Position));
      for (const [i, species] of (['runner', 'standin', 'enforcer', 'heretic'] as const).entries()) {
        spawnEnemy(sim, species, x + 3 + i, z + i - 1.5, {
          pack: 10,
          elite: kind === 'elite',
          level,
          awake: true,
        });
      }
    }
    if (kind !== 'boss' || !recorded) initializeLiveEnemies(sim);
    const enemies = [...sim.world.query(Enemy)].map((e) => [
      e.get(Enemy)?.kind,
      e.get(Enemy)?.level,
      e.get(Health)?.max,
    ]);
    const p = new ScriptedPlayer(sim, weapon);
    p.reactToMarks = reactToMarks;
    const recorder = new Recorder(sim);
    let dealt = 0;
    let result: 'won' | 'dead' | 'timeout' = 'timeout';
    const cap = 60 * (kind === 'finale' ? 600 : kind === 'boss' ? 300 : 120);
    for (let i = 0; i < cap; i++) {
      p.play((a) => {
        a.commands = a.commands.filter((c) => c.type === 'useStim');
      });
      recorder.afterStep();
      for (const ev of sim.events) if (ev.type === 'hit' && !ev.player) dealt += ev.amount;
      if (sim.world.get(Run)?.flow === 'dead') {
        result = 'dead';
        break;
      }
      if (
        kind === 'finale'
          ? finaleRuntime(sim)?.finale.core != null
          : kind === 'boss'
            ? recorder.record.bosses[0]?.dead
            : sim.world.query(Enemy).length === 0
      ) {
        result = 'won';
        break;
      }
    }
    const { steps, lost, absorbed, stims, bosses } = recorder.record;
    const hp = Object.values(lost).reduce((a, b) => a + b, 0) - absorbed;
    return {
      level,
      seed,
      profile,
      weapon,
      kind,
      reactToMarks,
      stats,
      enemies,
      result,
      steps,
      dealt,
      hp,
      shield: absorbed,
      stims,
      boss: bosses.at(-1)?.pressure,
    };
  } finally {
    destroySim(sim);
  }
}
