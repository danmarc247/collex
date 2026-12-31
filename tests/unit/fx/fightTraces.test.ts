/** Spec surface-wear, "Fights leave traces": which marks an event leaves, how many, and when they go. */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import type { TierName } from '../../../src/engine/quality';
import {
  TRACE_BUDGET,
  TRACE_LOOKS,
  tracePaint,
  WEAPON_TRACES,
} from '../../../src/game/view/fx/traces/traceTable.data';
import { TILESET_IDS } from '../../../src/game/view/level/tilesets';
import { WEAPON_CLASSES } from '../../../src/shared/worldVocab';
import type { SimEvent } from '../../../src/sim/world/events';
import { walkable } from '../../../src/sim/world/nav';
import { hit, openPlaces, shot, stage } from './traceStage';

const TIERS = Object.keys(TRACE_BUDGET) as TierName[];

describe('what an event leaves', () => {
  test('no two weapons leave the same traces', () => {
    const sets = WEAPON_CLASSES.map((w) => Object.values(WEAPON_TRACES[w]).join());
    expect(new Set(sets).size).toBe(WEAPON_CLASSES.length);
  });

  test('an explosion burns the floor, by its size', () => {
    const { fx, sim, draw } = stage();
    const [a, b] = openPlaces(sim, 4) as [{ x: number; z: number }, { x: number; z: number }];
    const at = (p: { x: number; z: number }) => draw().find((d) => Math.hypot(d.x - p.x, d.z - p.z) < 0.01);
    draw([
      { type: 'explosion', ...a, radius: 1 },
      { type: 'explosion', ...b, radius: 2 },
    ]);
    expect(fx.traces.kinds()).toEqual(['burn', 'burn']);
    expect(at(b)?.sx).toBeGreaterThan((at(a)?.sx ?? 0) * 1.3);
  });
});

describe('the limit', () => {
  test.each(TIERS)('%s: ten thousand shots and hits stay within the budget of the tier', (tier) => {
    const { fx, sim, draw } = stage(tier);
    const places = openPlaces(sim);
    expect(places.length).toBeGreaterThan(150);
    for (let i = 0; i < 100; i++) {
      const events = Array.from({ length: 50 }, (_, k) => {
        const p = places[(i * 50 + k) % places.length] as { x: number; z: number };
        return [shot(k % 2 ? 'rifle' : 'shotgun', p.x, p.z), hit(p.x, p.z)];
      }).flat();
      draw(events);
      expect(fx.traces.count).toBeLessThanOrEqual(TRACE_BUDGET[tier]);
    }
    expect(fx.traces.count).toBe(TRACE_BUDGET[tier]);
    expect(fx.decalsAlpha.count).toBeLessThanOrEqual(fx.decalsAlpha.capacity);
  });

  test('a lower tier shows fewer, the lowest none', () => {
    expect(TRACE_BUDGET.minimal).toBe(0);
    const amounts = (['minimal', 'low', 'mid', 'high', 'ultra'] as const).map((t) => TRACE_BUDGET[t]);
    expect(amounts).toEqual([...amounts].sort((a, b) => a - b));
  });

  test('hits on one place gather in one mark', () => {
    const { fx, sim, draw } = stage();
    const [p] = openPlaces(sim) as [{ x: number; z: number }];
    draw([shot('shotgun', p.x, p.z)]);
    for (let i = 0; i < 40; i++) draw([hit(p.x, p.z)]);
    expect(fx.traces.kinds().filter((k) => k === 'pits').length).toBeLessThanOrEqual(3);
  });

  test('the oldest fade before they make room', () => {
    const { sim, draw } = stage('low');
    const places = openPlaces(sim);
    for (const p of places.slice(0, TRACE_BUDGET.low)) draw([{ type: 'explosion', ...p, radius: 1 }]);
    const first = places[0] as { x: number; z: number };
    const mark = draw().find((d) => Math.hypot(d.x - first.x, d.z - first.z) < 0.01);
    expect(mark?.alpha).toBeGreaterThan(0);
    expect(mark?.alpha).toBeLessThan(TRACE_LOOKS.burn.alpha * 0.4);
  });

  test('another level starts clean', () => {
    const { fx, sim, draw } = stage();
    const p = openPlaces(sim)[0] as { x: number; z: number };
    draw([{ type: 'explosion', ...p, radius: 1 }]);
    expect(fx.traces.count).toBe(1);
    draw([{ type: 'level', scene: 'tenement', depth: 2 }]);
    expect(fx.traces.count).toBe(0);
  });
});

