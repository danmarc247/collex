import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { breakupReviews } from '../../../../src/game/contracts/reviewsBreakup';
import { prepareReview } from '../../../../src/game/game/reviewStart';
import { showBreakup } from '../../../../src/game/view/fx/breakupCues';
import { ZONE_PALETTES } from '../../../../src/game/view/level/harmony/zonePalettes';
import { lampLevel } from '../../../../src/game/view/level/props/breakup/after';
import { Blows } from '../../../../src/game/view/level/props/breakup/blow';
import type { BreakupLink } from '../../../../src/game/view/level/props/breakup/cues';
import { createFurniture, type Furniture } from '../../../../src/game/view/level/props/furniture';
import type { AirSound } from '../../../../src/game/view/level/weather/airSound';
import type { FrameInfo, ViewContext } from '../../../../src/game/view/types';
import { createSim } from '../../../../src/sim/create';
import type { Level, PropKind } from '../../../../src/sim/level';
import { step } from '../../../../src/sim/step';
import { noActions } from '../../../../src/sim/world/actions';
import type { SimEvent } from '../../../../src/sim/world/events';
import { Position } from '../../../../src/sim/world/traits';
import { BREAKABLE } from '../../fixtures/breakupPieces';

const review = breakupReviews[0];
const hall = () => {
  const sim = createSim({ seed: review.seed, scene: review.scene });
  prepareReview(sim, review);
  return sim;
};
let made: Furniture[] = [];
afterEach(() => {
  for (const f of made) f.dispose();
  made = [];
});

function stage(level: Level, reducedMotion = false) {
  const furniture = createFurniture(
    level,
    new THREE.MeshStandardNodeMaterial(),
    [],
    false,
    ZONE_PALETTES.corroded_noir,
  );
  made.push(furniture);
  const sounds: AirSound[] = [];
  const ctx = { reducedMotion, airSounds: sounds } as unknown as ViewContext;
  let time = 0;
  const cues: BreakupLink['cues'][number][] = [];
  const show = (events: readonly SimEvent[] = []) => {
    time += 1 / 60;
    furniture.fly(events, { time, focus: level.start } as FrameInfo, ctx);
    cues.push(...(ctx.breakup?.cues ?? []));
    return time;
  };
  return {
    ctx,
    sounds,
    cues,
    show,
    mesh: furniture.pieces as THREE.Mesh,
  };
}
const breakOf = (level: Level, kind: PropKind): SimEvent => {
  const i = level.props.findIndex((p) => p.kind === kind);
  const { x, z } = level.props[i] as Level['props'][number];
  return { type: 'propBreak', kind: `${kind}#${i}`, x, z };
};
/** Triangles that have a size. */
const visible = ({ geometry }: THREE.Mesh): number => {
  const at = geometry.getAttribute('position').array;
  let n = 0;
  for (let i = 0; i < geometry.drawRange.count * 3; i += 9)
    if (at[i] !== at[i + 3] || at[i + 1] !== at[i + 4]) n++;
  return n;
};

test('the review shows every kind that can break, without enemies', () => {
  expect(new Set(hall().level.props.map((p) => p.kind))).toEqual(new Set(BREAKABLE));
});

/** The number of an entity carries that of its world in the upper bits. */
const plain = (what: unknown): string =>
  JSON.stringify(what, (_, v) => (typeof v === 'number' && v >= 2 ** 28 ? v % 2 ** 28 : v));

// Scenario: Same game
test('the simulation is the same with and without pieces', () => {
  const run = (watched: boolean) => {
    const sim = hall();
    const view = watched ? stage(sim.level) : null;
    let broken = 0;
    const told: string[] = [];
    for (let i = 0; i < 300; i++) {
      const [x, z] = [Math.sin(i / 40), -Math.cos(i / 40)];
      step(sim, { ...noActions(), moveX: x, moveZ: z, aimX: 0, aimZ: -1, attack: i % 30 < 4 } as ReturnType<
        typeof noActions
      >);
      broken += sim.events.filter((e) => e.type === 'propBreak').length;
      told.push(plain(sim.events));
      view?.show(sim.events);
    }
    const places = [...sim.world.query(Position)].map((e) => [Number(e), e.get(Position)]);
    return { state: plain({ told, places, level: sim.level }), broken };
  };
  const [alone, watched] = [run(false), run(true)];
  expect(alone.broken).toBeGreaterThan(0);
  expect(watched).toEqual(alone);
});

// Scenario: Landing
test('sheet, block and glass are heard, never more than three in a tenth of a second', () => {
  const { level } = hall();
  const { ctx, sounds, cues, show } = stage(level);
  const starts: number[] = [];
  let heard = 0;
  const all = level.props.map(
    (p, i): SimEvent => ({ type: 'propBreak', kind: `${p.kind}#${i}`, x: p.x, z: p.z }),
  );
  for (let i = 0; i < 240; i++) {
    const now = show(
      i === 0
        ? [breakOf(level, 'locker'), breakOf(level, 'terminal'), breakOf(level, 'floodlight_stand')]
        : i === 120
          ? all
          : [],
    );
    for (; heard < sounds.length; heard++) starts.push(now);
  }
  for (const t of starts) expect(starts.filter((s) => s >= t && s < t + 0.099).length).toBeLessThanOrEqual(3);
  const names = new Set(sounds.map((s) => s.name));
  expect(names).toContain('land_sheet');
  expect([...names].some((n) => n === 'land_block' || n === 'land_heavy')).toBe(true);
  expect(names).toContain('land_glass');
  expect(ctx.breakup).toBeDefined();
  // Heavy pieces leave marks and dust.
  const burst = vi.fn();
  const add = vi.fn();
  const fx = {
    particles: { burst },
    traces: { scuffs: { add } },
    rng: {},
    decalsAlpha: {},
  } as unknown as Parameters<typeof showBreakup>[0];
  showBreakup(fx, { cues }, 1);
  expect(add).toHaveBeenCalled();
  expect(burst.mock.calls.some(([name]) => name === 'landDust')).toBe(true);
});

