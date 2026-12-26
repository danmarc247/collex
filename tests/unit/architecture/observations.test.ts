import { expect, test } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { createWorldObserver, observeWorld, withObservationFrame } from '../../../src/sim/observations';
import { Enemy, Health, Inventory, Position } from '../../../src/sim/world/traits';

test('Stable observations preserve item and entity values through mutations and removals', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  try {
    const read = createWorldObserver(sim);
    const e = sim.world.spawn(Enemy(), Position({ x: 4, z: 5 }), Health());
    const first = read();
    expect(JSON.parse(JSON.stringify(first))).toStrictEqual(first);
    const inv = sim.world.get(Inventory);
    if (!inv) throw Error('Missing inventory');
    const before = inv.currencies.scrip;
    inv.currencies.scrip++;
    e.set(Position, { x: 10, z: 5 });
    const second = read();
    expect(first.inventory?.currencies.scrip).toBe(before);
    expect(first.enemies.find((a) => a.id === e)?.position.x).toBe(4);
    expect(second.enemies.find((a) => a.id === e)?.position.x).toBe(10);
    expect(second.inventory?.currencies.scrip).toBe(before + 1);
    e.destroy();
    const replacement = sim.world.spawn(Enemy(), Position(), Health());
    const third = read();
    expect(third.removed).toContain(Number(e));
    expect(third.enemies.some((a) => a.id === replacement)).toBe(true);
    expect(read().removed).toEqual([]);
  } finally {
    destroySim(sim);
  }
});

test('one projection per rendered frame, isolated across worlds and released even on error', () => {
  const sim = createSim({ seed: 1 });
  const other = createSim({ seed: 2 });
  try {
    const first = withObservationFrame(sim, () => {
      const frame = observeWorld(sim);
      expect(observeWorld(other)).not.toBe(frame);
      expect(observeWorld(sim)).toBe(frame);
      return frame;
    });
    expect(() =>
      withObservationFrame(sim, () => {
        throw Error('render');
      }),
    ).toThrow('render');
    expect(observeWorld(sim)).not.toBe(first);
  } finally {
    destroySim(sim);
    destroySim(other);
  }
});

test('a combat snapshot travels as plain JSON and preserves old transforms and equipped items', () => {
  const sim = createSim({ seed: 7, scene: 'tenement' });
  try {
    const inv = sim.world.get(Inventory);
    if (!inv?.equipped.weapon) throw Error('Missing starting weapon');
    const before = observeWorld(sim);
    expect(before.enemies.length).toBeGreaterThan(0);
    expect(JSON.parse(JSON.stringify(before))).toStrictEqual(before);
    const snapshotWeapon = before.inventory?.equipped.weapon;
    expect(snapshotWeapon).not.toBe(inv.equipped.weapon);
    const name = inv.equipped.weapon.name;
    inv.equipped.weapon.name = 'renamed';
    const next = observeWorld(sim);
    expect(snapshotWeapon?.name).toBe(name);
    expect(next.inventory?.equipped.weapon?.name).toBe('renamed');
    expect(next.stock).toBe(before.stock);
  } finally {
    destroySim(sim);
  }
});

test('an item changed in place without a new value or price is copied again', () => {
  const sim = createSim({ seed: 7, scene: 'hub' });
  try {
    const inv = sim.world.get(Inventory);
    const item = inv?.equipped.weapon;
    if (!inv || !item) throw Error('Missing starting weapon');
    item.affixes = [{ id: 'retention', stat: 'retention', value: 10, paradox: false }];
    const seen = () => withObservationFrame(sim, () => observeWorld(sim).inventory);
    const first = seen();
    expect(seen()).toBe(first);
    item.affixes[0] = { id: 'dodge_distance', stat: 'dodgeDistancePct', value: 10, paradox: false };
    expect(seen()?.equipped.weapon?.affixes[0]?.id).toBe('dodge_distance');
    item.affixes[0].value = 11;
    expect(seen()?.equipped.weapon?.affixes[0]?.value).toBe(11);
    expect(first?.equipped.weapon?.affixes[0]?.id).toBe('retention');
  } finally {
    destroySim(sim);
  }
});
