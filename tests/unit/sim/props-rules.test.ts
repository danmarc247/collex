import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { buildLevel } from '../../../src/sim/level';
import { PROP_KINDS } from '../../../src/sim/level/schema';
import { PROP_RULES } from '../../../src/sim/level/tuning';
import { cellAt } from '../../../src/sim/nav';
import { breakProp, damageProp, explosionStep, propsInArc } from '../../../src/sim/systems/props';
import { Drop, Health, Position, PropEntity } from '../../../src/sim/traits';
import { ENEMY_STATS, PROPS } from '../../../src/sim/tuning';
import { makeSim, must, placePlayer, player, runState, spawn } from './helpers';

const kinds = (pred: (k: string) => boolean) => PROP_KINDS.filter(pred).sort();

/** A breakable prop entity at (x, z); index points past the level's own props so no cell logic runs. */
function spawnProp(
  sim: SimInternal,
  kind: 'crate' | 'barrel_red' | 'camera_post',
  x: number,
  z: number,
  index: number,
) {
  const hp = PROPS.hp[kind] ?? 16;
  return sim.world.spawn(PropEntity({ index, kind, hp }), Position({ x, z }));
}
const hpOfProp = (e: ReturnType<typeof spawnProp>) => must(e.get(PropEntity)).hp;
const drops = (sim: SimInternal) => [...sim.world.query(Drop)].map((e) => must(e.get(Drop)));

describe('prop kinds and rules', () => {
  test('the rule table has exactly one entry for each of the 21 kinds', () => {
    expect(PROP_KINDS).toHaveLength(21);
    expect(Object.keys(PROP_RULES).sort()).toEqual([...PROP_KINDS].sort());
  });

  test('breakable, solid-unbreakable and not-solid groups match the spec', () => {
    expect(kinds((k) => PROP_RULES[k as keyof typeof PROP_RULES].breakable)).toEqual(
      ['barrel_red', 'camera_post', 'crate', 'terminal'].sort(),
    );
    expect(
      kinds(
        (k) =>
          PROP_RULES[k as keyof typeof PROP_RULES].solid &&
          !PROP_RULES[k as keyof typeof PROP_RULES].breakable,
      ),
    ).toEqual(
      [
        'ac_unit',
        'barrel',
        'booth',
        'cart',
        'dumpster',
        'floodlight_stand',
        'locker',
        'pipe',
        'plywood_flat',
        'scaffold',
        'table',
        'telescreen',
        'vending',
      ].sort(),
    );
    expect(kinds((k) => !PROP_RULES[k as keyof typeof PROP_RULES].solid)).toEqual(
      ['cable_spool', 'chair', 'office_chair', 'rubble'].sort(),
    );
  });

  test('every prop of the generated seed 7 tenement follows the table', () => {
    const level = buildLevel('tenement', 7, 0);
    expect(level.props.length).toBeGreaterThan(0);
    for (const p of level.props) {
      const rule = PROP_RULES[p.kind];
      expect({ kind: p.kind, solid: p.solid, breakable: p.breakable }).toEqual({
        kind: p.kind,
        solid: rule.solid,
        breakable: rule.breakable,
      });
    }
  });

  test('breakable props get hit points by kind: 8, 8, 5, and 16 for the rest', () => {
    const sim = makeSim({ scene: 'tenement' });
    const entities = [...sim.world.query(PropEntity)].map((e) => must(e.get(PropEntity)));
    expect(entities.length).toBeGreaterThan(0);
    for (const pr of entities) {
      const want = { crate: 8, barrel_red: 8, camera_post: 5 }[pr.kind as 'crate'] ?? 16;
      expect(pr.hp, `${pr.kind} hit points`).toBe(want);
    }
  });
});

