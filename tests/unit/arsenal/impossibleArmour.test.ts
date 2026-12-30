/** openspec: impossible-arsenal. The armour of the two highest tiers: which pieces show, how they follow, and that they cut nobody. */
import { existsSync, statSync } from 'node:fs';
import * as THREE from 'three/webgpu';
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import {
  armourPicture,
  CASTS,
  LARGER_BODY,
  ONE_SIDE,
  wornOwn,
} from '../../../src/game/contracts/impossibleArmour';
import { feelers } from '../../../src/game/view/actors/arsenal/impossible/evade';
import type { Figure } from '../../../src/game/view/actors/arsenal/impossible/holder';
import { type ImpossibleFacts, poseParts } from '../../../src/game/view/actors/arsenal/impossible/motion';
import { runningWearer, standingWearer } from '../../../src/game/view/actors/arsenal/impossible/wearers';
import { LATE, WornCast } from '../../../src/game/view/actors/arsenal/impossible/worn';
import type { HeroBoneName } from '../../../src/game/view/actors/hero-rig';
import type { ItemSlot, Tier, WeaponClass } from '../../../src/sim/items';
import { bodyHulls, depthIn } from '../fixtures/bodyHull';
import { heroPuppet } from '../fixtures/heroPuppet';

const file = (id: string) => `public/assets/arsenal/${id}.glb`;
/** Every set that is built, also one that is not ready to be worn (`CASTS`). */
const BUILT = [ONE_SIDE, LARGER_BODY];
const ALL: ItemSlot[] = ['head', 'chest', 'gloves', 'boots'];
const wearing = (tier: Tier, ...slots: ItemSlot[]) =>
  Object.fromEntries(slots.map((s) => [s, { tier }])) as Parameters<typeof wornOwn>[0];

interface Built {
  readonly facts: ImpossibleFacts;
  readonly triangles: number;
  /** Corners of each part in the drawing pose, every third of them. */
  readonly corners: readonly THREE.Vector3[][];
}
const sets = new Map<string, Built>();
const of = (id: string) => sets.get(id) as Built;

beforeAll(async () => {
  for (const id of BUILT) {
    const root = (await (await modelReader()).read(file(id))).getRoot();
    const node = root.listNodes().find((n) => n.getMesh());
    const piece = node?.getMesh()?.listPrimitives()[0];
    const [at, joint] = ['POSITION', 'JOINTS_0'].map((n) => piece?.getAttribute(n));
    const bind = root.listSkins()[0]?.getInverseBindMatrices();
    if (!node || !piece || !at || !joint || !bind) throw Error('no armour');
    const facts = node.getExtras() as unknown as ImpossibleFacts;
    const corners: THREE.Vector3[][] = facts.moves.map(() => []);
    const m = new THREE.Matrix4();
    for (let i = 0; i < at.getCount(); i += 3) {
      const part = Number(joint.getElement(i, [0])[0]) - 1;
      m.fromArray(bind.getElement(part + 1, []));
      corners[part]?.push(
        new THREE.Vector3(...(at.getElement(i, [0, 0, 0]) as [number, number, number])).applyMatrix4(m),
      );
    }
    sets.set(id, { facts, corners, triangles: (piece.getIndices()?.getCount() ?? 0) / 3 });
  }
});

const figure = (id: string, watched = true): Figure => {
  const { facts, corners } = of(id);
  const parts = facts.moves.map(() => new THREE.Bone());
  const root = new THREE.Group();
  root.add(...parts);
  return {
    root,
    parts,
    moves: facts.moves,
    feelers: watched ? corners.map((c) => feelers(c)) : undefined,
    pose: (time) => poseParts(parts, facts.moves, time),
    shadow: vi.fn(),
    dispose: vi.fn(),
  };
};

describe('the file', () => {
  test.each(BUILT)('%s keeps to the budget of the whole set and names its impossible parts', (id) => {
    const { facts, triangles } = of(id);
    expect(triangles).toBeLessThanOrEqual(5000);
    expect(statSync(file(id)).size).toBeLessThanOrEqual(1024 * 1024);
    const free = facts.moves.filter((m) => m.kind !== 'still').length;
    if (id === LARGER_BODY) {
      expect(facts.tier).toBe(6);
      expect(facts.cannot.length).toBeGreaterThanOrEqual(3);
      expect(free).toBe(facts.moves.length);
    } else {
      expect(facts.tier).toBe(5);
      expect(facts.cannot).toHaveLength(1);
      expect(free).toBe(1);
    }
    for (const slot of ALL) {
      expect(facts.moves.some((m) => m.slot === slot && m.bone)).toBe(true);
      expect(existsSync(`public/assets/arsenal/${id}_${slot}.webp`)).toBe(true);
    }
  });
});

