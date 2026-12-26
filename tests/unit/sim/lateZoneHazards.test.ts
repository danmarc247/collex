/** Floor hazards of the zones of Sectors IV and V. Tests only place the player and call step(). */
import { afterEach, describe, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { getAilmentState } from '../../../src/sim/systems/ailments';
import { circleFree } from '../../../src/sim/systems/collide';
import { getWorldFloorHazardsState } from '../../../src/sim/systems/floorHazardState';
import type { SimInternal } from '../../../src/sim/systems/internal';
import {
  isMarkedSquare,
  LATE_HAZARD_TUNING,
  LATE_HAZARDS,
  LATE_ZONE_HAZARDS_IN_PLAY,
  type LateHazard,
  readLateZoneHazards,
  setLateZoneHazards,
} from '../../../src/sim/systems/lateZoneHazards';
import { readSector4Behaviours } from '../../../src/sim/systems/sector4Behaviours';
import { noActions } from '../../../src/sim/world/actions';
import { lineOfSight, walkable } from '../../../src/sim/world/nav';
import type { Sim } from '../../../src/sim/world/sim';
import { Enemy, Health, Position } from '../../../src/sim/world/traits';
import { must } from './helpers';

const HP = 1000;
const ZONES = Object.keys(LATE_HAZARDS);
const sims: Sim[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
});

function zone(id: string, on?: boolean, seed = 7): SimInternal {
  const sim = createSim({ seed, scene: 'foundry' }) as SimInternal;
  sims.push(sim);
  sim.level.tilesetId = id;
  if (on !== undefined) setLateZoneHazards(sim, on);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  step(sim, noActions());
  return sim;
}
const all = (sim: SimInternal) => must(readLateZoneHazards(sim)).hazards;
const put = (sim: SimInternal, x: number, z: number) => sim.player?.set(Position, { x, z });
/** Health lost in one step that starts at full health. */
function lossInStep(sim: SimInternal): number {
  sim.player?.set(Health, { hp: HP, max: HP });
  step(sim, noActions());
  return HP - must(sim.player?.get(Health)).hp;
}
/** Puts a hazard at the end of its warning: the next step takes effect. */
function ready(sim: SimInternal, h: LateHazard): void {
  h.phase = 'warning';
  h.steps = must(readLateZoneHazards(sim)).spec.warnSteps - 1;
}

