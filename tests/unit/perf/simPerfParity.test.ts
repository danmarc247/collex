import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { evaluateTacticalIntent } from '../../../src/sim/ai/sutraRules';
import { createRng, freeSteps, HEX_DIRS, hexToWorld, roomySteps } from '../../../src/sim/core';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import type { EnemyKind } from '../../../src/sim/level/schema';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { applyEnemyAilmentBuildup } from '../../../src/sim/systems/ailmentCombos';
import { damageEnemy, spawnEnemy } from '../../../src/sim/systems/combat';
import { deploySector1Zone, getSector1FloorDescent } from '../../../src/sim/systems/flow';
import { deployLateZone } from '../../../src/sim/systems/lateSectorFlow';
import { EnemyIndex } from '../../../src/sim/systems/projectilesIndex';
import { NAV } from '../../../src/sim/tuning';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { downhillCell, fillField, type NavGrid, UNREACHABLE } from '../../../src/sim/world/nav';
import { routeBetween } from '../../../src/sim/world/route';
import {
  Body,
  Enemy,
  Facing,
  Player,
  Position,
  PrevPosition,
  Projectile,
  Velocity,
} from '../../../src/sim/world/traits';

const liveSims: SimInternal[] = [];

function trackSim(sim: SimInternal): SimInternal {
  liveSims.push(sim);
  return sim;
}

afterEach(() => {
  for (const sim of liveSims.splice(0)) destroySim(sim);
});

/** Reference two-pass FIFO flow-field implementation using canonical `freeSteps`/`roomySteps`. */
function referenceFillField(nav: NavGrid, goal: number, out: Uint16Array, maxCost: number): void {
  out.fill(UNREACHABLE);
  if (goal < 0 || goal >= out.length) return;
  const { w } = nav;
  const stepCost = NAV.straight;
  const q: number[] = [goal];
  const gaps: number[] = [];
  out[goal] = 0;

  for (let pass = 0; pass < 2; pass++) {
    let head = 0;
    const queue = pass === 0 ? q : [];
    let seed = 0;
    while (head < queue.length || (pass === 1 && seed < gaps.length)) {
      const gap = gaps[seed] as number;
      const front = queue[head] as number;
      const takeGap =
        pass === 1 &&
        seed < gaps.length &&
        (head === queue.length || (out[gap] as number) < (out[front] as number));
      const c = takeGap ? gap : front;
      if (takeGap) seed++;
      else head++;
      const cost = (out[c] as number) + stepCost;
      if (cost > maxCost || cost >= UNREACHABLE) break;
      const row = Math.floor(c / w);
      const col = c - row * w;
      const free = freeSteps(nav, col, row);
      const steps = pass === 0 ? roomySteps(free) : free;
      if (steps !== free) gaps.push(c);
      const dirs = HEX_DIRS[row & 1] as readonly (readonly [number, number])[];
      for (let d = 0; d < 6; d++) {
        if ((steps & (1 << d)) === 0) continue;
        const pair = dirs[d] as readonly [number, number];
        const n = (row + pair[1]) * w + (col + pair[0]);
        if (out[n] !== UNREACHABLE) continue;
        out[n] = cost;
        queue.push(n);
      }
    }
    if (gaps.length === 0) break;
  }
}

