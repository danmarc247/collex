/** Every Sector V state that binds, slows, hurts or protects is drawn while it lasts, and only then. */
import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { DECAL } from '../../../../src/game/view/fx/decals';
import { BARRAGE_WARN_STEPS } from '../../../../src/sim/systems/arbiterBarrage';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  forceSector5Affix,
  readSector5Behaviours,
  SECTOR5_BEHAVIOUR,
  type Sector5Zone,
} from '../../../../src/sim/systems/sector5Behaviours';
import { Position, Projectile, Velocity } from '../../../../src/sim/world/traits';
import { covers, type DrawnFrame, drawer, foe, lateArena, type Mark, playerPos, run } from './arena';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});

function scene(zone: Sector5Zone = 'splintered_web'): { sim: SimInternal; view: DrawnFrame } {
  const sim = lateArena(zone);
  const view = drawer();
  cleanup.push(
    () => sim.world.destroy(),
    () => view.dispose(),
  );
  return { sim, view };
}
const must = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('missing');
  return v;
};
const zoneOf = (sim: SimInternal) => must(readSector5Behaviours(sim));
const stateOf = (sim: SimInternal, e: Entity) => must(zoneOf(sim).enemies.get(e));
const of = (marks: Mark[], shape: number) => marks.filter((m) => m.shape === shape);

test('Synaptic Weaver: the lane shows where the tether will hit, then the tether itself for a moment', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'drone', 7);
  let warned = 0;
  let shown = 0;
  let last: Mark | undefined;
  for (let i = 0; i < 200; i++) {
    run(sim, 1);
    const st = stateOf(sim, e);
    const lanes = of(view.draw(sim), DECAL.line);
    expect(lanes).toHaveLength(st.tether ? 1 : 0);
    if (st.tether) {
      warned++;
      last = must(lanes[0]);
      expect(last.sx).toBeCloseTo(SECTOR5_BEHAVIOUR.tetherHalfWidth);
      expect(covers(last, st.tether.x, st.tether.z)).toBe(true);
      expect(view.fx.sector5.energy.countOf('beam')).toBe(0);
    } else if (warned > 0) {
      shown += view.fx.sector5.energy.countOf('beam');
      if (view.fx.sector5.energy.countOf('beam') === 0) break;
    }
  }
  expect(warned).toBeGreaterThanOrEqual(31);
  expect(shown).toBeGreaterThan(4);
});

test('a tether that is broken off leaves no beam', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'drone', 7);
  while (!stateOf0(sim, e)?.tether) run(sim, 1);
  view.draw(sim);
  run(sim, 5);
  view.draw(sim);
  stateOf(sim, e).tether = null;
  view.draw(sim);
  expect(view.fx.sector5.energy.countOf('beam')).toBe(0);
});
const stateOf0 = (sim: SimInternal, e: Entity) => readSector5Behaviours(sim)?.enemies.get(e);

test('Void Fracture Hound: the landing circle for the whole warning, then the slow field', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'runner', 5);
  let warned = 0;
  for (let i = 0; i < 240 && zoneOf0(sim) === 0; i++) {
    run(sim, 1);
    const st = stateOf(sim, e);
    const c = of(view.draw(sim), DECAL.disk);
    expect(c).toHaveLength(st.pounce ? 1 : 0);
    if (st.pounce) {
      warned++;
      expect(must(c[0]).sx).toBeCloseTo(SECTOR5_BEHAVIOUR.pounceRadius);
      expect(must(c[0]).x).toBeCloseTo(st.pounce.x, 4);
    }
  }
  expect(warned).toBeGreaterThanOrEqual(25);
  const field = must(zoneOf(sim).fields[0]);
  const ring = of(view.draw(sim), DECAL.ring);
  expect(ring.some((m) => Math.abs(m.sx * 0.88 - field.radiusMeters) < 0.01)).toBe(true);
  expect(view.fx.sector5.hardware.countOf('anchor')).toBe(1);
  e.destroy();
  zoneOf(sim).fields = [];
  view.draw(sim);
  expect(view.fx.sector5.hardware.countOf('anchor')).toBe(0);
});
const zoneOf0 = (sim: SimInternal) => readSector5Behaviours(sim)?.fields.length ?? 0;

