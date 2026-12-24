import { afterEach, describe, expect, it } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { damageEnemy, enemyMaxHp } from '../../../src/sim/systems/combat';
import {
  deploySector1Zone,
  descendSector1Floor,
  getSector1FloorDescent,
} from '../../../src/sim/systems/flow';
import { weaponDamage } from '../../../src/sim/systems/player';
import { BOSS_SUMMON_TELEGRAPH_STEPS } from '../../../src/sim/systems/sectorClearance';
import { computeSector1PacingProfile } from '../../../src/sim/systems/sectorFloorDescent';
import { SECTOR1_PACING, WEAPONS } from '../../../src/sim/tuning';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { Enemy, Health, Position, Run } from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function makeTestSim(seed = 77): SimInternal {
  const sim = createSim({ seed, scene: 'hub' }) as SimInternal;
  liveSims.push(sim);
  return sim;
}

function killAllLiveEnemies(sim: SimInternal): void {
  for (const e of [...sim.world.query(Enemy)]) {
    damageEnemy(sim, e, 1e9, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
  }
}

function standAtExitAndInteract(sim: SimInternal): void {
  const pe = sim.player;
  if (!pe) throw new Error('missing player');
  pe.set(Position, { x: sim.level.exit.x, z: sim.level.exit.z });
  const a: Actions = noActions();
  a.interact = true;
  step(sim, a);
}

function clearZoneAndReturnToHub(sim: SimInternal): void {
  const descent = getSector1FloorDescent(sim);
  if (!descent) throw new Error('no active Sector 1 floor descent');
  while (descent.currentFloor < descent.totalFloors) {
    killAllLiveEnemies(sim);
    step(sim, noActions());
    standAtExitAndInteract(sim);
  }
  killAllLiveEnemies(sim);
  step(sim, noActions());
  for (let i = 0; i < BOSS_SUMMON_TELEGRAPH_STEPS; i++) {
    step(sim, noActions());
  }
  killAllLiveEnemies(sim);
  step(sim, noActions());
  standAtExitAndInteract(sim);
}

/**
 * Counts how many normal non-crit starter halberd combo hits are required to defeat a live enemy entity.
 * Uses the real `damageEnemy` combat pipeline against the entity's actual spawned `Health`.
 */
function simulateStarterWeaponHitsToKill(
  sim: SimInternal,
  entity: ReturnType<SimInternal['world']['query']>[number],
): number {
  const baseDmg = weaponDamage(sim);
  const mults = WEAPONS.halberd.mult;
  let hits = 0;
  while (hits < 200) {
    const health = entity.get(Health);
    if (!health || health.hp <= 0) break;
    const dmg = baseDmg * (mults[hits % mults.length] ?? 1);
    damageEnemy(sim, entity, dmg, { dirX: 0, dirZ: 1, knockback: 0, stagger: 0 });
    hits += 1;
    const after = entity.get(Health);
    if (!after || after.hp <= 0) break;
  }
  return hits;
}

function comboHitsForHp(hp: number, baseDmg: number): number {
  const mults = WEAPONS.halberd.mult;
  let remaining = hp;
  let hits = 0;
  while (remaining > 0 && hits < 200) {
    remaining -= baseDmg * (mults[hits % mults.length] ?? 1);
    hits += 1;
  }
  return hits;
}

function setPlayerLevel(sim: SimInternal, level: number): void {
  const r = sim.world.get(Run);
  if (!r) throw new Error('missing Run');
  sim.world.set(Run, { ...r, level, xp: 0 });
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) {
    destroySim(sim);
  }
});

