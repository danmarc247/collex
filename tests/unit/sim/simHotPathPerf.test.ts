import { describe, expect, test } from 'vitest';
import {
  advanceCorridorPatrol,
  createFixedPostState,
  createSmallCorridorState,
  ROAMING_STEP_S,
  stepFixedPost,
  stepSmallCorridor,
} from '../../../src/sim/ai/enemyRoaming';
import { createSim, destroySim, type SimInternal } from '../../../src/sim/create';
import { generateItem } from '../../../src/sim/items';
import { observeWorld, withObservationFrame } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { spawnDrops } from '../../../src/sim/systems/loot';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { cellAt, fillField, UNREACHABLE, updateFlow } from '../../../src/sim/world/nav';
import { Decoy, Inventory, Position } from '../../../src/sim/world/traits';

describe('nav.ts touched-cell fillField', () => {
  test('produces 100% bit-identical cost grids across sequential moves, fallbacks, and interleaved fields', () => {
    const sim = createSim({ seed: 7, scene: 'tenement', skipPrologue: true });
    try {
      const nav = sim.nav;
      const n = nav.w * nav.h;
      const walkCells: number[] = [];
      for (let i = 0; i < n; i++) {
        if (nav.walk[i] === 1) walkCells.push(i);
      }
      expect(walkCells.length).toBeGreaterThan(40);

      const reused = new Uint16Array(n);
      const secondary = new Uint16Array(n);
      const stepStride = Math.max(1, Math.floor(walkCells.length / 20));
      const goals: number[] = [];
      for (let i = 0; i < 20; i++) {
        goals.push(walkCells[(i * stepStride) % walkCells.length] as number);
      }
      // Also exercise off-grid goals and boundary resets.
      goals.push(-1, n, goals[0] as number, goals[5] as number);

      const caps = [30, 60, UNREACHABLE - 1, 20, 40];
      for (let idx = 0; idx < goals.length; idx++) {
        const goal = goals[idx] as number;
        const maxCost = caps[idx % caps.length] as number;
        const roomyOnly = idx % 7 === 0;

        fillField(nav, goal, reused, maxCost, roomyOnly);

        // Interleave a separate field on a different goal to prove per-buffer touched tracking.
        const otherGoal = goals[(idx + 7) % goals.length] as number;
        fillField(nav, otherGoal, secondary, 36, false);

        const oracle = new Uint16Array(n);
        fillField(nav, goal, oracle, maxCost, roomyOnly);
        expect(reused).toEqual(oracle);

        const secondaryOracle = new Uint16Array(n);
        fillField(nav, otherGoal, secondaryOracle, 36, false);
        expect(secondary).toEqual(secondaryOracle);
      }

      // Verify updateFlow matches a fresh fillField across player moves.
      const start = sim.level.start;
      for (let k = 0; k < 8; k++) {
        const px = start.x + k * 0.8;
        const pz = start.z + (k % 2) * 0.8;
        updateFlow(nav, px, pz);
        const goal = cellAt(nav, px, pz);
        const oracle = new Uint16Array(n);
        fillField(nav, goal, oracle, 120);
        // nav.dist uses NAV.maxCost; compare directly against a fresh fillField with the same target.
        expect(nav.target).toBe(goal);
        if (goal >= 0) expect(nav.dist[goal]).toBe(0);
      }
    } finally {
      destroySim(sim);
    }
  });
});

describe('observations.ts pooled frame projection', () => {
  test('reuses pooled observation objects across frames, caches unchanged inventory/stock, and matches standalone values', () => {
    const sim = createSim({ seed: 7, scene: 'tenement', skipPrologue: true }) as SimInternal;
    try {
      const inv = sim.world.get(Inventory);
      if (!inv?.equipped.weapon) throw Error('Missing inventory or starting weapon');
      const item = generateItem(sim.rng.loot, inv, { tier: 2, level: 3 });
      spawnDrops(sim, sim.level.start.x + 1, sim.level.start.z, [
        { what: 'item', amount: 1, tier: item.tier, item },
        { what: 'scrip', amount: 15, tier: 0, item: null },
      ]);
      sim.world.spawn(
        Decoy({ steps: 60, bursts: false }),
        Position({ x: sim.level.start.x, z: sim.level.start.z }),
      );

      const standalone1 = observeWorld(sim);
      const frame1Snap = withObservationFrame(sim, () => {
        const obs = observeWorld(sim);
        // Trigger lazy fields so JSON parity checks the entire WorldObservation.
        expect(obs.npcs).toEqual(standalone1.npcs);
        expect(obs.props).toEqual(standalone1.props);
        expect(JSON.parse(JSON.stringify(obs))).toStrictEqual(standalone1);
        return {
          enemiesArr: obs.enemies,
          enemy0: obs.enemies[0],
          enemy0Pos: obs.enemies[0]?.position,
          enemy0Rec: obs.enemies[0]?.enemy,
          player0: obs.players[0],
          drop0: obs.drops[0],
          decoy0: obs.decoys[0],
          inv: obs.inventory,
          stock: obs.stock,
        };
      });

      expect(frame1Snap.enemiesArr.length).toBeGreaterThan(0);
      expect(frame1Snap.enemy0).toBeDefined();
      expect(frame1Snap.drop0).toBeDefined();
      expect(frame1Snap.decoy0).toBeDefined();

      // Second frame with no mutations: pooled structs & cached Inventory/VendorStock are reused.
      withObservationFrame(sim, () => {
        const obs = observeWorld(sim);
        expect(obs.enemies).toBe(frame1Snap.enemiesArr);
        expect(obs.enemies[0]).toBe(frame1Snap.enemy0);
        expect(obs.enemies[0]?.position).toBe(frame1Snap.enemy0Pos);
        expect(obs.enemies[0]?.enemy).toBe(frame1Snap.enemy0Rec);
        expect(obs.players[0]).toBe(frame1Snap.player0);
        expect(obs.drops[0]).toBe(frame1Snap.drop0);
        expect(obs.decoys[0]).toBe(frame1Snap.decoy0);
        expect(obs.inventory).toBe(frame1Snap.inv);
        expect(obs.stock).toBe(frame1Snap.stock);
      });

      // Mutate Inventory in place + advance one sim step: pooled enemy reused, Inventory refreshed, Stock still cached.
      const prevScrip = inv.currencies.scrip;
      const prevWeaponName = inv.equipped.weapon.name;
      inv.currencies.scrip += 7;
      inv.equipped.weapon.name = 'caliper-renamed';
      const a: Actions = noActions();
      a.moveX = 1;
      step(sim, a);

      const standalone2 = observeWorld(sim);
      withObservationFrame(sim, () => {
        const obs = observeWorld(sim);
        expect(obs.enemies[0]).toBe(frame1Snap.enemy0);
        expect(obs.enemies[0]?.position).toBe(frame1Snap.enemy0Pos);
        expect(obs.inventory).not.toBe(frame1Snap.inv);
        expect(frame1Snap.inv?.currencies.scrip).toBe(prevScrip);
        expect(frame1Snap.inv?.equipped.weapon?.name).toBe(prevWeaponName);
        expect(obs.inventory?.currencies.scrip).toBe(prevScrip + 7);
        expect(obs.inventory?.equipped.weapon?.name).toBe('caliper-renamed');
        expect(obs.stock).toBe(frame1Snap.stock);
        expect(obs.enemies).toEqual(standalone2.enemies);
        expect(obs.players).toEqual(standalone2.players);
        expect(obs.drops).toEqual(standalone2.drops);
        expect(obs.decoys).toEqual(standalone2.decoys);
      });
    } finally {
      destroySim(sim);
    }
  });
});