describe('Astrolabe Arbiter', () => {
  test('the original eight lanes still cover the bolt endpoints after the player sidesteps', () => {
    const { sim, view } = scene('astrolabe_abyss');
    const e = foe(sim, 'heretic', 5);
    run(sim, 1);
    const st = stateOf(sim, e);
    st.shield = 0;
    st.barrageArmed = false;
    st.barrageAsked = true;
    for (let i = 0; i < 120 && !st.barrageIn; i++) run(sim, 1);
    expect(st.barrageIn).toBeGreaterThanOrEqual(BARRAGE_WARN_STEPS);
    const first = of(view.draw(sim), DECAL.line);
    expect(first).toHaveLength(8);
    const pos = playerPos(sim);
    expect(covers(must(first[0]), pos.x, pos.z)).toBe(true);
    sim.player?.set(Position, { x: pos.x, z: pos.z + 1.6 });
    run(sim, st.barrageIn - 1);
    const last = of(view.draw(sim), DECAL.line);
    expect(last.map((m) => [m.x, m.z, m.angle, m.sz])).toEqual(first.map((m) => [m.x, m.z, m.angle, m.sz]));
    run(sim, 1);
    const bolts = [...sim.world.query(Projectile, Velocity)].filter((b) => b.get(Projectile)?.kind === 'zap');
    expect(bolts).toHaveLength(8);
    const lanes = new Set<number>();
    for (const bolt of bolts) {
      const { sx, sz, total } = must(sim.projExtra.get(bolt));
      const { x, z } = must(bolt.get(Velocity));
      const index = first.findIndex((m) => covers(m, sx + (x * total) / 60, sz + (z * total) / 60));
      expect(index).toBeGreaterThanOrEqual(0);
      expect(must(first[index]).sx).toBeCloseTo(must(bolt.get(Projectile)).radius);
      lanes.add(index);
    }
    expect(lanes.size).toBe(8);
  });

  test('a broken shield is followed by eight marked lanes, and every bolt flies along one', () => {
    const { sim, view } = scene('astrolabe_abyss');
    const e = foe(sim, 'heretic', 5);
    run(sim, 1);
    const st = stateOf(sim, e);
    view.draw(sim);
    expect(view.fx.sector5.hardware.countOf('plate')).toBe(4);
    st.shield = 0;
    st.barrageArmed = false;
    st.barrageAsked = true;
    for (let i = 0; i < 120 && !st.barrageIn; i++) run(sim, 1);
    const at = must(st.barrageAim);
    let lanes: Mark[] = [];
    let warned = 0;
    for (let i = 0; i < 40 && st.barrageIn > 0; i++) {
      lanes = of(view.draw(sim), DECAL.line);
      expect(lanes).toHaveLength(8);
      expect(view.fx.sector5.hardware.countOf('plate')).toBe(0);
      warned++;
      run(sim, 1);
    }
    expect(warned).toBe(st.barrageWarnSteps);
    expect(warned).toBeGreaterThanOrEqual(BARRAGE_WARN_STEPS);
    const bolts = [...sim.world.query(Projectile, Position)].map((p) => must(p.get(Position)));
    expect(bolts.length).toBeGreaterThanOrEqual(8);
    for (const b of bolts) {
      const a = Math.atan2(b.x - at.x, b.z - at.z);
      const off = lanes.map((l) => Math.abs(Math.atan2(Math.sin(l.angle - a), Math.cos(l.angle - a))));
      expect(Math.min(...off)).toBeLessThan(0.12);
    }
    expect(of(view.draw(sim), DECAL.line)).toHaveLength(0);
  });
});

test('the player carries one shard per anomaly stack', () => {
  const { sim, view } = scene();
  run(sim, 1);
  for (const n of [0, 2, 5]) {
    zoneOf(sim).anomalyStacks = n;
    zoneOf(sim).anomalyFade = 200;
    view.draw(sim);
    expect(view.fx.sector5.hardware.countOf('shard')).toBe(n);
  }
});

describe('Elite affixes', () => {
  test.each([
    ['paradox_tethered', 'coil', 1],
    ['astrolabe_bastion', 'plate', 4],
    ['temporal_fracture', 'anchor', 1],
    ['synaptic_overload', 'canister', 2],
    ['void_echo', 'shard', 2],
    ['collapse_catalyst', 'canister', 2],
  ] as const)('%s shows %s', (affix, part, n) => {
    const { sim, view } = scene();
    const e = foe(sim, 'standin', 9, true);
    run(sim, 1);
    forceSector5Affix(sim, e, affix);
    view.draw(sim);
    expect(view.fx.sector5.hardware.countOf(part)).toBe(n);
  });

  test('a Collapse Catalyst leaves a circle that fills until it goes off', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'standin', 8, true);
    run(sim, 1);
    forceSector5Affix(sim, e, 'collapse_catalyst');
    e.destroy();
    run(sim, 1);
    let steps = 0;
    while (zoneOf(sim).blasts.length > 0) {
      const c = of(view.draw(sim), DECAL.disk);
      expect(c).toHaveLength(1);
      expect(must(c[0]).sx).toBe(5.5);
      steps++;
      run(sim, 1);
    }
    expect(steps).toBeGreaterThanOrEqual(44);
    expect(view.draw(sim)).toHaveLength(0);
  });
});

test('nothing of Sector V is drawn elsewhere', () => {
  const { sim, view } = scene();
  foe(sim, 'heretic', 5);
  run(sim, 1);
  view.draw(sim);
  expect(view.fx.sector5.hardware.visible).toBe(true);
  sim.level.tilesetId = 'corroded_noir';
  run(sim, 1);
  view.draw(sim);
  expect(view.fx.sector5.hardware.visible).toBe(false);
  expect(playerPos(sim)).toBeTruthy();
});
