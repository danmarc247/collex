/** Spec tactical-combat: how the spark of a melee finisher is drawn and heard. */
import { expect, test, vi } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import type { DecalBatch, DecalSpec } from '../../../src/game/view/fx/decals';
import { FinisherArcs } from '../../../src/game/view/fx/finisherArcs';
import { HeroMarks } from '../../../src/game/view/fx/heroMarks';

const arc = { type: 'heroEffect', effect: 'arc', x: 2, z: 3, radius: 4, line: { x: 6, z: 3 } } as const;

function drawn(arcs: FinisherArcs, time: number) {
  const floor: DecalSpec[] = [];
  const light: DecalSpec[] = [];
  const into = (list: DecalSpec[]) =>
    ({ push: (s: DecalSpec) => list.push({ ...s, color: s.color.clone() }) }) as unknown as DecalBatch;
  arcs.update(time, into(floor), into(light));
  return { floor, light };
}
/** Where a line piece starts and ends. */
const ends = (s: DecalSpec) => {
  const [dx, dz] = [Math.sin(s.angle) * s.sz, Math.cos(s.angle) * s.sz];
  return { from: { x: s.x - dx, z: s.z - dz }, to: { x: s.x + dx, z: s.z + dz } };
};

test('the pieces join from the struck enemy to its neighbour', () => {
  const arcs = new FinisherArcs();
  arcs.add(arc, 1, false);
  const { floor } = drawn(arcs, 1.01);
  expect(floor.length).toBeGreaterThan(2);
  const pieces = floor.map(ends);
  expect(pieces[0]?.from.x).toBeCloseTo(2);
  expect(pieces[0]?.from.z).toBeCloseTo(3);
  expect(pieces.at(-1)?.to.x).toBeCloseTo(6);
  expect(pieces.at(-1)?.to.z).toBeCloseTo(3);
  for (let i = 1; i < pieces.length; i++) {
    expect(pieces[i]?.from.x).toBeCloseTo(pieces[i - 1]?.to.x ?? Number.NaN);
    expect(pieces[i]?.from.z).toBeCloseTo(pieces[i - 1]?.to.z ?? Number.NaN);
  }
});

test('it carries no hazard stripes, lights no lamp and is gone within a third of a second', () => {
  const marks = new HeroMarks();
  const lights = { flash: vi.fn() };
  const burst = vi.fn();
  marks.on(arc, { shock: vi.fn() }, { burst }, lights, 1, 0, false);
  expect(lights.flash).not.toHaveBeenCalled();
  expect(burst).toHaveBeenCalled();
  const arcs = new FinisherArcs();
  arcs.add(arc, 0, false);
  const { floor, light } = drawn(arcs, 0.05);
  expect([...floor, ...light].every((s) => s.stripes === 0 && s.flash === 0)).toBe(true);
  expect(drawn(arcs, 1 / 3).floor).toHaveLength(0);
});

test('reduced motion or flashing: one still line without added light or sparks', () => {
  const burst = vi.fn();
  new HeroMarks().on(arc, { shock: vi.fn() }, { burst }, { flash: vi.fn() }, 1, 0, true);
  expect(burst).not.toHaveBeenCalled();
  const arcs = new FinisherArcs();
  arcs.add(arc, 0, true);
  const early = drawn(arcs, 0.02);
  const late = drawn(arcs, 0.3);
  expect(early.light).toHaveLength(0);
  expect(early.floor).toHaveLength(1);
  expect(late.floor).toHaveLength(1);
  expect(late.floor[0]).toMatchObject({ x: early.floor[0]?.x, z: early.floor[0]?.z, sz: early.floor[0]?.sz });
  expect(late.floor[0]?.alpha).toBeLessThan(early.floor[0]?.alpha ?? 0);
});

test('its sound is its own, short, and plays once per frame at most', () => {
  const name = resolveSound(arc) ?? '';
  const def = SOUNDS[name];
  if (!def) throw new Error('no sound');
  expect(name).not.toBe(resolveSound({ ...arc, effect: 'strike' }));
  expect(def.maxPerFrame).toBe(1);
  expect(def.minGapTicks).toBeGreaterThan(0);
  for (const layer of def.layers) {
    const length =
      'noise' in layer
        ? layer.noise.dur
        : (layer.zzfx.attack ?? 0) + (layer.zzfx.sustain ?? 0) + (layer.zzfx.release ?? 0);
    expect((layer.at ?? 0) + length).toBeLessThan(0.5);
  }
});
