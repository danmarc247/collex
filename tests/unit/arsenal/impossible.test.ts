/** openspec: impossible-arsenal. Which model an item has, how its parts move, how it comes into a hand. */
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { IMPOSSIBLE, impossibleOf, READY } from '../../../src/game/contracts/impossibleArsenal';
import { reviews } from '../../../src/game/contracts/reviews';
import { packUncanny } from '../../../src/game/game/reviewUncanny';
import { itemPortrait } from '../../../src/game/hud/inventory/portrait';
import { type Figure, WeaponHolder } from '../../../src/game/view/actors/arsenal/impossible/holder';
import { type Movement, poseParts } from '../../../src/game/view/actors/arsenal/impossible/motion';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem, type Item, type Tier, WEAPON_CLASSES } from '../../../src/sim/items';
import { observeWorld } from '../../../src/sim/observations';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import { Inventory } from '../../../src/sim/world/traits';

const weapon = (id: number, tier: Tier, weaponClass: Item['weaponClass'] = 'rifle'): Item =>
  ({ id, tier, kind: 'weapon', weaponClass, base: 'x', name: 'x' }) as Item;

describe('the model of an item', () => {
  // Scenario: Same item, same model
  test('follows from the item alone, also after it was written to a file and read again', () => {
    const inv = { nextId: 1 } as Parameters<typeof generateItem>[1];
    for (let seed = 1; seed < 40; seed++) {
      const item = generateItem(createRng(seed), inv, { kind: 'weapon', tier: seed % 2 ? 5 : 6, level: 9 });
      const again = JSON.parse(JSON.stringify(item)) as Item;
      again.calibration = 7;
      again.locked = true;
      expect(impossibleOf(again)).toBe(impossibleOf(item));
    }
  });

  test('is one of two for each class in tier 5 and in tier 6, and both appear', () => {
    const all = WEAPON_CLASSES.flatMap((wc) => [...IMPOSSIBLE[wc][5], ...IMPOSSIBLE[wc][6]]);
    expect(new Set(all).size).toBe(20);
    for (const id of READY) expect(all).toContain(id);
    expect(impossibleOf(weapon(4, 5))).toBe('rifle_tripwire');
    expect(impossibleOf(weapon(4, 6, 'halberd'))).toBe('halberd_quarry');
  });

  test('is the one of its class below tier 5, for what is no weapon, and while a model is not built yet', () => {
    for (const tier of [1, 2, 3, 4] as const) expect(impossibleOf(weapon(4, tier))).toBeNull();
    expect(impossibleOf({ ...weapon(4, 6), kind: 'head', weaponClass: null })).toBeNull();
    expect(impossibleOf(null)).toBeNull();
    for (const wc of WEAPON_CLASSES)
      for (const tier of [5, 6] as const)
        for (const id of [4, 5]) {
          const model = IMPOSSIBLE[wc][tier][id % 2] as string;
          expect(impossibleOf(weapon(id, tier, wc))).toBe(READY.has(model) ? model : null);
        }
  });
});

describe('parts that move', () => {
  const moves: Movement[] = [
    { pivot: [0.8, 0.1, 0], axis: [1, 0, 0], kind: 'turn', speed: 1, reach: 0, phase: 0 },
    { pivot: [0, 1, 0], axis: [0, 1, 0], kind: 'sway', speed: 0.5, reach: 0.3, phase: 1 },
    { pivot: [0, 1, 0], axis: [1, 0, 0], kind: 'drift', speed: 0.7, reach: 0.02, phase: 0 },
  ];
  const bones = () => moves.map(() => new THREE.Bone());
  const state = (all: THREE.Bone[]) => all.map((b) => [...b.position.toArray(), ...b.quaternion.toArray()]);

  test('stand where the time of the game puts them, whatever was drawn before', () => {
    const [a, b] = [bones(), bones()];
    for (const t of [0.1, 3, 9.7]) poseParts(a, moves, t);
    poseParts(b, moves, 9.7);
    expect(state(a)).toEqual(state(b));
    poseParts(b, moves, 11);
    expect(state(a)).not.toEqual(state(b));
  });

  test('stand still at their place with Reduced motion', () => {
    const all = bones();
    poseParts(all, moves, 9.7);
    poseParts(all, moves, null);
    const rest = moves.map((m) => [...m.pivot, 0, 0, 0, 1]);
    expect(state(all)).toEqual(rest);
  });
});

