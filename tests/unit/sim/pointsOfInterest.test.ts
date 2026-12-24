/** The locked store and the rigged offer in play (openspec: zone-points-of-interest). */
import type { Entity } from 'koota';
import { afterEach, expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { INVENTORY_CAPACITY, maxEligibleTierForLevel } from '../../../src/sim/items';
import { openingHostiles } from '../../../src/sim/level';
import { POINT } from '../../../src/sim/level/pointsOfInterest.data';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { damageEnemy } from '../../../src/sim/systems/combat';
import { deploySector1Zone } from '../../../src/sim/systems/flow';
import { inventory, run, type SimInternal } from '../../../src/sim/systems/internal';
import { createPrologueState } from '../../../src/sim/systems/prologueOnboarding';
import { noActions } from '../../../src/sim/world/actions';
import { Drop, Enemy, Health, Position, PrevPosition, Run } from '../../../src/sim/world/traits';

const open: SimInternal[] = [];
afterEach(() => {
  for (const sim of open.splice(0)) destroySim(sim);
});

/** A trial floor whose point is of the wanted kind. */
function enter(kind: 'store' | 'offer', zone: 'subdeck_media' | 'cyanotype_vault' = 'subdeck_media') {
  for (let seed = 1; seed < 40; seed++) {
    const sim = createSim({ seed }) as SimInternal;
    sim.prologue = createPrologueState({ skipPrologue: true });
    const { ok } = deploySector1Zone(sim, zone, { floorIndex: 2, ignoreZoneLocks: true });
    if (ok && sim.level.point?.kind === kind) {
      open.push(sim);
      return { sim, point: sim.level.point };
    }
    destroySim(sim);
  }
  throw new Error(`no ${kind}`);
}

function stand(sim: SimInternal, at: { x: number; z: number }) {
  const pos = { x: at.x, z: at.z };
  sim.player?.set(Position, pos);
  sim.player?.set(PrevPosition, pos);
}
const press = (sim: SimInternal) => {
  step(sim, noActions());
  step(sim, { ...noActions(), interact: true });
};
const enemies = (sim: SimInternal) => [...sim.world.query(Enemy)];
const inPack = (sim: SimInternal, pack: number) => enemies(sim).filter((e) => e.get(Enemy)?.pack === pack);
const drops = (sim: SimInternal) => [...sim.world.query(Drop)].map((e) => e.get(Drop));
function kill(sim: SimInternal, e: Entity) {
  damageEnemy(sim, e, 1e9, { angle: 0, crit: false, stagger: 0, knockback: 0 } as never);
}

test('Guards dead: the store opens with the last guard and drops one item and one stim', () => {
  const { sim, point } = enter('store');
  const guards = inPack(sim, point.pack);
  expect(guards.length).toBeGreaterThanOrEqual(2);
  // Enemies drop loot of their own; removing the guards leaves only what the store pays.
  for (const e of guards.slice(1)) e.destroy();
  step(sim, noActions());
  expect(observeWorld(sim).point).toMatchObject({ used: false, guards: [{ id: Number(guards[0]) }] });
  expect(drops(sim)).toEqual([]);

  guards[0]?.destroy();
  step(sim, noActions());
  expect(observeWorld(sim).point).toMatchObject({ used: true, guards: [] });
  const paid = drops(sim);
  expect(paid.map((d) => d?.what).sort()).toEqual(['item', 'stim']);
  const item = paid.find((d) => d?.what === 'item')?.item;
  expect(item?.level).toBe(3);
  expect(item?.tier).toBeLessThanOrEqual(POINT.maxTier);

  for (let i = 0; i < 30; i++) step(sim, noActions());
  expect(drops(sim)).toHaveLength(2);
});

test('a guard that dies in a fight counts', () => {
  const { sim, point } = enter('store');
  for (const e of inPack(sim, point.pack)) kill(sim, e);
  step(sim, noActions());
  expect(observeWorld(sim).point?.used).toBe(true);
});

test('a store pays once per Zone run', () => {
  const { sim, point } = enter('store');
  for (const e of inPack(sim, point.pack)) e.destroy();
  step(sim, noActions());
  deploySector1Zone(sim, 'subdeck_media', { floorIndex: 2, ignoreZoneLocks: true });
  expect(sim.level.point).toEqual(point);
  expect(observeWorld(sim).point).toMatchObject({ used: true, seen: true });
  for (const e of inPack(sim, point.pack)) e.destroy();
  const before = drops(sim).length;
  step(sim, noActions());
  expect(drops(sim)).toHaveLength(before);
});

test.each(['subdeck_media', 'cyanotype_vault'] as const)(
  'Take it in %s: item in the bag, Friction +10, one elite pack awake within 12 m',
  (zone) => {
    const { sim, point } = enter('offer', zone);
    expect(inPack(sim, point.pack)).toEqual([]);
    step(sim, noActions());
    const shown = observeWorld(sim).point;
    if (!shown?.item) throw new Error('the offer shows no item');
    expect(shown.item.tier).toBeLessThanOrEqual(POINT.maxTier);
    const others = enemies(sim);
    for (const e of others) e.destroy();
    stand(sim, { x: point.x + 1.2, z: point.z });
    const { friction, fellFor } = run(sim.world);
    press(sim);

    expect(inventory(sim.world).items).toContainEqual(shown.item);
    expect(run(sim.world).friction).toBe(friction + 10);
    expect(run(sim.world).fellFor).toBe(fellFor + 1);
    const pack = inPack(sim, point.pack);
    expect(pack).toHaveLength(shown.ambush);
    expect(enemies(sim)).toHaveLength(shown.ambush);
    expect(pack.every((e) => e.get(Enemy)?.awake)).toBe(true);
    expect(pack.some((e) => e.get(Enemy)?.elite)).toBe(true);
    for (const e of pack) {
      const p = e.get(Position) ?? { x: 99, z: 99 };
      expect(Math.hypot(p.x - point.x, p.z - point.z)).toBeLessThanOrEqual(12.2);
      expect(e.get(Health)?.hp).toBeGreaterThan(0);
    }
    press(sim);
    expect(enemies(sim)).toHaveLength(shown.ambush);
    expect(run(sim.world).friction).toBe(friction + 10);
    expect(observeWorld(sim).point).toMatchObject({ used: true, item: null });
  },
);

test('Leave it: walking up to the offer and away wakes nothing and costs nothing', () => {
  const { sim, point } = enter('offer');
  for (const e of enemies(sim)) e.destroy();
  const { friction, fellFor } = run(sim.world);
  const bag = inventory(sim.world).items.length;
  stand(sim, { x: point.x + 1.2, z: point.z });
  for (let i = 0; i < 60; i++) step(sim, noActions());
  expect(observeWorld(sim).point?.near).toBe(true);
  stand(sim, sim.level.start);
  for (let i = 0; i < 60; i++) step(sim, noActions());
  expect(enemies(sim)).toEqual([]);
  expect(run(sim.world)).toMatchObject({ friction, fellFor });
  expect(inventory(sim.world).items).toHaveLength(bag);
  expect(observeWorld(sim).point?.used).toBe(false);
});

test('with a full bag the offer stays where it is and nothing wakes', () => {
  const { sim, point } = enter('offer');
  const inv = inventory(sim.world);
  step(sim, noActions());
  const item = observeWorld(sim).point?.item;
  if (!item) throw new Error('no item');
  while (inv.items.length < INVENTORY_CAPACITY) inv.items.push({ ...item, id: inv.nextId++ });
  for (const e of enemies(sim)) e.destroy();
  const { friction } = run(sim.world);
  stand(sim, { x: point.x + 1.2, z: point.z });
  press(sim);
  expect(enemies(sim)).toEqual([]);
  expect(run(sim.world).friction).toBe(friction);
  expect(observeWorld(sim).point?.used).toBe(false);
});

test.each([1, 3, 6, 30])('at level %i the offer holds the highest rarity allowed, at most rare', (level) => {
  const { sim } = enter('offer');
  const r = run(sim.world);
  r.level = level;
  sim.world.set(Run, r);
  step(sim, noActions());
  expect(observeWorld(sim).point?.item?.tier).toBe(Math.min(POINT.maxTier, maxEligibleTierForLevel(level)));
});

test('the floor counts only the enemies that are there, so it does not start partly cleared', () => {
  const { sim } = enter('offer');
  expect(openingHostiles(sim.level)).toBe(enemies(sim).length);
  expect(openingHostiles(sim.level)).toBeLessThan(sim.level.spawns.length);
  const { sim: other } = enter('store');
  expect(openingHostiles(other.level)).toBe(other.level.spawns.length);
});

test('Optional: a floor with an untouched offer opens its exit as usual', () => {
  const { sim } = enter('offer');
  for (const e of enemies(sim)) e.destroy();
  for (let i = 0; i < 5; i++) step(sim, noActions());
  expect(observeWorld(sim).point?.used).toBe(false);
  expect(run(sim.world).exitOpen).toBe(true);
});

test('Walk past: the point is noticed at 15 m and stays noticed', () => {
  const { sim, point } = enter('offer');
  for (const e of enemies(sim)) e.destroy();
  stand(sim, { x: point.x + 200, z: point.z });
  step(sim, noActions());
  expect(observeWorld(sim).point?.seen).toBe(false);
  // Only the distance counts here, wherever the spot lies.
  sim.player?.set(Position, { x: point.x + 15, z: point.z });
  step(sim, noActions());
  expect(observeWorld(sim).point?.seen).toBe(true);
  sim.player?.set(Position, { x: point.x + 200, z: point.z });
  step(sim, noActions());
  expect(observeWorld(sim).point?.seen).toBe(true);
});