describe('late zone hazards', () => {
  test('are active in play by default and can be disabled per world', () => {
    expect(LATE_ZONE_HAZARDS_IN_PLAY).toBe(true);
    for (const id of ZONES) {
      const active = readLateZoneHazards(zone(id));
      expect(active?.hazards.length, id).toBeGreaterThan(0);
      expect(readLateZoneHazards(zone(id, false)), id).toBeUndefined();
    }
  });

  test.each(ZONES)('%s: stand on the route, clear of start, exit and stations', (id) => {
    const sim = zone(id);
    const { spec } = must(readLateZoneHazards(sim));
    const list = all(sim);
    expect(spec.warnSteps).toBeGreaterThanOrEqual(45);
    expect(list.length).toBeGreaterThan(2);
    expect(list.length).toBeLessThanOrEqual(LATE_HAZARD_TUNING.max);
    expect(new Set(list.map((h) => h.room)).size).toBe(list.length);
    const { start, exit, stations } = sim.level;
    for (const h of list) {
      expect(walkable(sim.nav, h.x, h.z)).toBe(true);
      for (const p of [start, exit, ...stations])
        expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThanOrEqual(
          spec.radius + LATE_HAZARD_TUNING.clearance,
        );
    }
  });

  test.each(ZONES)('%s: nothing happens during a warning, and no cell is ever closed', (id) => {
    const sim = zone(id);
    const walk = Uint8Array.from(sim.nav.walk);
    const h = must(all(sim)[0]);
    h.phase = 'warning';
    h.steps = 0;
    const { spec } = must(readLateZoneHazards(sim));
    for (let i = 0; i < spec.warnSteps - 1; i++) {
      put(sim, h.x, h.z);
      expect(lossInStep(sim)).toBe(0);
    }
    for (let i = 0; i < spec.activeSteps + 5; i++) step(sim, noActions());
    expect(sim.nav.walk).toEqual(walk);
  });

  test('glare: hits in sight of the centre with burn buildup, not behind a wall', () => {
    const sim = zone('white_void');
    const h = must(all(sim)[0]);
    ready(sim, h);
    put(sim, h.x + 1.5, h.z);
    expect(lossInStep(sim)).toBeGreaterThan(0);
    expect(getAilmentState(sim).burn.buildup).toBeGreaterThan(0);

    // a hazard whose centre is hidden from the start by the level itself
    const away = { ...h, x: sim.level.start.x, z: sim.level.start.z };
    all(sim).splice(0, all(sim).length, away);
    const spot = hiddenSpot(sim, away.x, away.z);
    Object.assign(away, { x: spot.cx, z: spot.cz });
    ready(sim, away);
    put(sim, spot.x, spot.z);
    // The safe side of the wall can contain an unrelated arc pylon.
    getWorldFloorHazardsState(sim)?.arcPylons.splice(0);
    expect(lossInStep(sim)).toBe(0);
  });

  test('drafting grid: only marked squares hit, and they swap', () => {
    const sim = zone('schematic_vellum');
    const h = must(all(sim)[0]);
    const results = [1, 3].map((dx) => {
      ready(sim, h);
      h.cycle = 0;
      put(sim, h.x + dx, h.z + 1);
      const marked = isMarkedSquare(h, h.x + dx, h.z + 1);
      expect(lossInStep(sim) > 0).toBe(marked);
      expect(isMarkedSquare({ ...h, cycle: 1 }, h.x + dx, h.z + 1)).toBe(!marked);
      return marked;
    });
    expect(results.sort()).toEqual([false, true]);
  });

  test('cryo field: fills the chill meter to a freeze, without damage', () => {
    const sim = zone('frost_monolith');
    const h = must(all(sim)[0]);
    ready(sim, h);
    let frozen = false;
    for (let i = 0; i < 100 && !frozen; i++) {
      put(sim, h.x, h.z);
      expect(lossInStep(sim)).toBe(0);
      frozen = must(readSector4Behaviours(sim)).frozenSteps > 0;
    }
    expect(frozen).toBe(true);
    expect(readSector4Behaviours(sim)?.frozenSteps).toBe(60);
    expect(readSector4Behaviours(sim)?.chill).toBe(0);
  });

  test('overloaded floor: waits for a step, hits once when it breaks, then slows', () => {
    const sim = zone('splintered_web');
    const h = must(all(sim)[0]);
    h.steps = 10_000;
    for (let i = 0; i < 60; i++) step(sim, noActions());
    expect(h.phase).toBe('idle');
    const hits: number[] = [];
    for (let i = 0; i < 120; i++) {
      put(sim, h.x, h.z);
      if (lossInStep(sim) > 0) hits.push(i);
    }
    expect(hits).toHaveLength(1);
    expect(hits[0]).toBeGreaterThanOrEqual(45);
    const a = noActions();
    a.moveX = 1;
    const walked = () => {
      put(sim, h.x - 1, h.z);
      for (let i = 0; i < 12; i++) step(sim, a);
      return must(sim.player?.get(Position)).x - (h.x - 1);
    };
    expect(h.phase).toBe('active');
    const slow = walked();
    h.phase = 'idle';
    h.steps = 0;
    expect(slow).toBeLessThan(walked() * 0.7);
  });

  test('Splintered Web returns to idle after exactly 180 active steps', () => {
    const sim = zone('splintered_web');
    const h = must(all(sim)[0]);
    ready(sim, h);
    for (let tick = 1; tick <= 180; tick++) {
      put(sim, h.x, h.z);
      expect(lossInStep(sim) > 0).toBe(tick === 1);
      expect(h.phase).toBe(tick === 180 ? 'idle' : 'active');
    }
  });

  test('ring beam: hits exactly once, when the ring arrives', () => {
    const sim = zone('astrolabe_abyss');
    const h = must(all(sim)[0]);
    const { spec } = must(readLateZoneHazards(sim));
    ready(sim, h);
    const hits: number[] = [];
    for (let i = 0; i < spec.activeSteps; i++) {
      put(sim, h.x + 3, h.z);
      if (lossInStep(sim) > 0) hits.push(i);
    }
    expect(hits).toHaveLength(1);
    // 3 m of 6 m in 60 steps, less the width of the ring and the player
    expect(hits[0]).toBeGreaterThan(15);
    expect(hits[0]).toBeLessThanOrEqual(30);
  });

  test('synaptic surge: three pulses, each with shock buildup', () => {
    const sim = zone('synaptic_cortex');
    const h = must(all(sim)[0]);
    const { spec } = must(readLateZoneHazards(sim));
    ready(sim, h);
    let pulses = 0;
    const buildup: number[] = [];
    for (let i = 0; i < spec.activeSteps + 20; i++) {
      put(sim, h.x, h.z);
      const before = getAilmentState(sim).shock.buildup;
      if (lossInStep(sim) > 0) {
        pulses++;
        buildup.push(getAilmentState(sim).shock.buildup - before);
      }
    }
    expect(pulses).toBe(LATE_HAZARD_TUNING.surgePulses);
    expect(buildup).toHaveLength(3);
    for (const gain of buildup) expect(gain).toBeGreaterThan(0);
  });

  test('two runs with the same seed match', () => {
    const play = () => {
      const sim = zone('astrolabe_abyss', true, 42);
      for (let i = 0; i < 600; i++) {
        const h = must(all(sim)[0]);
        put(sim, h.x + 2, h.z);
        lossInStep(sim);
      }
      return structuredClone(all(sim));
    };
    expect(play()).toEqual(play());
  });
});

/** A walkable spot within 4 m of another one that cannot see it. */
function hiddenSpot(sim: SimInternal, x0: number, z0: number) {
  for (let cx = x0 - 60; cx < x0 + 60; cx++)
    for (let cz = z0 - 60; cz < z0 + 60; cz++) {
      if (!walkable(sim.nav, cx, cz)) continue;
      for (const [dx, dz] of [
        [4, 0],
        [0, 4],
        [-4, 0],
        [0, -4],
      ] as const) {
        const x = cx + dx;
        const z = cz + dz;
        if (circleFree(sim.nav, x, z, 0.55) && !lineOfSight(sim.nav, sim.level, cx, cz, x, z))
          return { cx, cz, x, z };
      }
    }
  throw new Error('no hidden spot');
}