describe('what must stay clear', () => {
  const warning = (x: number, z: number, entity = 5): SimEvent => ({
    type: 'telegraph',
    entity,
    kind: 'standin',
    x,
    z,
    angle: 0,
    arc: Math.PI * 2,
    range: 2,
    steps: 60,
  });

  test('a trace under an attack warning goes away and comes back after it', () => {
    const { sim, draw } = stage();
    const p = openPlaces(sim)[0] as { x: number; z: number };
    const alpha = () => draw().find((d) => !d.stripes && Math.hypot(d.x - p.x, d.z - p.z) < 0.01)?.alpha ?? 0;
    draw([{ type: 'explosion', ...p, radius: 1 }]);
    const bare = alpha();
    expect(bare).toBeGreaterThan(0.3);
    draw([warning(p.x + 0.5, p.z)]);
    for (let i = 0; i < 12; i++) draw();
    expect(alpha()).toBe(0);
    for (let i = 0; i < 90; i++) draw();
    expect(alpha()).toBeCloseTo(bare);
  });

  test('warnings come first and keep every place', () => {
    const { fx, sim, draw } = stage('ultra');
    const places = openPlaces(sim);
    for (const p of places) draw([{ type: 'explosion', ...p, radius: 1 }]);
    draw(Array.from({ length: 64 }, (_, i) => warning(i * 0.1, 0, i)));
    expect(fx.decalsAlpha.attackCount).toBe(64);
    expect(fx.decalsAlpha.attackEnd).toBe(64);
  });

  test('nothing glows, moves or fades on its own', () => {
    const { sim, draw } = stage();
    const [p, q] = openPlaces(sim, 4).filter(({ x, z }) =>
      [-1, 0, 1].every((dx) => [-1, 0, 1].every((dz) => walkable(sim.nav, x + dx, z + dz))),
    ) as [{ x: number; z: number }, { x: number; z: number }];
    draw([shot('rifle', p.x, p.z), hit(p.x, p.z), { type: 'explosion', ...q, radius: 1 }]);
    const marks = () => structuredClone(draw().map(({ color, ...d }) => ({ ...d, hex: color.getHex() })));
    const early = marks();
    expect(early.length).toBeGreaterThanOrEqual(3);
    for (const d of early) expect(d).toMatchObject({ gain: 1, flash: 0, stripes: 0 });
    for (let i = 0; i < 300; i++) draw();
    expect(marks()).toEqual(early);
  });

  test.each(TILESET_IDS)('%s: every colour is dull and darker than a drop', (id) => {
    const hsl = { h: 0, s: 0, l: 0 };
    for (const [part, color] of Object.entries(tracePaint(id))) {
      color.getHSL(hsl, THREE.SRGBColorSpace);
      expect(hsl.s, part).toBeLessThanOrEqual(0.3);
      expect(hsl.l, part).toBeLessThanOrEqual(0.6);
    }
  });

  test('nothing lies in a wall or off the floor', () => {
    const { sim, draw } = stage('ultra');
    const edge = Array.from({ length: sim.nav.walk.length }, (_, i) => i)
      .map((i) => ({ x: (i % sim.nav.w) + 0.3, z: Math.floor(i / sim.nav.w) * 0.87 }))
      .filter((p) => walkable(sim.nav, p.x, p.z) && !walkable(sim.nav, p.x + 1, p.z));
    expect(edge.length).toBeGreaterThan(40);
    for (const p of edge)
      for (const d of draw([
        shot('shotgun', p.x, p.z),
        hit(p.x, p.z),
        { type: 'explosion', ...p, radius: 1.5 },
      ])) {
        const reach = Math.min(d.sx, d.sz) * 0.7;
        for (const [dx, dz] of [
          [0, 0],
          [reach, 0],
          [-reach, 0],
          [0, reach],
          [0, -reach],
        ] as const)
          expect(walkable(sim.nav, d.x + dx, d.z + dz)).toBe(true);
      }
  });
});