describe('Sector 1 combat pacing & tactile TTK (Collex-ywoe.5)', () => {
  it('keeps Zone 1 (corroded_noir) F1–F3 live common enemies in the 2–4 starter hit window (never 1-shot, never > 6)', () => {
    const sim = makeTestSim(77);
    const starterDmg = weaponDamage(sim);
    expect(starterDmg).toBe(24);

    const dep = deploySector1Zone(sim, 'corroded_noir');
    expect(dep.ok).toBe(true);

    for (let floor = 1; floor <= SECTOR1_PACING.corroded_noir.floors; floor++) {
      // Pin player to Lv 1 (starter weapon baseline) so clearing all 400+ floor hostiles in the test
      // harness doesn't inflate player level to Lv 20+ before measuring Floor 2–3 TTK.
      setPlayerLevel(sim, 1);
      const liveCommons = [...sim.world.query(Enemy, Health)].filter((e) => {
        const en = e.get(Enemy);
        return (
          en !== undefined &&
          !en.elite &&
          (en.kind === 'standin' || en.kind === 'runner' || en.kind === 'heretic')
        );
      });
      expect(liveCommons.length).toBeGreaterThan(0);

      for (const kind of ['standin', 'runner', 'heretic'] as const) {
        const sample = liveCommons.find((e) => e.get(Enemy)?.kind === kind);
        if (!sample) continue;
        const hits = simulateStarterWeaponHitsToKill(sim, sample);
        expect(hits, `Zone 1 F${floor} ${kind} must survive hit 1`).toBeGreaterThanOrEqual(2);
        expect(hits, `Zone 1 F${floor} ${kind} must not feel spongy`).toBeLessThanOrEqual(6);
      }

      if (floor < SECTOR1_PACING.corroded_noir.floors) {
        killAllLiveEnemies(sim);
        step(sim, noActions());
        const next = descendSector1Floor(sim);
        expect(next.ok).toBe(true);
      }
    }
  });

  it('keeps Zone 2 (subdeck_media) F1–F4 live common enemies in the steady 2–5 starter hit window', () => {
    const sim = makeTestSim(88);
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    clearZoneAndReturnToHub(sim);

    const dep = deploySector1Zone(sim, 'subdeck_media');
    expect(dep.ok).toBe(true);

    for (let floor = 1; floor <= SECTOR1_PACING.subdeck_media.floors; floor++) {
      // Realistic Zone 2 player level (Lv 3 entering Sub-Deck Media with starter halberd)
      setPlayerLevel(sim, 3);
      const liveCommons = [...sim.world.query(Enemy, Health)].filter((e) => {
        const en = e.get(Enemy);
        return en !== undefined && !en.elite && (en.kind === 'standin' || en.kind === 'runner');
      });
      expect(liveCommons.length).toBeGreaterThan(0);

      for (const kind of ['standin', 'runner'] as const) {
        const sample = liveCommons.find((e) => e.get(Enemy)?.kind === kind);
        if (!sample) continue;
        const hits = simulateStarterWeaponHitsToKill(sim, sample);
        expect(hits, `Zone 2 F${floor} ${kind} must survive hit 1`).toBeGreaterThanOrEqual(2);
        expect(hits, `Zone 2 F${floor} ${kind} should stay within 5 starter hits`).toBeLessThanOrEqual(5);
      }

      if (floor < SECTOR1_PACING.subdeck_media.floors) {
        killAllLiveEnemies(sim);
        step(sim, noActions());
        const next = descendSector1Floor(sim);
        expect(next.ok).toBe(true);
      }
    }
  });

  it('keeps Zone 3 (cyanotype_vault) F1–F5 tactical at 2–5 hits for a Lv 5 player and keeps Zone Bosses challenging', () => {
    const sim = makeTestSim(99);
    expect(deploySector1Zone(sim, 'corroded_noir').ok).toBe(true);
    clearZoneAndReturnToHub(sim);
    expect(deploySector1Zone(sim, 'subdeck_media').ok).toBe(true);
    clearZoneAndReturnToHub(sim);

    // Simulate a Lv 5 player entering Zone 3 with the starter halberd
    const r = sim.world.get(Run);
    if (!r) throw new Error('missing Run');
    sim.world.set(Run, { ...r, level: 5 });

    const dep = deploySector1Zone(sim, 'cyanotype_vault');
    expect(dep.ok).toBe(true);

    for (let floor = 1; floor <= SECTOR1_PACING.cyanotype_vault.floors; floor++) {
      // Realistic Zone 3 player level (Lv 5 entering Cyanotype Vault with starter halberd)
      setPlayerLevel(sim, 5);
      const liveCommons = [...sim.world.query(Enemy, Health)].filter((e) => {
        const en = e.get(Enemy);
        return en !== undefined && !en.elite && (en.kind === 'standin' || en.kind === 'runner');
      });
      expect(liveCommons.length).toBeGreaterThan(0);

      for (const kind of ['standin', 'runner'] as const) {
        const sample = liveCommons.find((e) => e.get(Enemy)?.kind === kind);
        if (!sample) continue;
        const hits = simulateStarterWeaponHitsToKill(sim, sample);
        expect(hits, `Zone 3 F${floor} ${kind} must not be 1-shot`).toBeGreaterThanOrEqual(2);
        expect(hits, `Zone 3 F${floor} ${kind} should stay tactical (<= 5 hits)`).toBeLessThanOrEqual(5);
      }

      if (floor < SECTOR1_PACING.cyanotype_vault.floors) {
        killAllLiveEnemies(sim);
        step(sim, noActions());
        const next = descendSector1Floor(sim);
        expect(next.ok).toBe(true);
      }
    }

    // Final floor boss remains challenging (> 10 hits)
    killAllLiveEnemies(sim);
    step(sim, noActions());
    for (let i = 0; i < BOSS_SUMMON_TELEGRAPH_STEPS; i++) {
      step(sim, noActions());
    }
    const boss = [...sim.world.query(Enemy, Health)].find((e) => e.get(Enemy)?.kind === 'understudy');
    expect(boss).toBeDefined();
    if (boss) {
      const bossHits = simulateStarterWeaponHitsToKill(sim, boss);
      expect(bossHits).toBeGreaterThan(10);
    }
  });

  it('guarantees Lv 1–5 baseline standin and runner enemies across Sector 1 curves take 2–4 starter hits', () => {
    const starterDmg = 24;
    const checks: ReadonlyArray<{
      zone: 'corroded_noir' | 'subdeck_media' | 'cyanotype_vault';
      floor: number;
      level: number;
    }> = [
      { zone: 'corroded_noir', floor: 1, level: 1 },
      { zone: 'corroded_noir', floor: 2, level: 2 },
      { zone: 'corroded_noir', floor: 3, level: 3 },
      { zone: 'subdeck_media', floor: 1, level: 4 },
      { zone: 'subdeck_media', floor: 2, level: 5 },
    ];

    for (const { zone, floor, level } of checks) {
      const profile = computeSector1PacingProfile(zone, floor);
      for (const kind of ['standin', 'runner'] as const) {
        const hp = Math.max(1, Math.round(enemyMaxHp(kind, level, false) * profile.enemyHpMultiplier));
        const hits = comboHitsForHp(hp, starterDmg);
        expect(hits, `${zone} F${floor} Lv${level} ${kind} (${hp} HP)`).toBeGreaterThanOrEqual(2);
        expect(hits, `${zone} F${floor} Lv${level} ${kind} (${hp} HP)`).toBeLessThanOrEqual(4);
      }
    }
  });
});
