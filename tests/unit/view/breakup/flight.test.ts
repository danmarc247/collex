import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import type { Blow, BlowKind } from '../../../../src/game/view/level/props/breakup/blow';
import type { Body } from '../../../../src/game/view/level/props/breakup/body';
import { type Broken, LIMITS, Pool } from '../../../../src/game/view/level/props/breakup/pool';
import { Room } from '../../../../src/game/view/level/props/breakup/room';
import { HEX_ROW, HEX_W, hexToWorld, worldToHex } from '../../../../src/sim/core';
import type { Level, PropKind } from '../../../../src/sim/level';
import { BREAKABLE, kitCuts } from '../../fixtures/breakupPieces';

const SIZE = 24;
const hall = (props: Level['props'] = []): Level =>
  ({
    w: SIZE,
    h: SIZE,
    seed: 7,
    depth: 1,
    props,
    tiles: Uint8Array.from({ length: SIZE * SIZE }, (_, i) => {
      const [x, z] = [i % SIZE, Math.floor(i / SIZE)];
      return x > 0 && z > 0 && x < SIZE - 1 && z < SIZE - 1 ? 1 : 2;
    }),
  }) as unknown as Level;

const pieces = new Map<PropKind, Broken['pieces']>();
for (const cut of kitCuts())
  if (cut.zone === 'corroded_noir' && !pieces.has(cut.kind)) pieces.set(cut.kind, cut.pieces);

const MIDDLE = { x: 12 * HEX_W, z: 11.5 * HEX_ROW };
const BLOWS: readonly BlowKind[] = ['heavy', 'light', 'shot', 'dash', 'blast', 'burst'];

function broken(kind: PropKind, blow: Blow, at = MIDDLE, index = 3): Broken {
  return { index, ...at, yaw: 0.7, scale: 1, pieces: pieces.get(kind) ?? [], blow };
}
interface Flown {
  readonly bodies: readonly Body[];
  readonly peak: number;
  readonly seconds: number;
}
function fly(what: Broken, calm = false, level = hall()): Flown {
  const pool = new Pool(LIMITS.full, new Room(level), 7);
  const bodies = pool.add(what, 1, calm);
  let [peak, seconds] = [0, 0];
  for (; seconds < 6 && pool.flying > 0; seconds += 1 / 60) {
    pool.step(1 / 60);
    for (const b of bodies) peak = Math.max(peak, b.at.y);
  }
  return { bodies, peak, seconds };
}
const mean = (bodies: readonly Body[], of: (b: Body) => number): number =>
  bodies.reduce((sum, b) => sum + of(b), 0) / bodies.length;
const travel = (f: Flown, from = MIDDLE): number =>
  mean(f.bodies, (b) => Math.hypot(b.at.x - from.x, b.at.z - from.z));

function lowest(b: Body): number {
  const at = b.piece?.geometry.getAttribute('position');
  const v = new THREE.Vector3();
  let low = Infinity;
  for (let i = 0; i < (at?.count ?? 0); i++)
    low = Math.min(
      low,
      v.fromBufferAttribute(at as THREE.BufferAttribute, i).applyQuaternion(b.turn).y + b.at.y,
    );
  return low;
}

// Scenario: Direction of the blow
describe('the blow decides the flight', () => {
  const sides = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (k * Math.PI) / 4);
  for (const kind of ['heavy', 'light', 'shot', 'dash', 'blast'] as const)
    test(`pieces move away from a ${kind} blow from any side`, () => {
      for (const what of BREAKABLE)
        for (const a of sides) {
          const blow = { kind, dx: Math.sin(a), dz: Math.cos(a) };
          const { bodies } = fly(broken(what, blow));
          const along = mean(bodies, (b) => (b.at.x - MIDDLE.x) * blow.dx + (b.at.z - MIDDLE.z) * blow.dz);
          expect(along, `${what} at ${a.toFixed(1)}`).toBeGreaterThan(0.2);
        }
    });

  test('a heavy weapon throws farther than a light one, an explosion highest', () => {
    for (const what of BREAKABLE) {
      const by = (kind: BlowKind) => fly(broken(what, { kind, dx: 1, dz: 0 }));
      expect(travel(by('heavy')), what).toBeGreaterThan(travel(by('light')));
      const blast = by('blast').peak;
      for (const kind of ['heavy', 'light', 'shot', 'dash'] as const)
        expect(blast, `${what} ${kind}`).toBeGreaterThanOrEqual(by(kind).peak);
    }
  });

  // Scenario: Same blow, same flight
  test('the same break ends at the same places', () => {
    const run = () =>
      fly(broken('crate', { kind: 'heavy', dx: 1, dz: 0 })).bodies.map((b) => [
        ...b.at.toArray(),
        ...b.turn.toArray(),
      ]);
    expect(run()).toEqual(run());
  });
});