describe('which pieces show', () => {
  test('those of the two highest tiers, each its own model, and the bag shows their pictures', () => {
    const out = new Map<ItemSlot, string>();
    const mixed = { ...wearing(6, 'head', 'boots'), ...wearing(5, 'chest'), ...wearing(4, 'gloves') };
    expect([...wornOwn(mixed, out)].sort()).toEqual([
      ['boots', LARGER_BODY],
      ...(CASTS.includes(ONE_SIDE) ? [['chest', ONE_SIDE]] : []),
      ['head', LARGER_BODY],
    ]);
    expect([...wornOwn(null, out)]).toEqual([]);
    expect(armourPicture({ tier: 6, kind: 'gloves' } as never)).toBe(`${LARGER_BODY}_gloves`);
    expect(armourPicture({ tier: 5, kind: 'gloves' } as never)).toBe(
      CASTS.includes(ONE_SIDE) ? `${ONE_SIDE}_gloves` : null,
    );
    expect(armourPicture({ tier: 6, kind: 'lanyard' } as never)).toBeNull();
    expect(armourPicture({ tier: 4, kind: 'gloves' } as never)).toBeNull();
  });

  test.each(BUILT)(
    'the standard pieces of %s stay until the model is there; one piece taken off takes only its plates',
    (id) => {
      const worn = (...slots: ItemSlot[]) => new Map(slots.map((s) => [s, id]));
      let ready: Figure | null = null;
      const cast = new WornCast((name) => (name === id ? ready : null), BUILT);
      const wearer = standingWearer(new THREE.Group());
      expect(cast.wear(wearer, worn(...ALL), null, null)).toBe(false);
      expect(cast.own.size).toBe(0);
      ready = figure(id);
      expect(cast.wear(wearer, worn(...ALL), null, null)).toBe(true);
      expect([...cast.own]).toEqual(ALL);
      expect(cast.wear(wearer, worn('head'), null, null)).toBe(true);
      for (const [i, m] of of(id).facts.moves.entries())
        expect(ready.parts[i]?.scale.x).toBe(m.slot === 'head' ? 1 : 0);
      expect(cast.wear(wearer, worn(), null, null)).toBe(true);
      expect(wearer.root.children).toHaveLength(0);
      expect(ready.dispose).toHaveBeenCalledOnce();
    },
  );

  test('pieces of both tiers together', () => {
    const made = new Map(BUILT.map((id) => [id, figure(id)]));
    const cast = new WornCast((id) => made.get(id) ?? null, BUILT);
    const root = new THREE.Group();
    const mixed = new Map<ItemSlot, string>([
      ['head', LARGER_BODY],
      ['chest', ONE_SIDE],
    ]);
    expect(cast.wear(standingWearer(root), mixed, null, null)).toBe(true);
    expect([...cast.own].sort()).toEqual(['chest', 'head']);
    expect(root.children).toHaveLength(2);
    for (const [id, slot] of [
      [LARGER_BODY, 'head'],
      [ONE_SIDE, 'chest'],
    ] as const)
      for (const [i, m] of of(id).facts.moves.entries())
        expect(made.get(id)?.parts[i]?.scale.x).toBe(m.slot === slot ? 1 : 0);
  });
});