describe('strikes and breaking', () => {
  test('a crate struck for 10 breaks and emits propBreak at its place', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'crate', 4, 4, 900);
    damageProp(sim, e, 10);
    const ev = sim.events.find((x) => x.type === 'propBreak');
    expect(ev).toEqual({ type: 'propBreak', kind: 'crate#900', x: 4, z: 4 });
    expect(sim.world.has(e)).toBe(false);
  });

  test('weak hits wear a crate down: two strikes of 3 leave 2 hit points and no break', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'crate', 4, 4, 901);
    damageProp(sim, e, 3);
    damageProp(sim, e, 3);
    expect(hpOfProp(e)).toBe(2);
    expect(sim.events.some((x) => x.type === 'propBreak')).toBe(false);
  });

  test('an unbreakable prop has no entity, so a strike changes nothing', () => {
    const sim = makeSim({ scene: 'reference' });
    const hp = must(player(sim).get(Health)).hp;
    damageProp(sim, player(sim), 40);
    expect(sim.events.some((x) => x.type === 'propBreak')).toBe(false);
    expect(must(player(sim).get(Health)).hp).toBe(hp);
  });

  test('strike arc: a crate 1.5 m ahead of a 1.9 m swing is hit, one 1.5 m behind is not', () => {
    const sim = makeSim({ scene: 'reference' });
    const ahead = spawnProp(sim, 'crate', 0, 1.5, 902);
    const behind = spawnProp(sim, 'crate', 0, -1.5, 903);
    const hit = propsInArc(sim, 0, 0, 0, 1.2, 1.9);
    expect(hit).toContain(ahead);
    expect(hit).not.toContain(behind);
    expect(propsInArc(sim, 0, 0, 0, Math.PI * 2, 1.9)).toContain(behind);
  });

  test('a broken solid prop makes its cell walkable again and forces a flow rebuild', () => {
    const sim = makeSim({ scene: 'tenement' });
    const index = sim.level.props.findIndex((p) => p.solid && p.breakable);
    expect(index).toBeGreaterThanOrEqual(0);
    const p = sim.level.props[index];
    if (!p) throw new Error('no solid breakable prop');
    const c = cellAt(sim.nav, p.x, p.z);
    const e = [...sim.world.query(PropEntity)].find((x) => must(x.get(PropEntity)).index === index);
    if (!e) throw new Error('no entity for the prop');
    expect(sim.nav.walk[c]).toBe(0);
    sim.nav.target = 42;
    breakProp(sim, e);
    expect(sim.nav.walk[c]).toBe(1);
    expect(sim.nav.target).toBe(-1);
  });

  test('two solid props on one cell: breaking one keeps the cell blocked', () => {
    const sim = makeSim({ scene: 'tenement' });
    const index = sim.level.props.findIndex((p) => p.solid && p.breakable);
    const p = sim.level.props[index];
    if (!p) throw new Error('no solid breakable prop');
    sim.level.props.push({ ...p, kind: 'crate' });
    const c = cellAt(sim.nav, p.x, p.z);
    const e = [...sim.world.query(PropEntity)].find((x) => must(x.get(PropEntity)).index === index);
    if (!e) throw new Error('no entity for the prop');
    breakProp(sim, e);
    expect(sim.nav.walk[c]).toBe(0);
  });
});

describe('results of breaking', () => {
  test('a broken crate drops scrip of 2 to 6 where it stood', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'crate', 5, 5, 904);
    damageProp(sim, e, 10);
    const scrip = drops(sim).filter((d) => d.what === 'scrip');
    expect(scrip).toHaveLength(1);
    expect(scrip[0]?.amount).toBeGreaterThanOrEqual(PROPS.crateScrip[0]);
    expect(scrip[0]?.amount).toBeLessThanOrEqual(PROPS.crateScrip[1]);
  });

  test('a broken camera post adds 8 Friction and drops one redaction', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'camera_post', 6, 6, 905);
    damageProp(sim, e, 5);
    expect(runState(sim).friction).toBe(8);
    expect(drops(sim).filter((d) => d.what === 'redaction')).toHaveLength(1);
  });

  test('a broken red barrel explodes: radius 3.5, 40 damage to an enemy 2 m away', () => {
    const sim = makeSim({ scene: 'reference' });
    placePlayer(sim, 20, 20);
    const enemy = spawn(sim, 'enforcer', 10, 12);
    const before = must(enemy.get(Health)).hp;
    const barrel = spawnProp(sim, 'barrel_red', 10, 10, 906);
    damageProp(sim, barrel, 8);
    explosionStep(sim);
    const boom = sim.events.find((x) => x.type === 'explosion');
    expect(boom).toEqual({ type: 'explosion', x: 10, z: 10, radius: 3.5 });
    expect(before - must(enemy.get(Health)).hp).toBe(40 - ENEMY_STATS.enforcer.armor);
  });

  // spec/code mismatch: explosion damage on enemies is reduced by their armour (36 for the enforcer here).
  test.fails('spec: an explosion deals 40 to an enemy, unreduced by armour', () => {
    const sim = makeSim({ scene: 'reference' });
    placePlayer(sim, 20, 20);
    const enemy = spawn(sim, 'enforcer', 10, 12);
    const before = must(enemy.get(Health)).hp;
    damageProp(sim, spawnProp(sim, 'barrel_red', 10, 10, 910), 8);
    explosionStep(sim);
    expect(before - must(enemy.get(Health)).hp).toBe(40);
  });

  test('chain: a second red barrel 2 m away breaks in the same step and explodes too', () => {
    const sim = makeSim({ scene: 'reference' });
    placePlayer(sim, 20, 20);
    const first = spawnProp(sim, 'barrel_red', 10, 10, 907);
    const second = spawnProp(sim, 'barrel_red', 12, 10, 908);
    damageProp(sim, first, 8);
    explosionStep(sim);
    expect(sim.world.has(second)).toBe(false);
    expect(sim.events.filter((x) => x.type === 'explosion')).toHaveLength(2);
    const kinds = sim.events.flatMap((x) =>
      x.type === 'propBreak' && x.kind.startsWith('barrel') ? [x.kind] : [],
    );
    expect(kinds).toEqual(['barrel_red#907', 'barrel_red#908']);
  });

  test('a player 4 m from the barrel takes no explosion damage', () => {
    const sim = makeSim({ scene: 'reference' });
    placePlayer(sim, 14, 10);
    const hp = must(player(sim).get(Health)).hp;
    const barrel = spawnProp(sim, 'barrel_red', 10, 10, 909);
    damageProp(sim, barrel, 8);
    explosionStep(sim);
    expect(must(player(sim).get(Health)).hp).toBe(hp);
  });
});