describe('a weapon in the hand', () => {
  const figure = (): Figure => ({
    root: new THREE.Group(),
    parts: [],
    moves: [],
    pose: vi.fn(),
    shadow: vi.fn(),
    dispose: vi.fn(),
  });
  const hand = () => {
    const slot = new THREE.Group();
    const anchor = new THREE.Mesh();
    anchor.name = 'weapon_rifle';
    anchor.scale.setScalar(0.5);
    slot.add(anchor);
    return { slot, anchor };
  };

  // Scenario: Equip in a fight
  test('is the model of its class until its own one is ready, then changes place with it', () => {
    let ready: Figure | null = null;
    const holder = new WeaponHolder(() => ready);
    const { slot, anchor } = hand();
    expect(holder.hold(anchor, 'rifle_tripwire', 1)).toBe(false);
    expect(anchor.visible).toBe(true);
    const own = figure();
    ready = own;
    expect(holder.hold(anchor, 'rifle_tripwire', 2)).toBe(true);
    expect(anchor.visible).toBe(false);
    // Grip and left hand are found by the first child of the slot and its name.
    expect(slot.children[0]).toBe(anchor);
    expect(own.root.parent).toBe(slot);
    expect(own.root.scale.x).toBe(0.5);
    expect(own.pose).toHaveBeenLastCalledWith(2);
    expect(holder.hold(anchor, 'rifle_tripwire', null)).toBe(false);
    expect(own.pose).toHaveBeenLastCalledWith(null);
  });

  test('gives way to the next one', () => {
    const own = figure();
    const holder = new WeaponHolder(() => own);
    const { slot, anchor } = hand();
    holder.hold(anchor, 'rifle_tripwire', 1);
    expect(holder.hold(anchor, null, 2)).toBe(true);
    expect(anchor.visible).toBe(true);
    expect(own.root.parent).toBeNull();
    expect(own.dispose).toHaveBeenCalledOnce();
    holder.hold(anchor, 'rifle_tripwire', 3);
    holder.dispose();
    expect(slot.children).toEqual([anchor]);
  });
});

// Scenario: Same run
test('the same inputs end in the same state with the class model and with the own one', () => {
  const play = (own: boolean): string => {
    const sim = createSim({ seed: 11, scene: 'tenement' });
    try {
      const inv = sim.world.get(Inventory);
      const jump = reviews.find((r) => r.id === 'arsenal-uncanny-rifle');
      if (!inv || !jump) throw Error('nothing to play with');
      packUncanny(inv, jump);
      const anchor = new THREE.Mesh();
      new THREE.Group().add(anchor);
      const bone = new THREE.Bone();
      const turn: Movement = {
        pivot: [0, 0, 0],
        axis: [1, 0, 0],
        kind: 'turn',
        speed: 1,
        reach: 0,
        phase: 0,
      };
      const holder = new WeaponHolder(() => ({
        root: new THREE.Group(),
        parts: [],
        moves: [],
        pose: (time) => poseParts([bone], [turn], time),
        shadow: () => {},
        dispose: () => {},
      }));
      const actions = noActions();
      actions.commands.push({ type: 'spawn_enemy', kind: 'standin', count: 5, radius: 4 });
      for (let n = 0; n < 240; n++) {
        step(sim, {
          ...actions,
          moveX: Math.sin(n / 30),
          attack: n % 40 < 25,
          commands: n ? [] : actions.commands,
        });
        if (own) holder.hold(anchor, impossibleOf(observeWorld(sim).inventory?.equipped.weapon), n / 60);
      }
      expect(anchor.visible).toBe(!own);
      const { players, enemies, drops, run, inventory } = observeWorld(sim);
      expect(enemies.length).toBeGreaterThan(0);
      return JSON.stringify({ players, enemies, drops, run, inventory });
    } finally {
      destroySim(sim);
    }
  };
  expect(play(true)).toBe(play(false));
});

describe('picture and jump', () => {
  afterEach(() => vi.unstubAllGlobals());

  const jumps = reviews.filter((r) => r.id.startsWith('arsenal-uncanny-'));

  test('every finished model has a review jump that puts it into the hand', () => {
    const shown = jumps.map((review) => {
      const sim = createSim({ seed: review.seed });
      try {
        const inv = sim.world.get(Inventory);
        if (!inv) throw Error('no inventory');
        packUncanny(inv, review);
        return impossibleOf(inv.equipped.weapon);
      } finally {
        destroySim(sim);
      }
    });
    expect(new Set(shown)).toEqual(READY);
  });

  test('the picture in the bag is the one of the model', () => {
    class El {
      style = { setProperty: vi.fn() };
      attributes: Record<string, string> = {};
      children: unknown[] = [];
      src = '';
      setAttribute(k: string, v: string) {
        this.attributes[k] = v;
      }
      append(...c: unknown[]) {
        this.children.push(...c);
      }
      appendChild(c: unknown) {
        this.children.push(c);
        return c;
      }
      addEventListener() {}
    }
    const made: El[] = [];
    const make = () => {
      const el = new El();
      made.push(el);
      return el;
    };
    vi.stubGlobal('document', {
      createElement: make,
      createElementNS: make,
      createTextNode: () => ({}),
    });
    itemPortrait(weapon(4, 5), 24);
    expect(made.some((el) => el.src.endsWith('assets/arsenal/rifle_tripwire.webp'))).toBe(true);
    made.length = 0;
    itemPortrait(weapon(4, 4), 24);
    expect(made.some((el) => el.src.endsWith('assets/field/inventory.webp'))).toBe(true);
  });
});