describe('on K-04 in movement', () => {
  const armoured = async (id: string, weapon: WeaponClass, calm = false, watched = true) => {
    const { facts } = of(id);
    const puppet = await heroPuppet(weapon, { calm });
    const own = figure(id, watched);
    const cast = new WornCast(() => own, [id]);
    const wearer = runningWearer(puppet.hero);
    const slots = new Map(ALL.map((slot) => [slot, id]));
    let n = 0;
    return {
      puppet,
      own,
      wear: () => cast.wear(wearer, slots, calm ? null : 1 / 60, calm ? null : n++ / 60),
      /** Where the plate would be without delay. */
      due(i: number) {
        const { bone, pivot } = facts.moves[i] as ImpossibleFacts['moves'][number];
        return new THREE.Vector3(...pivot).applyMatrix4(wearer.joint(bone as string, new THREE.Matrix4()));
      },
    };
  };

  // Scenario: Running and dodging
  test.each(
    CASTS.flatMap((id) =>
      (['halberd', 'baton', 'shotgun', 'rifle', 'proptool'] as const).map((w) => [id, w] as const),
    ),
  )('no plate of %s lies more than 2 cm in body or floor with a %s', async (id, weapon) => {
    const { facts, corners } = of(id);
    const hulls = [...(await bodyHulls())];
    const { puppet, own, wear, due } = await armoured(id, weapon);
    const worst = new Map<string, number>();
    let lowest = 1;
    const furthest = new Map<string, number>();
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const look = (what: string) => {
      wear();
      puppet.rig.root.updateMatrixWorld(true);
      const { hero } = puppet;
      const inverse = hulls.map(([name]) => {
        const i = hero.i(name as HeroBoneName);
        const m = new THREE.Matrix4().multiplyMatrices(
          (hero.bones[i] as THREE.Bone).matrixWorld,
          hero.skeleton.boneInverses[i] as THREE.Matrix4,
        );
        return m.invert();
      });
      for (const [i, m] of facts.moves.entries()) {
        const off =
          (own.parts[i] as THREE.Bone).scale.x * due(i).distanceTo((own.parts[i] as THREE.Bone).position);
        furthest.set(`${what} ${i}`, Math.max(furthest.get(`${what} ${i}`) ?? 0, off));
        const world = (own.parts[i] as THREE.Bone).matrixWorld;
        if (!(own.parts[i] as THREE.Bone).scale.x) continue;
        for (const c of corners[i] as THREE.Vector3[]) {
          p.copy(c).applyMatrix4(world);
          lowest = Math.min(lowest, p.y);
          for (const [k, [bone, hull]] of hulls.entries()) {
            const deep = depthIn(hull, q.copy(p).applyMatrix4(inverse[k] as THREE.Matrix4));
            const key = `${m.slot} ${i} in ${bone}, ${what}`;
            if (deep > (worst.get(key) ?? 0)) worst.set(key, deep);
          }
        }
      }
    };
    const act = (what: string, keys: Parameters<typeof puppet.hold>[0], steps: number) =>
      puppet.hold(keys, steps, (n) => (n % 3 ? wear() : look(what)));
    act('stand', {}, 20);
    act('run', { z: 1 }, 50);
    act('turn', { x: -1, z: -1 }, 30);
    act('strike', { attack: true }, 150);
    act('dodge', { x: 1, dodge: true }, 40);
    puppet.enter('hit');
    act('hit', {}, 20);
    puppet.enter('dead');
    act('fall', {}, 70);
    const cuts = [...worst].filter(([, d]) => d > 0.02).sort((a, b) => b[1] - a[1]);
    expect(cuts).toEqual([]);
    expect(lowest).toBeGreaterThan(-0.02);
    // They give way, but stay with their wearer. Under a body that fell on them they slide out.
    for (const [when, off] of furthest) if (!when.startsWith('fall')) expect(off, when).toBeLessThan(0.45);
  });

  test.each(CASTS)(
    'free plates of %s come late, worn ones never; with Reduced motion none is late',
    async (id) => {
      const { facts } = of(id);
      for (const calm of [false, true]) {
        const { puppet, own, wear, due } = await armoured(id, 'baton', calm, false);
        let most = 0;
        let worn = 0;
        const behind = () => {
          wear();
          for (const [i, m] of facts.moves.entries()) {
            const late = due(i).distanceTo((own.parts[i] as THREE.Bone).position);
            if (m.kind === 'still') worn = Math.max(worn, late);
            else most = Math.max(most, late);
          }
        };
        puppet.hold({ z: 1 }, 30, behind).hold({ x: 1 }, 30, behind).hold({ attack: true }, 60, behind);
        const drift = Math.max(...facts.moves.map((m) => m.reach));
        expect(worn).toBeLessThan(1e-6);
        if (calm) expect(most).toBeLessThan(1e-6);
        else {
          expect(most).toBeGreaterThan(0.01);
          expect(most).toBeLessThanOrEqual(LATE.metres + drift + 1e-6);
        }
      }
    },
  );
});