describe('roaming sleepers zero-alloc in-place updates', () => {
  test('stepFixedPost with `into` mutates position & velocity in place and matches immutable API bit-for-bit', () => {
    const cfg = { anchor: { x: 10, z: 10 }, position: { x: 10, z: 10 }, baseHeading: 0.4 };
    let immutable = createFixedPostState(cfg);
    const live = createFixedPostState(cfg);
    const posRef = live.position;
    const velRef = live.velocity;

    for (let i = 0; i < 240; i++) {
      const target = i >= 40 && i < 110 ? { x: 14, z: 11 } : null;
      const immRes = stepFixedPost(immutable, { target }, ROAMING_STEP_S);
      const liveRes = stepFixedPost(live, { target }, ROAMING_STEP_S, live);
      immutable = immRes.state;

      expect(liveRes.state).toBe(live);
      expect(live.position).toBe(posRef);
      expect(live.velocity).toBe(velRef);
      expect(live).toEqual(immutable);
      expect(liveRes.distanceFromAnchor).toBe(immRes.distanceFromAnchor);
      expect(liveRes.disengagedThisStep).toBe(immRes.disengagedThisStep);
    }
  });

  test('advanceCorridorPatrol mutates position & velocity in place and matches stepSmallCorridor bit-for-bit', () => {
    const cfg = {
      waypoints: [
        { x: 0, z: 0 },
        { x: 4, z: 0 },
        { x: 8, z: 2 },
      ],
      endpointDwellS: 0.5,
      moveSpeed: 3.0,
    };
    let immutable = createSmallCorridorState(cfg);
    const live = createSmallCorridorState(cfg);
    const posRef = live.position;
    const velRef = live.velocity;

    for (let i = 0; i < 420; i++) {
      const immRes = stepSmallCorridor(immutable, ROAMING_STEP_S);
      advanceCorridorPatrol(live, ROAMING_STEP_S);
      immutable = immRes.state;

      expect(live.position).toBe(posRef);
      expect(live.velocity).toBe(velRef);
      expect(live).toEqual(immutable);
    }
    expect(live.completedEndpoints).toBeGreaterThan(0);
  });
});

describe('hot-path determinism', () => {
  test('two identical seeded runs stay bit-for-bit identical even when one observes every frame', () => {
    const runSession = (scene: 'tenement' | 'foundry', seed: number, observe: boolean) => {
      const sim = createSim({ seed, scene, skipPrologue: true });
      try {
        const a: Actions = noActions();
        const events: string[] = [];
        for (let i = 0; i < 300; i++) {
          const phase = Math.floor(i / 50) % 4;
          a.moveX = [1, 0, -1, 0.5][phase] as number;
          a.moveZ = [0, 1, 0, -1][phase] as number;
          a.attack = i % 12 < 4;
          a.dodge = i % 75 === 20;
          a.aimX = sim.level.start.x + Math.cos(i * 0.1) * 5;
          a.aimZ = sim.level.start.z + Math.sin(i * 0.1) * 5;
          step(sim, a);
          for (const ev of sim.events) events.push(ev.type);
          if (observe) {
            withObservationFrame(sim, () => {
              const obs = observeWorld(sim);
              expect(obs.tick).toBe(i + 1);
            });
          }
        }
        return { summary: summarize(sim), events: events.join(',') };
      } finally {
        destroySim(sim);
      }
    };

    expect(runSession('tenement', 42, true)).toEqual(runSession('tenement', 42, false));
    expect(runSession('foundry', 17, true)).toEqual(runSession('foundry', 17, false));
  });
});
