import { describe, expect, test } from 'vitest';
import { generateItem } from '../../../src/sim/items';
import type { Tier } from '../../../src/sim/items/types';
import { CURRENCY_VACUUM_RADIUS, spawnDrops } from '../../../src/sim/systems/loot';
import { Drop, Position, PrevPosition } from '../../../src/sim/traits';
import { PICKUP } from '../../../src/sim/tuning';
import { actions, inv, must, ofType, placePlayer, playerPos, refSim, run } from './helpers';

describe('LOOT-VAC-01: Currency 2.5 m auto-vacuum & manual gear pickup', () => {
  test('exports CURRENCY_VACUUM_RADIUS as 2.5 metres', () => {
    expect(CURRENCY_VACUUM_RADIUS).toBe(2.5);
  });

  test('currency drops (scrip, tape, redaction) within 2.5 m auto-collect without interact input', () => {
    const sim = refSim();
    const p = playerPos(sim);
    const before = { ...inv(sim).currencies };

    const drops = spawnDrops(sim, p.x, p.z, [
      { what: 'scrip', amount: 12, tier: 0, item: null },
      { what: 'tape', amount: 7, tier: 0, item: null },
      { what: 'redaction', amount: 2, tier: 0, item: null },
    ]);

    // Pin exact offsets within 2.5 m (2.4 m, 1.8 m, and exact 2.5 m boundary).
    const offsets = [2.4, 1.8, CURRENCY_VACUUM_RADIUS];
    drops.forEach((drop, idx) => {
      const x = p.x + (offsets[idx] ?? 2.0);
      drop.set(Position, { x, z: p.z });
      drop.set(PrevPosition, { x, z: p.z });
    });

    const log = run(sim, actions({ interact: false }), PICKUP.minAge + 5);

    expect(inv(sim).currencies.scrip).toBe(before.scrip + 12);
    expect(inv(sim).currencies.tape).toBe(before.tape + 7);
    expect(inv(sim).currencies.redactions).toBe(before.redactions + 2);

    for (const drop of drops) {
      expect(sim.world.has(drop)).toBe(false);
    }

    const pickups = ofType(log, 'pickup').map((entry) => ({
      what: entry.ev.what,
      amount: entry.ev.amount,
    }));
    expect(pickups).toEqual(
      expect.arrayContaining([
        { what: 'scrip', amount: 12 },
        { what: 'tape', amount: 7 },
        { what: 'redaction', amount: 2 },
      ]),
    );
  });

  test('currency drops beyond 2.5 m (e.g. 2.6 m and 3.2 m) do NOT auto-collect', () => {
    const sim = refSim();
    const p = playerPos(sim);
    const before = { ...inv(sim).currencies };

    const drops = spawnDrops(sim, p.x, p.z, [
      { what: 'scrip', amount: 15, tier: 0, item: null },
      { what: 'tape', amount: 5, tier: 0, item: null },
      { what: 'redaction', amount: 1, tier: 0, item: null },
    ]);

    const distances = [3.2, 2.6, 3.2];
    drops.forEach((drop, idx) => {
      const x = p.x + (distances[idx] ?? 3.2);
      drop.set(Position, { x, z: p.z });
      drop.set(PrevPosition, { x, z: p.z });
    });

    const log = run(sim, actions({ interact: false }), PICKUP.minAge + 20);

    expect(inv(sim).currencies).toEqual(before);
    for (const drop of drops) {
      expect(sim.world.has(drop)).toBe(true);
    }
    expect(ofType(log, 'pickup')).toHaveLength(0);

    // Moving within CURRENCY_VACUUM_RADIUS subsequently auto-collects them.
    placePlayer(sim, p.x + 1.0, p.z);
    const logAfterMove = run(sim, actions({ interact: false }), 2);
    expect(inv(sim).currencies.scrip).toBe(before.scrip + 15);
    expect(inv(sim).currencies.tape).toBe(before.tape + 5);
    expect(inv(sim).currencies.redactions).toBe(before.redactions + 1);
    expect(ofType(logAfterMove, 'pickup')).toHaveLength(3);
  });

  test('gear/equipment drops (Common-Artifact) within 1.0 m do NOT auto-collect', () => {
    const sim = refSim();
    const p = playerPos(sim);
    const bag = inv(sim);
    const bagCountBefore = bag.items.length;

    const tiers: Tier[] = [1, 3, 6];
    const gearDrops = tiers.map((tier, idx) => {
      const item = generateItem(sim.rng.loot, bag, {
        tier,
        level: 5,
        kind: 'weapon',
        weaponClass: 'halberd',
      });
      const [drop] = spawnDrops(sim, p.x, p.z, [{ what: 'item', amount: 1, tier: item.tier, item }]);
      const entity = must(drop);
      const x = p.x + (idx === 0 ? 0.0 : idx === 1 ? 0.5 : 1.0);
      entity.set(Position, { x, z: p.z });
      entity.set(PrevPosition, { x, z: p.z });
      return entity;
    });

    const log = run(sim, actions({ interact: false }), PICKUP.minAge + 30);

    expect(bag.items.length).toBe(bagCountBefore);
    expect(ofType(log, 'pickup')).toHaveLength(0);
    for (const drop of gearDrops) {
      expect(sim.world.has(drop)).toBe(true);
      expect(must(drop.get(Drop)).what).toBe('item');
    }
  });
});
