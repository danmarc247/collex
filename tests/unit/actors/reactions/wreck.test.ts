// openspec: art-direction-overhaul, minor-figure-look "Weight in reactions".
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import type { KitPart } from '../../../../src/game/view/actors/kits/motion';
import { type Crash, WRECK, Wreck } from '../../../../src/game/view/actors/reactions/deaths/wreck';

const MIDDLE = 1.4;
const LEGS = 5;
const trunk = new THREE.BoxGeometry(0.7, 0.6, 0.8);
const leg = new THREE.BoxGeometry(0.06, 0.8, 0.3).translate(0, -0.35, 0.12);

function part(key: string, x: number, y: number, z: number, turn = 0): KitPart {
  const swing = { type: 'swing', axis: new THREE.Vector3(1, 0, 0), speed: 1.3, amplitude: 0.13 } as const;
  return {
    key,
    bone: 'body',
    local: new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z),
    color: new THREE.Color(1, 1, 1),
    motion: key === 'body' ? null : swing,
  };
}

const parts = [
  part('body', 0, MIDDLE, 0),
  ...Array.from({ length: LEGS }, (_, i) => {
    const a = (i / LEGS) * Math.PI * 2 + 0.3;
    return part(`leg${i}`, Math.sin(a) * 0.15, MIDDLE - 0.06, Math.cos(a) * 0.15, a);
  }),
];
const wreck = new Wreck(parts, (p) => (p.key === 'body' ? trunk : leg), MIDDLE, 0.6);
const how = (over: Partial<Crash> = {}): Crash => ({
  left: 0.6,
  ahead: -0.8,
  seed: 0.37,
  calm: false,
  ...over,
});

function at(steps: number, crash: Crash) {
  const locals = parts.map(() => new THREE.Matrix4());
  const body = wreck.body(steps, crash, new THREE.Matrix4());
  wreck.pose(steps, crash, 0.5, body, locals);
  return { body, locals, world: locals.map((m) => body.clone().multiply(m)) };
}
function box(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const c = g.clone().applyMatrix4(m);
  c.computeBoundingBox();
  return c.boundingBox as THREE.Box3;
}
const off = (steps: number, crash: Crash) => {
  const rest = at(0, crash).locals;
  return at(steps, crash).locals.filter((m, i) =>
    m.elements.some((v, k) => Math.abs(v - ((rest[i] as THREE.Matrix4).elements[k] ?? 0)) > 1e-6),
  ).length;
};

describe('a drone goes down', () => {
  // Scenario: A death shows the blow
  test('it loses one leg after the other, and those on the struck side first', () => {
    const counts = Array.from({ length: WRECK.crash }, (_, s) => off(s, how()));
    expect(counts[0]).toBe(0);
    expect(counts.at(-1)).toBe(LEGS);
    for (let s = 1; s < counts.length; s++) {
      expect((counts[s] as number) - (counts[s - 1] as number)).toBeLessThanOrEqual(1);
      expect(counts[s]).toBeGreaterThanOrEqual(counts[s - 1] as number);
    }
    const crash = how({ left: 0, ahead: 1 });
    const rest = at(0, crash).locals;
    const first = at(2, crash).locals.findIndex((m, i) => !m.equals(rest[i] as THREE.Matrix4));
    // Pushed ahead means struck from behind.
    expect((parts[first] as KitPart).local.elements[14]).toBeLessThan(0);
  });

  test('nothing jumps: each part moves less than 40 cm in half a step', () => {
    for (const seed of [0.1, 0.37, 0.8]) {
      const crash = how({ seed });
      let last = at(0, crash).world;
      for (let s = 0.5; s <= 40; s += 0.5) {
        const now = at(s, crash).world;
        now.forEach((m, i) => {
          const p = new THREE.Vector3().setFromMatrixPosition(m);
          const q = new THREE.Vector3().setFromMatrixPosition(last[i] as THREE.Matrix4);
          expect(p.distanceTo(q), `seed ${seed} step ${s} part ${i}`).toBeLessThan(0.4);
        });
        last = now;
      }
    }
  });

  // Scenario: A body stops dead
  test('body and legs lie on the floor and do not move any more', () => {
    for (const seed of [0.1, 0.37, 0.8]) {
      const crash = how({ seed });
      const end = at(WRECK.over, crash);
      expect(end.world.map((m) => m.elements)).toEqual(at(60, crash).world.map((m) => m.elements));
      const trunkBox = box(trunk, end.world[0] as THREE.Matrix4);
      expect(trunkBox.min.y).toBeGreaterThan(-0.15);
      expect(trunkBox.min.y).toBeLessThan(0.05);
      for (let i = 1; i <= LEGS; i++) {
        const b = box(leg, end.world[i] as THREE.Matrix4);
        expect(b.min.y).toBeCloseTo(0, 2);
        expect(b.max.y).toBeLessThan(0.1);
      }
    }
  });

  // Scenario: Calm reactions
  test('with reduced motion it sinks in one piece, without a tilt', () => {
    const calm = how({ calm: true });
    for (const s of [4, 10, 30]) {
      expect(off(s, calm)).toBe(0);
      const turn = new THREE.Quaternion().setFromRotationMatrix(at(s, calm).body);
      expect(turn.angleTo(new THREE.Quaternion())).toBeCloseTo(0);
    }
  });

  test('the same death twice gives the same picture', () => {
    expect(at(9, how()).world.map((m) => m.elements)).toEqual(at(9, how()).world.map((m) => m.elements));
  });
});
