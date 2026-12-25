/**
 * Active campaign crowd combat benchmark: 60-80 awake enemies, continuous kills & drops,
 * shotgun/piercing projectiles, elemental ailments & combos, and Sector 4 / Sector 5 behaviours.
 */
import type { Entity } from 'koota';
import { expect, test } from 'vitest';
import { createSim, destroySim, type SimInternal } from '../../src/sim/create';
import type { EnemyKind } from '../../src/sim/level/schema';
import { step } from '../../src/sim/step';
import { applyEnemyAilmentBuildup } from '../../src/sim/systems/ailmentCombos';
import { spawnEnemy } from '../../src/sim/systems/combat';
import { deploySector1Zone } from '../../src/sim/systems/flow';
import { deployLateZone } from '../../src/sim/systems/lateSectorFlow';
import { type Actions, noActions } from '../../src/sim/world/actions';
import {
  Enemy,
  Facing,
  Health,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../../src/sim/world/traits';

const KINDS: readonly EnemyKind[] = ['standin', 'runner', 'drone', 'enforcer', 'heretic'];

function meanMs<K extends string>(
  results: { get(name: K): { latency?: { mean: number; p50?: number; p99?: number } } | undefined },
  name: K,
): number {
  const mean = results.get(name)?.latency?.mean;
  if (mean === undefined) throw new Error(`Missing benchmark result: ${name}`);
  return mean;
}

function makeInvulnerable(sim: SimInternal): void {
  const pe = sim.player;
  const P = pe?.get(Player);
  if (pe && P) pe.set(Player, { ...P, iframes: 1e9 });
}

function wakeClusterAroundPlayer(sim: SimInternal, targetCount: number, hpOverride?: number): void {
  const pPos = sim.player?.get(Position) ?? sim.level.start;
  const existing = sim.world.query(Enemy);
  let awake = 0;
  for (let i = 0; i < existing.length && awake < targetCount; i++) {
    const e = existing[i] as Entity;
    const E = e.get(Enemy);
    if (!E) continue;
    e.set(Enemy, { ...E, awake: true, state: 'chase' });
    if (hpOverride !== undefined) {
      e.set(Health, { hp: hpOverride, max: hpOverride });
    }
    awake++;
  }
  for (let i = awake; i < targetCount; i++) {
    const ang = (i / targetCount) * Math.PI * 2;
    const dist = 3 + (i % 7);
    const e = spawnEnemy(
      sim,
      KINDS[i % KINDS.length] as EnemyKind,
      pPos.x + Math.sin(ang) * dist,
      pPos.z + Math.cos(ang) * dist,
      { pack: 100 + (i % 8), elite: i % 9 === 0, level: 20, awake: true },
    );
    if (hpOverride !== undefined) e.set(Health, { hp: hpOverride, max: hpOverride });
  }
}

function fireShotgunPiercingVolley(sim: SimInternal, angleBase: number): void {
  const pPos = sim.player?.get(Position);
  if (!pPos) return;
  for (let pellet = -2; pellet <= 2; pellet++) {
    const angle = angleBase + pellet * 0.12;
    const speed = 26;
    const shot = sim.world.spawn(
      Projectile({ kind: 'round', fromPlayer: true, damage: 140, ttl: 24, radius: 0.18, crit: false }),
      Position({ x: pPos.x, z: pPos.z }),
      PrevPosition({ x: pPos.x, z: pPos.z }),
      Velocity({ x: Math.sin(angle) * speed, z: Math.cos(angle) * speed }),
      Facing({ angle, prev: angle }),
    );
    sim.projExtra.set(shot, {
      pierce: 2,
      hits: [],
      knockback: 0.25,
      stagger: 25,
      sx: pPos.x,
      sz: pPos.z,
      tx: pPos.x,
      tz: pPos.z,
      total: 24,
      source: 0,
    });
  }
}

function createSector1KillCrowd(): { sim: SimInternal; tick: () => void } {
  const sim = createSim({ seed: 31, scene: 'hub', skipPrologue: true }) as SimInternal;
  deploySector1Zone(sim, 'corroded_noir');
  makeInvulnerable(sim);
  wakeClusterAroundPlayer(sim, 72, 120);
  const actions: Actions = noActions();
  actions.attack = true;
  let t = 0;
  return {
    sim,
    tick: () => {
      t++;
      const pPos = sim.player?.get(Position) ?? sim.level.start;
      actions.moveX = Math.sin(t / 30);
      actions.moveZ = Math.cos(t / 30);
      actions.aimX = pPos.x + Math.sin(t / 8) * 5;
      actions.aimZ = pPos.z + Math.cos(t / 8) * 5;
      if (t % 4 === 0) fireShotgunPiercingVolley(sim, t * 0.25);
      // Replenish killed enemies so steady-state combat keeps 65-75 active enemies + drops + kills.
      if (t % 12 === 0 && sim.world.query(Enemy).length < 65) {
        const ang = (t % 16) * (Math.PI / 8);
        const e = spawnEnemy(
          sim,
          KINDS[t % KINDS.length] as EnemyKind,
          pPos.x + Math.sin(ang) * 5,
          pPos.z + Math.cos(ang) * 5,
          {
            pack: 200,
            elite: t % 36 === 0,
            level: 10,
            awake: true,
          },
        );
        e.set(Health, { hp: 120, max: 120 });
      }
      step(sim, actions);
    },
  };
}

function createAilmentComboCrowd(): { sim: SimInternal; tick: () => void } {
  const sim = createSim({ seed: 37, scene: 'reference', skipPrologue: true }) as SimInternal;
  makeInvulnerable(sim);
  wakeClusterAroundPlayer(sim, 70, 50000);
  const enemies = sim.world.query(Enemy);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i] as Entity;
    applyEnemyAilmentBuildup(sim, e, 'burn', 120, 'bench', { allowCombo: false });
    if (i % 2 === 0) applyEnemyAilmentBuildup(sim, e, 'cryo', 120, 'bench', { allowCombo: false });
    if (i % 3 === 0) applyEnemyAilmentBuildup(sim, e, 'shock', 120, 'bench', { allowCombo: false });
  }
  const actions: Actions = noActions();
  actions.attack = true;
  let t = 0;
  return {
    sim,
    tick: () => {
      t++;
      const pPos = sim.player?.get(Position) ?? sim.level.start;
      actions.moveX = Math.sin(t / 35);
      actions.moveZ = Math.cos(t / 35);
      actions.aimX = pPos.x + Math.sin(t / 9) * 4;
      actions.aimZ = pPos.z + Math.cos(t / 9) * 4;
      if (t % 6 === 0) fireShotgunPiercingVolley(sim, t * 0.2);
      step(sim, actions);
    },
  };
}