// Scenario: What the object was
describe('what the object was', () => {
  const told = (kind: PropKind, calm = false) => {
    const { level } = hall();
    const { cues, show } = stage(level, calm);
    show([breakOf(level, kind)]);
    for (let i = 0; i < 120; i++) show();
    return cues;
  };
  test('a terminal sparks, a lamp goes out, a pressure vessel lets off steam', () => {
    expect(told('terminal').filter((c) => c.type === 'spark').length).toBeGreaterThan(2);
    expect(told('barrel_red').filter((c) => c.type === 'steam').length).toBeGreaterThan(8);
    const lamp = told('floodlight_stand').flatMap((c) => (c.type === 'lamp' ? [c.level] : []));
    expect(lamp[0]).toBeGreaterThan(0.9);
    expect(lamp.at(-1)).toBeLessThan(0.05);
    expect(told('crate').filter((c) => c.type !== 'land')).toEqual([]);
  });
  test('the lamp drops out less than four times a second, and never in calm settings', () => {
    const levels = (calm: boolean) => Array.from({ length: 60 }, (_, i) => lampLevel(i / 60, calm));
    const rises = (l: number[]) => l.filter((v, i) => i > 0 && v > (l[i - 1] as number) + 0.01).length;
    expect(rises(levels(false))).toBeLessThanOrEqual(3);
    expect(rises(levels(false))).toBeGreaterThan(0);
    expect(rises(levels(true))).toBe(0);
  });
});

// Scenario: Warning on a littered floor
test('large pieces under an attack warning dissolve, others stay', () => {
  const { level } = hall();
  const { ctx, show, mesh } = stage(level);
  show([breakOf(level, 'locker')]);
  for (let i = 0; i < 300; i++) show();
  const before = visible(mesh);
  expect(before).toBeGreaterThan(150);
  if (ctx.breakup) ctx.breakup.warned = () => true;
  for (let i = 0; i < 60; i++) show();
  expect(visible(mesh)).toBeLessThan(before);
});

// Scenario: Direction of the blow
describe('what broke it', () => {
  const at = { x: 5, z: 5 };
  const find = (events: SimEvent[], kind = 'crate') => {
    const blows = new Blows();
    blows.note(events, 1);
    return blows.of(events, events.length, kind, at.x, at.z, 1, { x: 5, z: 9 });
  };
  const swing = (weapon: string) =>
    ({
      type: 'swing',
      entity: 1,
      weapon,
      x: 3,
      z: 5,
      angle: Math.PI / 2,
      arc: 2,
      range: 2.5,
    }) as unknown as SimEvent;
  test('is read from the events around the break', () => {
    expect(find([swing('halberd')])).toMatchObject({ kind: 'heavy', dx: 1 });
    expect(find([swing('baton')]).kind).toBe('light');
    expect(
      find([{ type: 'shot', entity: 1, weapon: 'rifle', x: 5, z: 0, angle: 0 } as unknown as SimEvent]),
    ).toMatchObject({ kind: 'shot', dz: 1 });
    expect(find([{ type: 'dodge', x: 5, z: 6, angle: Math.PI } as unknown as SimEvent]).kind).toBe('dash');
    expect(
      find([swing('baton'), { type: 'explosion', x: 5, z: 7, radius: 3 } as unknown as SimEvent]),
    ).toMatchObject({ kind: 'blast', dz: -1 });
    expect(find([swing('halberd')], 'barrel_red').kind).toBe('burst');
    expect(find([])).toMatchObject({ kind: 'light', dz: -1 });
  });
});

// Scenario: Pieces of the object itself
test('what is drawn lies where the pieces lie, darker than the object, and leaves with them', () => {
  const { level } = hall();
  const { show, mesh } = stage(level);
  const crate = breakOf(level, 'crate') as Extract<SimEvent, { type: 'propBreak' }>;
  show([crate]);
  const colour = mesh.geometry.getAttribute('color').array as Float32Array;
  const sum = () => colour.reduce((n, v) => n + v, 0);
  const fresh = sum();
  for (let i = 0; i < 420; i++) show();
  const at = mesh.geometry.getAttribute('position').array;
  for (let i = 0; i < mesh.geometry.drawRange.count * 3; i += 3) {
    // Empty triangles lie in the corner of the level.
    if (at[i] === 0 && at[i + 2] === 0) continue;
    expect(at[i + 1]).toBeGreaterThan(-0.003);
    expect(Math.hypot((at[i] as number) - crate.x, (at[i + 2] as number) - crate.z)).toBeLessThan(6);
  }
  expect(sum()).toBeLessThan(fresh * 0.62);
});

// Scenario: Ready before the first break
test('only blocks that changed are sent, and nothing while all pieces lie still', () => {
  const { level } = hall();
  const { show, mesh } = stage(level);
  const at = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
  expect(at.usage).toBe(THREE.StaticDrawUsage);
  show([breakOf(level, 'crate')]);
  const sent = at.updateRanges.reduce((n, r) => n + r.count, 0);
  expect(sent).toBeGreaterThan(0);
  expect(sent).toBeLessThan(at.array.length / 10);
  for (let i = 0; i < 400; i++) show();
  const { version } = at;
  show();
  expect(at.version).toBe(version);
});