// Scenario: At rest on the floor
describe('rest', () => {
  for (const what of BREAKABLE)
    test(`${what} comes to rest flat on the floor`, () => {
      for (const kind of BLOWS) {
        const { bodies, seconds } = fly(broken(what, { kind, dx: 0.6, dz: 0.8 }));
        expect(seconds, kind).toBeLessThan(5);
        for (const b of bodies) {
          expect(b.phase, kind).not.toBe('flying');
          const low = lowest(b);
          expect(low).toBeGreaterThan(-0.002);
          expect(low).toBeLessThan(0.02);
          if ((b.piece?.round ?? -1) >= 0) continue;
          // The axis that points up must not be the long one of a narrow piece.
          const up = [0, 1, 2].map((i) =>
            Math.abs(new THREE.Vector3().setComponent(i, 1).applyQuaternion(b.turn).y),
          );
          const i = up.indexOf(Math.max(...up));
          const others = [0, 1, 2].filter((k) => k !== i).map((k) => b.half.getComponent(k));
          expect(Math.min(...others), `${kind} ${b.half.toArray()}`).toBeGreaterThan(
            b.half.getComponent(i) * 0.5,
          );
        }
      }
    });
});

// Scenario: Inside the room
describe('walls', () => {
  test('nothing passes a wall or rests in one', () => {
    const places = [
      hexToWorld(1, 1),
      hexToWorld(1, 12),
      hexToWorld(SIZE - 2, SIZE - 2),
      hexToWorld(12, SIZE - 2),
    ];
    let [left, all] = [0, 0];
    for (const what of BREAKABLE)
      for (const place of places)
        for (const kind of BLOWS) {
          const a = Math.atan2(place.x - MIDDLE.x, place.z - MIDDLE.z);
          const { bodies } = fly(broken(what, { kind, dx: Math.sin(a), dz: Math.cos(a) }, place));
          for (const b of bodies) {
            const { col, row } = worldToHex(b.at.x, b.at.z);
            expect(
              col > 0 && row > 0 && col < SIZE - 1 && row < SIZE - 1,
              `${what} ${kind} ${col},${row}`,
            ).toBe(true);
            all++;
            if (b.stuck) left++;
          }
        }
    // A piece without a place dissolves. That has to stay rare.
    expect(left / all).toBeLessThan(0.02);
  });

  test('pieces stop at furniture that still stands', () => {
    const [x, z] = [MIDDLE.x + 1.6, MIDDLE.z];
    const level = hall([
      { kind: 'crate', x, z, rot: 0, solid: true, breakable: true },
    ] as unknown as Level['props']);
    const { bodies } = fly(broken('locker', { kind: 'heavy', dx: 1, dz: 0 }, MIDDLE, 9), false, level);
    for (const b of bodies.filter((p) => !p.stuck))
      expect(Math.hypot(b.at.x - x, b.at.z - z)).toBeGreaterThan(0.35);
  });
});

// Scenario: A hall full of furniture
describe('limits', () => {
  for (const [name, limits] of Object.entries(LIMITS))
    test(`60 breaks at once and 60 more stay within the limits (${name})`, () => {
      const pool = new Pool(limits, new Room(hall()), 7);
      const wave = (first: number) => {
        for (let i = 0; i < 60; i++) {
          const what = BREAKABLE[i % BREAKABLE.length] as PropKind;
          const at = { x: MIDDLE.x + (i % 10) - 5, z: MIDDLE.z + Math.floor(i / 10) - 3 };
          expect(
            pool.add(broken(what, { kind: 'blast', dx: 1, dz: 0 }, at, first + i), 60, false).length,
          ).toBeGreaterThan(0);
        }
      };
      const count = (phases: readonly string[]) => pool.bodies.filter((b) => phases.includes(b.phase)).length;
      wave(0);
      for (let i = 0; i < 900; i++) {
        if (i === 30) wave(60);
        if (i % 40 === 0 && i > 300)
          for (let k = 0; k < 5; k++)
            pool.add(broken('crate', { kind: 'heavy', dx: 0, dz: 1 }, MIDDLE, i + k), 5, false);
        pool.step(1 / 60);
        expect(count(['flying', 'settling'])).toBeLessThanOrEqual(limits.flying);
        expect(count(['resting', 'leaving'])).toBeLessThanOrEqual(limits.resting);
        expect(count(['flying', 'settling'])).toBe(pool.flying);
      }
    });
});

// Scenario: Reduced motion
test('with Reduced motion pieces stay near and rest early', () => {
  for (const what of BREAKABLE)
    for (const kind of BLOWS) {
      const blow = { kind, dx: 1, dz: 0 };
      const [wild, calm] = [fly(broken(what, blow)), fly(broken(what, blow), true)];
      expect(calm.seconds, `${what} ${kind}`).toBeLessThan(1.5);
      const moved = (f: Flown) =>
        mean(f.bodies, (b) => {
          const home = (b.piece?.home ?? new THREE.Vector3())
            .clone()
            .applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.7);
          return b.piece?.chip ? 0 : Math.hypot(b.at.x - MIDDLE.x - home.x, b.at.z - MIDDLE.z - home.z);
        });
      expect(moved(calm), `${what} ${kind}`).toBeLessThan(moved(wild) * 0.5);
    }
});