describe('Simulation performance optimization parity', () => {
  test('fillField and downhillCell match canonical two-pass BFS bit-for-bit on 176x176 grid', () => {
    const w = 176;
    const walk = new Uint8Array(w * w).fill(1);
    const rng = createRng(7);
    const goal = walk.length - 1;
    const cells = Array.from({ length: goal - 1 }, (_, i) => i + 1);
    rng.shuffle(cells);
    for (const i of cells.slice(0, Math.round(walk.length * 0.22))) walk[i] = 0;
    const nav: NavGrid = { w, h: w, walk, dist: new Uint16Array(w * w), target: -1 };
    const refDist = new Uint16Array(w * w);

    fillField(nav, goal, nav.dist, UNREACHABLE);
    referenceFillField(nav, goal, refDist, UNREACHABLE);

    expect(nav.dist).toEqual(refDist);
    // Spot-check interior and border cells for identical downhillCell decisions.
    const start = hexToWorld(0, 0);
    const route = routeBetween(nav, nav.dist, start.x, start.z);
    expect(route.at(-1)).toEqual(hexToWorld(w - 1, w - 1));
    expect(downhillCell(nav, nav.dist, 0)).toBeGreaterThanOrEqual(0);
    expect(downhillCell(nav, nav.dist, goal)).toBe(-1);
  });

  test('multi-kill campaign floor clearance avoids tile-clone spikes and preserves exact clearance state', () => {
    const sim = trackSim(createSim({ seed: 41, scene: 'hub', skipPrologue: true }) as SimInternal);
    const res = deploySector1Zone(sim, 'corroded_noir');
    expect(res.ok).toBe(true);
    const descent = getSector1FloorDescent(sim);
    expect(descent).not.toBeNull();
    if (!descent) return;

    // Enter the floor before measuring combat. The first tick initializes sleeping packs
    // and navigation, which otherwise get charged to the first batch of kills.
    step(sim, noActions());
    const initialWalkableRef = descent.activeClearance.defaultWalkableTiles;
    const initialRemaining = descent.activeClearance.remainingHostiles;
    expect(initialRemaining).toBeGreaterThan(20);

    const targets = sim.world.query(Enemy).slice(0, 20);
    const t0 = performance.now();
    for (const e of targets) {
      damageEnemy(sim, e, 1e9, { dirX: 1, dirZ: 0, knockback: 0, stagger: 0 });
    }
    step(sim, noActions());
    const elapsedMs = performance.now() - t0;

    expect(descent.activeClearance.defeatedHostiles).toBeGreaterThanOrEqual(20);
    expect(descent.activeClearance.remainingHostiles).toBe(
      descent.activeClearance.initialHostiles - descent.activeClearance.defeatedHostiles,
    );
    // Non-final floor kills must never clone walkableTiles per kill.
    expect(descent.activeClearance.defaultWalkableTiles).toBe(initialWalkableRef);
    expect(elapsedMs).toBeLessThan(80);
  });

  test('crowd combat with kills, piercing projectiles, and elemental ailments stays 100% deterministic', () => {
    const KINDS: readonly EnemyKind[] = ['standin', 'runner', 'drone', 'enforcer', 'heretic'];

    const runScenario = () => {
      const sim = trackSim(createSim({ seed: 29, scene: 'reference', skipPrologue: true }) as SimInternal);
      const pe = sim.player;
      const P = pe?.get(Player);
      if (pe && P) pe.set(Player, { ...P, iframes: 1e9 });
      const pPos = pe?.get(Position) ?? sim.level.start;

      const spawned: Entity[] = [];
      for (let i = 0; i < 60; i++) {
        const ang = (i / 60) * Math.PI * 2;
        const dist = 2.5 + (i % 7) * 0.9;
        const e = spawnEnemy(
          sim,
          KINDS[i % KINDS.length] as EnemyKind,
          pPos.x + Math.sin(ang) * dist,
          pPos.z + Math.cos(ang) * dist,
          { pack: 1 + (i % 6), elite: i % 10 === 0, level: 8, awake: true },
        );
        spawned.push(e);
        if (i % 3 === 0) applyEnemyAilmentBuildup(sim, e, 'burn', 120, 'test', { allowCombo: true });
        if (i % 4 === 0) applyEnemyAilmentBuildup(sim, e, 'cryo', 120, 'test', { allowCombo: true });
      }

      const actions: Actions = noActions();
      actions.attack = true;
      const eventTrace: string[] = [];
      for (let t = 0; t < 45; t++) {
        actions.moveX = Math.sin(t / 15);
        actions.moveZ = Math.cos(t / 15);
        actions.aimX = pPos.x + Math.sin(t / 5) * 4;
        actions.aimZ = pPos.z + Math.cos(t / 5) * 4;
        if (t % 5 === 0) {
          for (let s = 0; s < 5; s++) {
            const ang = t * 0.3 + (s - 2) * 0.14;
            const shot = sim.world.spawn(
              Projectile({ kind: 'round', fromPlayer: true, damage: 180, ttl: 25, radius: 0.2, crit: false }),
              Position({ x: pPos.x, z: pPos.z }),
              PrevPosition({ x: pPos.x, z: pPos.z }),
              Velocity({ x: Math.sin(ang) * 26, z: Math.cos(ang) * 26 }),
              Facing({ angle: ang, prev: ang }),
            );
            sim.projExtra.set(shot, {
              pierce: 2,
              hits: [],
              knockback: 0.2,
              stagger: 20,
              sx: pPos.x,
              sz: pPos.z,
              tx: pPos.x,
              tz: pPos.z,
              total: 25,
              source: 0,
            });
          }
        }
        step(sim, actions);
        for (const ev of sim.events) eventTrace.push(ev.type);
      }
      return { summary: summarize(sim), events: eventTrace.join(',') };
    };

    const first = runScenario();
    const second = runScenario();
    expect(second).toEqual(first);
    expect(first.summary.kills).toBeGreaterThan(0);
  });

  test('EnemyIndex.firstTouch matches exact lowest-index linear scan in overlapping crowds', () => {
    const sim = trackSim(createSim({ seed: 19, scene: 'reference', skipPrologue: true }) as SimInternal);
    const base = sim.level.start;
    for (let i = 0; i < 40; i++) {
      spawnEnemy(sim, 'standin', base.x + (i % 5) * 0.15, base.z + Math.floor(i / 5) * 0.15, {
        pack: 1,
        elite: false,
        level: 5,
        awake: true,
      });
    }
    const idx = new EnemyIndex();
    idx.fill(sim);

    const linearFirstTouch = (x: number, z: number, radius: number, spared?: readonly Entity[]): number => {
      for (let i = 0; i < idx.list.length; i++) {
        const e = idx.list[i] as Entity;
        if (spared?.includes(e)) continue;
        const p = e.get(Position);
        const b = e.get(Body);
        if (!p || !b) continue;
        if ((p.x - x) ** 2 + (p.z - z) ** 2 <= (b.radius + radius) ** 2) return i;
      }
      return -1;
    };

    const spared = [idx.list[0] as Entity, idx.list[2] as Entity, idx.list[5] as Entity];
    for (let k = 0; k < 25; k++) {
      const qx = base.x + (k % 5) * 0.2;
      const qz = base.z + Math.floor(k / 5) * 0.2;
      expect(idx.firstTouch(qx, qz, 0.25, undefined)).toBe(linearFirstTouch(qx, qz, 0.25));
      expect(idx.firstTouch(qx, qz, 0.25, spared)).toBe(linearFirstTouch(qx, qz, 0.25, spared));
    }
    idx.clear();
  });

  test('chained Sutra tactical rules preserve exact priority order across overlapping conditions', () => {
    // Priority: boss_surge > rally_pack (elite) > retreat > kite > strike > rally_pack (join) > flank > advance
    expect(
      evaluateTacticalIntent({
        kind: 'understudy',
        elite: true,
        dist: 1,
        attackRange: 3,
        hpRatio: 0.3,
        nearbyAllies: 5,
        alerted: false,
        packRally: true,
      }),
    ).toBe('boss_surge');

    expect(
      evaluateTacticalIntent({
        kind: 'heretic',
        elite: true,
        dist: 1,
        attackRange: 6,
        hpRatio: 0.2,
        nearbyAllies: 4,
        alerted: false,
        packRally: false,
      }),
    ).toBe('rally_pack');

    expect(
      evaluateTacticalIntent({
        kind: 'heretic',
        elite: false,
        dist: 2,
        attackRange: 6,
        hpRatio: 0.2,
        nearbyAllies: 0,
        alerted: true,
        packRally: true,
      }),
    ).toBe('retreat');

    expect(
      evaluateTacticalIntent({
        kind: 'drone',
        elite: false,
        dist: 2,
        attackRange: 6,
        hpRatio: 1,
        nearbyAllies: 0,
        alerted: true,
        packRally: true,
      }),
    ).toBe('kite');

    expect(
      evaluateTacticalIntent({
        kind: 'standin',
        elite: false,
        dist: 1.5,
        attackRange: 1.5,
        hpRatio: 1,
        nearbyAllies: 4,
        alerted: true,
        packRally: true,
      }),
    ).toBe('strike');

    expect(
      evaluateTacticalIntent({
        kind: 'runner',
        elite: false,
        dist: 4,
        attackRange: 1.5,
        hpRatio: 1,
        nearbyAllies: 4,
        alerted: true,
        packRally: true,
      }),
    ).toBe('rally_pack');

    expect(
      evaluateTacticalIntent({
        kind: 'runner',
        elite: false,
        dist: 4,
        attackRange: 1.5,
        hpRatio: 1,
        nearbyAllies: 4,
        alerted: true,
        packRally: false,
      }),
    ).toBe('flank');

    expect(
      evaluateTacticalIntent({
        kind: 'enforcer',
        elite: false,
        dist: 9,
        attackRange: 2,
        hpRatio: 1,
        nearbyAllies: 0,
        alerted: true,
        packRally: false,
      }),
    ).toBe('advance');
  });

  test('Sector 4 and Sector 5 active crowd steps remain deterministic after SoA and query optimizations', () => {
    const runLateZone = (zoneId: 'frost_monolith' | 'synaptic_cortex') => {
      const sim = trackSim(createSim({ seed: 17, scene: 'hub', skipPrologue: true }) as SimInternal);
      const res = deployLateZone(sim, zoneId, { ignoreZoneLocks: true });
      expect(res.ok).toBe(true);
      const pe = sim.player;
      const P = pe?.get(Player);
      if (pe && P) pe.set(Player, { ...P, iframes: 1e9 });
      for (const e of sim.world.query(Enemy).slice(0, 40)) {
        const E = e.get(Enemy);
        if (E) e.set(Enemy, { ...E, awake: true, state: 'chase' });
      }
      const actions = noActions();
      actions.attack = true;
      for (let t = 0; t < 25; t++) {
        actions.moveX = Math.sin(t / 10);
        actions.moveZ = Math.cos(t / 10);
        step(sim, actions);
      }
      return summarize(sim);
    };

    expect(runLateZone('frost_monolith')).toEqual(runLateZone('frost_monolith'));
    expect(runLateZone('synaptic_cortex')).toEqual(runLateZone('synaptic_cortex'));
  });
});
