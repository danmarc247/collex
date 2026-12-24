import { describe, expect, test } from 'vitest';
import type { SimInternal } from '../../../src/sim/create';
import { buildLevel } from '../../../src/sim/level';
import { PROP_KINDS, type PropKind } from '../../../src/sim/level/schema';
import { PROP_RULES } from '../../../src/sim/level/tuning';
import {
  breakProp,
  breakPropsInRadius,
  damageProp,
  damagePropsInArc,
  explosionStep,
  propsInArc,
} from '../../../src/sim/systems/props';
import { ENEMY_STATS, PROPS } from '../../../src/sim/tuning';
import { cellAt } from '../../../src/sim/world/nav';
import { Drop, Health, Position, PropEntity } from '../../../src/sim/world/traits';
import { makeSim, must, placePlayer, player, runState, spawn } from './helpers';

const kinds = (pred: (k: string) => boolean) => PROP_KINDS.filter(pred).sort();

/** A breakable prop entity at (x, z); index points past the level's own props so no cell logic runs. */
function spawnProp(sim: SimInternal, kind: PropKind, x: number, z: number, index: number) {
  const hp = PROPS.hp[kind] ?? PROPS.hp.default ?? 1;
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
      [
        'barrel_red',
        'cable_spool',
        'camera_post',
        'cart',
        'chair',
        'crate',
        'floodlight_stand',
        'locker',
        'office_chair',
        'plywood_flat',
        'table',
        'telescreen',
        'terminal',
      ].sort(),
    );
    expect(
      kinds(
        (k) =>
          PROP_RULES[k as keyof typeof PROP_RULES].solid &&
          !PROP_RULES[k as keyof typeof PROP_RULES].breakable,
      ),
    ).toEqual(['ac_unit', 'barrel', 'booth', 'dumpster', 'pipe', 'scaffold', 'vending'].sort());
    expect(kinds((k) => !PROP_RULES[k as keyof typeof PROP_RULES].solid)).toEqual(
      ['cable_spool', 'chair', 'office_chair', 'rubble'].sort(),
    );
  });

  // Scenario: Generated props follow the table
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

  test('breakable props all get 1 hit point', () => {
    const sim = makeSim({ scene: 'tenement' });
    const entities = [...sim.world.query(PropEntity)].map((e) => must(e.get(PropEntity)));
    expect(entities.length).toBeGreaterThan(0);
    for (const pr of entities) {
      expect(pr.hp, `${pr.kind} hit points`).toBe(1);
    }
  });
});

