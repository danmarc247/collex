/** Equal distances and ages resolve by id, never by locale, query order or list order (Collex-c8o9, Collex-jzwq). */
import { afterEach, describe, expect, test, vi } from 'vitest';
import { generateItem } from '../../../src/sim/items';
import { createProvingBay } from '../../../src/sim/systems/provingBay';
import { inventoryWithRecovery } from '../../../src/sim/systems/recovery';
import { SKILL_DEFS, type SkillEvent } from '../../../src/sim/systems/skills';
import { executeSkillActiveStep } from '../../../src/sim/systems/skills/delivery';
import { createSkillLoadout } from '../../../src/sim/systems/skills/loadout';
import {
  addArcPylon,
  addTrapUnit,
  createTrapSimState,
  resolveProjectileShot,
  stepTrapsAndDestructibles,
} from '../../../src/sim/systems/trapsAndDestructibles';
import { Drop, Position } from '../../../src/sim/world/traits';
import { inv, placePlayer, refSim, spawn } from './helpers';

afterEach(() => vi.restoreAllMocks());

describe('trap targets', () => {
  /** A beam at x = 0 with its trigger unit on it; the others wait for the chain. */
  function chain(units: readonly { id: string; x: number; z?: number }[], chainRange = 4) {
    const state = createTrapSimState({ seed: 7 });
    addArcPylon(state, { id: 'p', ax: 0, az: -1, bx: 0, bz: 1, chainRange, maxChains: 1 });
    addTrapUnit(state, { id: 'trigger', x: 0, z: 0, hp: 500 });
    for (const u of units) addTrapUnit(state, { id: u.id, x: u.x, z: u.z ?? 0, hp: 500 });
    for (const ev of stepTrapsAndDestructibles(state))
      if (ev.type === 'arcPylonTriggered') return ev.chainTargets.map((t) => t.toUnitId);
    return null;
  }

  test.each([
    ['exactly at the chain range', 4],
    ['inside the tolerance of the chain range', 4 + 5e-10],
  ])('the arc reaches a lone unit %s', (_name, x) => {
    expect(chain([{ id: 'far', x }])).toEqual(['far']);
  });

  test('the arc does not reach past the tolerance', () => {
    expect(chain([{ id: 'far', x: 4 + 1e-6 }])).toEqual([]);
  });

  test('equally near units go by code unit, not by locale', () => {
    for (const units of [
      [
        { id: 'a', x: 3 },
        { id: 'B', x: -3 },
      ],
      [
        { id: 'B', x: 3 },
        { id: 'a', x: -3 },
      ],
    ])
      expect(chain(units)).toEqual(['B']);
  });

  test('a shot that touches two units at once takes the lower code unit, not the locale order', () => {
    const state = createTrapSimState({ seed: 7 });
    for (const id of ['a', 'B']) addTrapUnit(state, { id, x: 5, z: 0, hp: 100 });
    const shot = { id: 's', originX: 0, originZ: 0, dirX: 1, dirZ: 0, maxRange: 9, damage: 5 };
    expect(resolveProjectileShot(state, shot).hitIds).toEqual(['B']);
  });

  test('trap targets never ask the locale', () => {
    const asked = vi.spyOn(String.prototype, 'localeCompare');
    chain([
      { id: 'a', x: 3 },
      { id: 'b', x: -3 },
    ]);
    const state = createTrapSimState({ seed: 7 });
    for (const id of ['a', 'b']) addTrapUnit(state, { id, x: 5, z: 0, hp: 100 });
    resolveProjectileShot(state, {
      id: 's',
      originX: 0,
      originZ: 0,
      dirX: 1,
      dirZ: 0,
      maxRange: 9,
      damage: 5,
    });
    expect(asked).not.toHaveBeenCalled();
  });
});

test('ground loot of the same age reaches the recovery shelf in item order', () => {
  const sim = refSim();
  const drops = Array.from({ length: 4 }, () => {
    const item = generateItem(sim.rng.loot, inv(sim), { level: 1, kind: 'boots', tier: 4 });
    const drop = sim.world.spawn(
      Drop({ what: 'item', amount: 1, tier: 4, item, age: 5 }),
      Position({ x: 1, z: 1 }),
    );
    return { item, drop };
  });
  // The last drop takes the place of the first one in the query.
  drops[0]?.drop.destroy();
  const ids = inventoryWithRecovery(sim, inv(sim)).recovery?.map((i) => i.id);
  expect(ids).toEqual(drops.slice(1).map((d) => d.item.id));
});

describe('line skill', () => {
  const def = Object.values(SKILL_DEFS).find((d) => d.delivery === 'line' && !d.channeled);
  if (!def) throw new Error('no line skill');

  function cast(sim: ReturnType<typeof refSim>): number[] {
    const out: SkillEvent[] = [];
    const loadout = createSkillLoadout();
    loadout.castAngle = Math.PI / 2;
    executeSkillActiveStep(sim, loadout, 0, loadout.slots[0], def as NonNullable<typeof def>, out);
    return out.flatMap((ev) => (ev.type === 'skillHit' ? [ev.target] : []));
  }

  test('hits enemies that stand equally far along in entity order', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    const [first, second, third] = [-0.3, 0, 0.3].map((dz) => spawn(sim, 'enforcer', 14, 12 + dz));
    // The last enemy takes the place of the first one in the query.
    first?.destroy();
    expect(cast(sim)).toEqual([second, third].map(Number));
  });

  test('hits training targets that stand equally far along in index order', () => {
    const sim = refSim();
    placePlayer(sim, 12, 12);
    const bay = createProvingBay({ seed: 7, center: { x: 14, z: 12 }, initialMode: 'three_pack_cluster' });
    const [a, b] = bay.targets;
    if (!a || !b) throw new Error('two targets');
    for (const t of [a, b]) Object.assign(t, { x: 14, z: 12 });
    sim.provingBay = { ...bay, targets: [b, a] };
    expect(cast(sim)).toEqual([a.entityId, b.entityId]);
  });
});
