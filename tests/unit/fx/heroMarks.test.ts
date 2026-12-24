/** Specs floodlight-strobe, pole-cannon-ring and skill-kinds: what the marks may do. */
import { expect, test, vi } from 'vitest';
import type { DecalBatch, DecalSpec } from '../../../src/game/view/fx/decals';
import { coneLevel, HeroMarks } from '../../../src/game/view/fx/heroMarks';
import { FlashLights } from '../../../src/game/view/fx/lights';
import { Trails } from '../../../src/game/view/fx/trails';

const cone = { type: 'heroEffect', effect: 'strobe', x: 0, z: 0, radius: 5, angle: 0, arc: 0.87 } as const;
const swing = { type: 'swing', entity: 1, weapon: 'halberd', x: 0, z: 0, angle: 0, range: 3.2 } as const;

function setup() {
  const marks = new HeroMarks();
  const lights = { flash: vi.fn() };
  const shock = vi.fn();
  const throwCone = (time: number, calm: boolean) =>
    marks.on(cone, { shock }, { burst: vi.fn() }, lights, 1, time, calm);
  return { marks, lights, shock, throwCone };
}

test('fast cones become bright at most 3 times in any second', () => {
  const { marks, lights, throwCone } = setup();
  const starts: number[] = [];
  for (let i = 0; i < 120; i += 6) {
    const before = lights.flash.mock.calls.length;
    throwCone(i / 60, false);
    if (lights.flash.mock.calls.length > before) starts.push(i / 60);
  }
  expect(marks.activeCones.filter((c) => c.bright)).toHaveLength(starts.length);
  expect(starts.length).toBeGreaterThan(3);
  for (const from of starts) expect(starts.filter((t) => t >= from && t < from + 1).length).toBeLessThan(4);
});

test('with reduced flashing the cone rises slowly, stays below half and lights no lamp', () => {
  const { marks, lights, throwCone } = setup();
  throwCone(0, true);
  expect(marks.activeCones[0]?.bright).toBe(false);
  expect(lights.flash).not.toHaveBeenCalled();
  const levels = Array.from({ length: 60 }, (_, i) => coneLevel(i / 60, false));
  const peak = Math.max(...levels);
  expect(peak).toBeLessThan(0.5);
  expect(levels.indexOf(peak) / 60).toBeGreaterThanOrEqual(0.2);
});

test('only the full circle of the pole-cannon draws the ring', () => {
  const { marks, shock } = setup();
  marks.onSwing({ ...swing, arc: 2.6 }, { shock }, 0, false);
  marks.onSwing({ ...swing, weapon: 'baton', arc: Math.PI * 2 }, { shock }, 0, false);
  expect(shock).not.toHaveBeenCalled();
  marks.onSwing({ ...swing, arc: Math.PI * 2 }, { shock }, 0, false);
  expect(shock).toHaveBeenCalledExactlyOnceWith('sonic', 0, 0, 3.2, 0, false);
});

/** Radius of the ring on the floor `age` seconds after the hit. */
function ringAt(age: number, calm: boolean): number {
  const trails = new Trails();
  new HeroMarks().onSwing({ ...swing, arc: Math.PI * 2 }, trails, 0, calm);
  const seen: DecalSpec[] = [];
  trails.update(age, { push: (s: DecalSpec) => seen.push({ ...s }) } as unknown as DecalBatch);
  const ring = seen[0];
  if (!ring) throw new Error('no ring');
  return ring.sx * ring.fill;
}

test('the ring ends at the reach; with reduced motion it starts there', () => {
  expect(ringAt(0.44, false)).toBeCloseTo(3.2, 1);
  expect(ringAt(0.02, false)).toBeLessThan(1);
  expect(ringAt(0, true)).toBeCloseTo(3.2, 1);
});

test('no lamp shines while flashing is reduced', () => {
  const lights = new FlashLights(1);
  lights.enabled = false;
  lights.flash('strobe', 0, 0, 0);
  lights.update(0);
  expect(lights.group.children.map((l) => (l as unknown as { intensity: number }).intensity)).toEqual([0]);
});