describe('strikes and breaking', () => {
  test('One hit breaks a crate: struck for 1 it breaks and emits propBreak at its place', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'crate', 4, 4, 900);
    damageProp(sim, e, 1);
    const ev = sim.events.find((x) => x.type === 'propBreak');
    expect(ev).toEqual({ type: 'propBreak', kind: 'crate#900', x: 4, z: 4 });
    expect(sim.world.has(e)).toBe(false);
  });

  test('a 0-damage hit leaves 1 hit point and does not break the prop', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'table', 4, 4, 901);
    damageProp(sim, e, 0);
    expect(hpOfProp(e)).toBe(1);
    expect(sim.events.some((x) => x.type === 'propBreak')).toBe(false);
  });

  test('an unbreakable prop has no entity, so a strike changes nothing', () => {
    const sim = makeSim({ scene: 'reference' });
    const hp = must(player(sim).get(Health)).hp;
    damageProp(sim, player(sim), 40);
    expect(sim.events.some((x) => x.type === 'propBreak')).toBe(false);
    expect(must(player(sim).get(Health)).hp).toBe(hp);
  });

  test('Unbreakable stays: a strike on a dumpster does nothing to it', () => {
    const sim = makeSim({ scene: 'tenement' });
    const index = sim.level.props.findIndex((p) => p.kind === 'dumpster');
    const dumpster = sim.level.props[index];
    if (!dumpster) throw new Error('no dumpster on seed 7');
    const cell = cellAt(sim.nav, dumpster.x, dumpster.z);
    damagePropsInArc(sim, dumpster.x, dumpster.z - 0.5, 0, Math.PI * 2, 1.9, 100);
    expect(sim.brokenProps.has(index)).toBe(false);
    expect(sim.events.some((e) => e.type === 'propBreak' && e.kind.endsWith(`#${index}`))).toBe(false);
    expect(sim.nav.walk[cell]).toBe(0);
  });

  // Scenario: Prop in front
  // Scenario: Prop behind
  test('strike arc: a crate 1.5 m ahead of a 1.9 m swing is hit, one 1.5 m behind is not', () => {
    const sim = makeSim({ scene: 'reference' });
    const ahead = spawnProp(sim, 'crate', 0, 1.5, 902);
    const behind = spawnProp(sim, 'crate', 0, -1.5, 903);
    const hit = propsInArc(sim, 0, 0, 0, 1.2, 1.9);
    expect(hit).toContain(ahead);
    expect(hit).not.toContain(behind);
    expect(propsInArc(sim, 0, 0, 0, Math.PI * 2, 1.9)).toContain(behind);
  });

  // Scenario: Walk through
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

  // Scenario: Shared cell stays blocked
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

  // Scenario: Camera post adds Friction
  test('a broken camera post adds 8 Friction and drops one redaction', () => {
    const sim = makeSim({ scene: 'reference' });
    const e = spawnProp(sim, 'camera_post', 6, 6, 905);
    damageProp(sim, e, 5);
    expect(runState(sim).friction).toBe(8);
    expect(drops(sim).filter((d) => d.what === 'redaction')).toHaveLength(1);
  });

  // Scenario: Enemy in range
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

  // Scenario: Player outside
  test('a player 4 m from the barrel takes no explosion damage', () => {
    const sim = makeSim({ scene: 'reference' });
    placePlayer(sim, 14, 10);
    const hp = must(player(sim).get(Health)).hp;
    const barrel = spawnProp(sim, 'barrel_red', 10, 10, 909);
    damageProp(sim, barrel, 8);
    explosionStep(sim);
    expect(must(player(sim).get(Health)).hp).toBe(hp);
  });

  test('furniture & electronic props drop 2-6 Scrip 25% of the time and never drop gear', () => {
    const sim = makeSim({ scene: 'reference' });
    const furnitureKinds: readonly PropKind[] = [
      'table',
      'chair',
      'office_chair',
      'plywood_flat',
      'locker',
      'cart',
      'cable_spool',
      'telescreen',
      'terminal',
      'floodlight_stand',
    ];
    for (const d of sim.world.query(Drop)) d.destroy();
    const total = 200;
    for (let i = 0; i < total; i++) {
      const kind = furnitureKinds[i % furnitureKinds.length] as PropKind;
      const e = spawnProp(sim, kind, 10 + (i % 5), 10, 1000 + i);
      damageProp(sim, e, 1);
    }
    const allDrops = drops(sim);
    expect(allDrops.length).toBeGreaterThan(20);
    expect(allDrops.length).toBeLessThan(80);
    for (const d of allDrops) {
      expect(d.what).toBe('scrip');
      expect(d.item).toBeNull();
      expect(d.amount).toBeGreaterThanOrEqual(PROPS.furnitureScrip[0]);
      expect(d.amount).toBeLessThanOrEqual(PROPS.furnitureScrip[1]);
    }
  });

  test('breakPropsInRadius breaks props within radius, respects excludeKinds, and returns count', () => {
    const sim = makeSim({ scene: 'reference' });
    for (const e of sim.world.query(PropEntity)) e.destroy();
    const chair = spawnProp(sim, 'chair', 10, 10, 2001);
    const tableEdge = spawnProp(sim, 'table', 12, 10, 2002);
    const barrel = spawnProp(sim, 'barrel_red', 10.5, 10, 2003);
    const camera = spawnProp(sim, 'camera_post', 10, 10.5, 2004);
    const farLocker = spawnProp(sim, 'locker', 12.1, 10, 2005);

    expect(breakPropsInRadius(sim, 10, 10, -1)).toBe(0);
    const broken = breakPropsInRadius(sim, 10, 10, 2, ['barrel_red', 'camera_post']);
    expect(broken).toBe(2);
    expect(sim.world.has(chair)).toBe(false);
    expect(sim.world.has(tableEdge)).toBe(false);
    expect(sim.world.has(barrel)).toBe(true);
    expect(sim.world.has(camera)).toBe(true);
    expect(sim.world.has(farLocker)).toBe(true);
  });
});
