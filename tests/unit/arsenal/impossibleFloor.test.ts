/** openspec: impossible-arsenal, "Same item, same model": on the floor, and whole in the portrait. */
import * as THREE from 'three/webgpu';
import { describe, expect, test, vi } from 'vitest';
import { impossibleOf } from '../../../src/game/contracts/impossibleArsenal';
import { reviews } from '../../../src/game/contracts/reviews';
import { prepareReview } from '../../../src/game/game/reviewStart';
import { layUncanny } from '../../../src/game/game/reviewUncanny';
import { createRigViewport } from '../../../src/game/hud/character/rigViewport';
import { FloorFigures, MOST_ON_FLOOR } from '../../../src/game/view/actors/arsenal/impossible/floor';
import type { Figure } from '../../../src/game/view/actors/arsenal/impossible/holder';
import { DecalBatch } from '../../../src/game/view/fx/decals';
import { Drops } from '../../../src/game/view/fx/drops';
import { createSim, destroySim } from '../../../src/sim/create';
import type { Item } from '../../../src/sim/items';
import { observeWorld } from '../../../src/sim/observations';
import { walkable } from '../../../src/sim/world/nav';
import { Drop, Inventory, Position, PrevPosition } from '../../../src/sim/world/traits';

const weapon = (id: number, tier: number, weaponClass = 'rifle'): Item =>
  ({ id, tier, kind: 'weapon', weaponClass, base: 'x', name: 'x' }) as unknown as Item;

/** A long bar whose grip is at one end, like a rifle. */
const bar = (): Figure => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.1));
  mesh.position.x = 0.35;
  root.add(mesh);
  return { root, pose: vi.fn(), shadow: vi.fn(), dispose: vi.fn() };
};
const at = new THREE.Vector3(3, 0.12, -2);
const turn = new THREE.Quaternion();

describe('a weapon on the floor', () => {
  test('stays a box until its model is there, then turns around its own middle, and goes when it is picked up', () => {
    const parent = new THREE.Group();
    let ready: Figure | null = null;
    const floor = new FloorFigures(
      () => ready,
      parent,
      () => false,
    );
    expect(floor.place(7, weapon(4, 5), at, turn, 1)).toBe(false);
    floor.sweep();
    const own = bar();
    ready = own;
    expect(floor.place(7, weapon(4, 5), at, turn, 2)).toBe(true);
    floor.sweep();
    expect(own.root.parent).toBe(parent);
    expect(own.pose).toHaveBeenLastCalledWith(2);
    parent.updateMatrixWorld(true);
    const middle = (own.root.children[0] as THREE.Mesh).getWorldPosition(new THREE.Vector3());
    expect(middle.x).toBeCloseTo(3);
    expect(middle.z).toBeCloseTo(-2);
    floor.sweep();
    expect(own.dispose).toHaveBeenCalledOnce();
    expect(parent.children).toEqual([]);
  });

  test('has no movement of its own with Reduced motion', () => {
    const own = bar();
    const floor = new FloorFigures(
      () => own,
      new THREE.Group(),
      () => true,
    );
    floor.place(7, weapon(4, 5), at, turn, 2);
    expect(own.pose).toHaveBeenLastCalledWith(null);
  });

  test('is a box below tier 5 and beyond the number that may lie there', () => {
    const parent = new THREE.Group();
    const floor = new FloorFigures(bar, parent, () => false);
    expect(floor.place(1, weapon(4, 4), at, turn, 0)).toBe(false);
    for (let picture = 0; picture < 12; picture++) {
      for (let n = 0; n < MOST_ON_FLOOR + 3; n++) floor.place(10 + n, weapon(4, 5), at, turn, 0);
      floor.sweep();
    }
    expect(parent.children).toHaveLength(MOST_ON_FLOOR);
    floor.dispose();
    expect(parent.children).toEqual([]);
  });

  test('takes the place of the box in the picture of the drops', () => {
    const sim = createSim({ seed: 3 });
    const material = new THREE.MeshBasicMaterial();
    const drops = new Drops(() => material, 8, 8);
    const decals = new DecalBatch(32, true, 'test');
    try {
      for (const item of [weapon(4, 5), weapon(4, 3)])
        sim.world.spawn(
          Drop({ what: 'item', amount: 1, tier: item.tier, item, age: 90 }),
          Position({ x: 1, z: 1 }),
          PrevPosition({ x: 1, z: 1 }),
        );
      const boxes = () => (drops.group.getObjectByName('drop_item') as THREE.InstancedMesh).count;
      drops.update(sim, 0, 1, decals);
      const all = boxes();
      const floor = new FloorFigures(bar, new THREE.Group(), () => false);
      drops.own = floor;
      drops.update(sim, 0, 1, decals);
      expect(boxes()).toBe(all - 1);
      // The light stands on the box, but begins above a weapon, or it would hide its middle.
      const beams = drops.group.getObjectByName('fx_loot_beams') as THREE.InstancedMesh;
      const feet = Array.from({ length: beams.count }, (_, i) => beams.instanceMatrix.array[i * 16 + 13]);
      expect(new Set(feet)).toEqual(new Set([Math.fround(floor.lightFrom), 0]));
      floor.dispose();
    } finally {
      drops.dispose();
      destroySim(sim);
    }
  });
});

test('the review jump lays the other finished models around the hero', () => {
  const review = reviews.find((r) => r.id === 'arsenal-uncanny-floor');
  if (!review) throw Error('no jump');
  const sim = createSim({ seed: review.seed });
  try {
    const inv = sim.world.get(Inventory);
    layUncanny(sim, inv, review);
    const models = observeWorld(sim).drops.map((d) => impossibleOf(d.drop.item));
    expect(new Set(models).size).toBe(MOST_ON_FLOOR);
    expect(models).not.toContain(null);
  } finally {
    destroySim(sim);
  }
});

test('the jumps start in the open, between the rows of lamps', () => {
  const start = (id: string) => {
    const review = reviews.find((r) => r.id === id);
    if (!review) throw Error(id);
    const sim = createSim({ seed: review.seed, scene: review.scene });
    try {
      prepareReview(sim, review);
      const hero = observeWorld(sim).players[0]?.position;
      if (!hero) throw Error('no hero');
      expect(walkable(sim.nav, hero.x, hero.z)).toBe(true);
      return hero;
    } finally {
      destroySim(sim);
    }
  };
  const open = start('arsenal-uncanny-hammer');
  expect(open.x - 55.3).toBeCloseTo(0.7);
  expect(open.z - 67.43).toBeCloseTo(-1.4, 1);
  expect(start('arsenal-uncanny-floor')).toEqual(open);
});

test('the portrait steps back for a pole with an own head, and only for that', () => {
  const viewport = createRigViewport({ scheduleFrame: () => 0, cancelFrame: () => {} });
  const look = (item: Item) => {
    viewport.sync({ equipped: { weapon: item } } as unknown as Parameters<typeof viewport.sync>[0]);
    viewport.setActive(true);
    viewport.tick(1 / 60);
    return viewport.camera.zoom;
  };
  try {
    expect(look(weapon(4, 6, 'rifle'))).toBe(1);
    expect(look(weapon(4, 6, 'halberd'))).toBeLessThan(0.9);
    expect(look(weapon(4, 3, 'halberd'))).toBe(1);
  } finally {
    viewport.dispose();
  }
});