function createLateSectorCrowd(zoneId: 'frost_monolith' | 'synaptic_cortex'): {
  sim: SimInternal;
  tick: () => void;
} {
  const sim = createSim({ seed: 43, scene: 'hub', skipPrologue: true }) as SimInternal;
  deployLateZone(sim, zoneId, { ignoreZoneLocks: true });
  makeInvulnerable(sim);
  wakeClusterAroundPlayer(sim, 70);
  const actions: Actions = noActions();
  actions.attack = true;
  let t = 0;
  return {
    sim,
    tick: () => {
      t++;
      const pPos = sim.player?.get(Position) ?? sim.level.start;
      actions.moveX = Math.sin(t / 40);
      actions.moveZ = Math.cos(t / 40);
      actions.aimX = pPos.x + Math.sin(t / 11) * 5;
      actions.aimZ = pPos.z + Math.cos(t / 11) * 5;
      if (t % 5 === 0) fireShotgunPiercingVolley(sim, t * 0.3);
      step(sim, actions);
    },
  };
}

test('active campaign crowd combat (60-80 awake, kills, projectiles, ailments, Sectors 4 & 5)', async ({
  bench,
}) => {
  const s1Kills = createSector1KillCrowd();
  const ailments = createAilmentComboCrowd();
  const sector4 = createLateSectorCrowd('frost_monolith');
  const sector5 = createLateSectorCrowd('synaptic_cortex');

  const results = await bench.compare(
    bench('Sector 1 crowd + kills + piercing volleys (72 enemies)', s1Kills.tick),
    bench('Elemental ailment & combo crowd (70 afflicted enemies)', ailments.tick),
    bench('Sector 4 frost_monolith active crowd (70 awake)', sector4.tick),
    bench('Sector 5 synaptic_cortex active crowd (70 awake)', sector5.tick),
  );

  for (const name of [
    'Sector 1 crowd + kills + piercing volleys (72 enemies)',
    'Elemental ailment & combo crowd (70 afflicted enemies)',
    'Sector 4 frost_monolith active crowd (70 awake)',
    'Sector 5 synaptic_cortex active crowd (70 awake)',
  ] as const) {
    expect(meanMs(results, name)).toBeLessThan(4);
  }

  destroySim(s1Kills.sim);
  destroySim(ailments.sim);
  destroySim(sector4.sim);
  destroySim(sector5.sim);
});
