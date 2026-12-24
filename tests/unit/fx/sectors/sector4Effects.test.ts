/** Every Sector IV state that slows, drains, hurts or protects is drawn while it lasts, and only then. */
import type { Entity } from 'koota';
import { afterEach, describe, expect, test } from 'vitest';
import { DECAL } from '../../../../src/game/view/fx/decals';
import { HIT_LIMITS } from '../../../../src/sim/systems/hitLimits';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  forceSector4Affix,
  readSector4Behaviours,
  type Sector4Zone,
} from '../../../../src/sim/systems/sector4Behaviours';
import { Body, Health, Position, PrevPosition } from '../../../../src/sim/world/traits';
import { covers, type DrawnFrame, drawer, foe, lateArena, type Mark, playerPos, run } from './arena';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});

function scene(zone: Sector4Zone = 'white_void'): { sim: SimInternal; view: DrawnFrame } {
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
const zoneOf = (sim: SimInternal) => must(readSector4Behaviours(sim));
const stateOf = (sim: SimInternal, e: Entity) => must(zoneOf(sim).enemies.get(e));
/** Edge lines without a tinted interior. */
const rims = (marks: Mark[], radius: number) =>
  marks.filter((m) => m.shape === DECAL.ring && Math.abs(m.sx * 0.88 - radius) < 0.01);
const circles = (marks: Mark[], radius: number) =>
  marks.filter((m) => m.shape === DECAL.disk && Math.abs(m.sx - radius) < 0.01);
/** Keeps an enemy at its distance. */
function pin(sim: SimInternal, e: Entity, dist: number): void {
  const p = playerPos(sim);
  e.set(Position, { x: p.x + dist, z: p.z });
  e.set(PrevPosition, { x: p.x + dist, z: p.z });
}

describe('Cryo-Lock Warden', () => {
  test('its freezing pulse shows the exact circle for the whole warning, around the warden', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'enforcer', 4);
    let warned = 0;
    let last = 0;
    for (let i = 0; i < 260; i++) {
      run(sim, 1);
      const st = stateOf(sim, e);
      const c = circles(view.draw(sim), 5.5);
      expect(c).toHaveLength(st.pulseIn > 0 ? 1 : 0);
      if (st.pulseIn > 0) {
        warned++;
        const at = must(e.get(Position));
        expect(must(c[0]).x).toBeCloseTo(at.x, 4);
        expect(must(c[0]).fill).toBeGreaterThan(warned === 1 ? 0 : last);
        last = must(c[0]).fill;
      } else if (warned > 0) break;
    }
    expect(warned).toBeGreaterThanOrEqual(44);
  });
  test('the front shield is there until it breaks', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'enforcer', 8);
    run(sim, 1);
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('front')).toBe(1);
    stateOf(sim, e).shield = 0;
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('front')).toBe(0);
  });
});

describe('Monochrome Auditor and Silencing elites', () => {
  test('a chain runs from the player to whoever drains energy, only while it drains', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'heretic', 5);
    pin(sim, e, 5);
    run(sim, 1);
    expect(zoneOf(sim).draining).toBe(true);
    const marks = view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('chevron')).toBeGreaterThan(2);
    expect(rims(marks, 6)).toHaveLength(1);
    pin(sim, e, 14);
    run(sim, 1);
    expect(zoneOf(sim).draining).toBe(false);
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('chevron')).toBe(0);
  });

  test('its barrier shows a plate quarter per quarter of strength', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'heretic', 9);
    run(sim, 1);
    const st = stateOf(sim, e);
    for (const [share, quarters] of [
      [1, 4],
      [0.5, 2],
      [0.1, 1],
      [0, 0],
    ] as const) {
      st.shield = st.shieldMax * share;
      view.draw(sim);
      expect(view.fx.sector4.hardware.countOf('plate')).toBe(quarters);
    }
  });
});

describe('The player', () => {
  test('ice grows with the chill and closes around a frozen player', () => {
    const { sim, view } = scene();
    run(sim, 1);
    const s = zoneOf(sim);
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('ice')).toBe(0);
    s.chill = 50;
    view.draw(sim);
    const half = view.fx.sector4.hardware.countOf('ice');
    expect(half).toBeGreaterThan(0);
    s.chill = 0;
    s.frozenSteps = 40;
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('ice')).toBeGreaterThan(half);
  });

  test('the weak spot after an ambush is marked', () => {
    const { sim, view } = scene();
    run(sim, 1);
    zoneOf(sim).vulnerabilitySteps = 100;
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf('chevron')).toBe(3);
  });
});

describe('Bosses', () => {
  test('immunity, then waves of floor charges: each circle is shown for its whole fuse', () => {
    const { sim, view } = scene();
    const boss = foe(sim, 'understudy', 9);
    run(sim, 1);
    const max = must(boss.get(Health)).max;
    boss.set(Health, { hp: max * 0.6, max });
    let immune = 0;
    let charges = 0;
    for (let i = 0; i < 420; i++) {
      run(sim, 1);
      const st = stateOf(sim, boss);
      const marks = view.draw(sim);
      expect(view.fx.sector4.energy.countOf('shell')).toBe(st.immuneSteps > 0 ? 1 : 0);
      if (st.immuneSteps > 0) immune++;
      expect(circles(marks, 2.2)).toHaveLength(zoneOf(sim).hazards.length);
      expect(view.fx.sector4.hardware.countOf('hatch')).toBe(zoneOf(sim).hazards.length);
      for (const h of zoneOf(sim).hazards) expect(marks.some((m) => covers(m, h.x, h.z))).toBe(true);
      charges = Math.max(charges, zoneOf(sim).hazards.length);
    }
    expect(immune).toBeGreaterThan(30);
    expect(charges).toBeGreaterThanOrEqual(5);
  });

  test.each(['white_void', 'schematic_vellum', 'frost_monolith'] as const)(
    '%s: whatever the four turning beams will touch lies inside the marked floor',
    (zone) => {
      const { sim, view } = scene(zone);
      const boss = foe(sim, 'understudy', 8);
      run(sim, 1);
      const h = must(boss.get(Health));
      let warning: Mark[] = [];
      let fired = 0;
      let warned = 0;
      for (let i = 0; i < 900 && !(fired > 0 && !stateOf(sim, boss).sweep); i++) {
        boss.set(Health, { hp: h.max * 0.9, max: h.max });
        run(sim, 1);
        const sweep = stateOf(sim, boss).sweep;
        const marks = view.draw(sim);
        if (sweep?.stage === 'telegraph') {
          warned++;
          warning = marks.filter((m) => m.shape === DECAL.line || m.shape === DECAL.sector);
          expect(warning.filter((m) => m.shape === DECAL.line)).toHaveLength(4);
        }
        if (sweep?.stage === 'firing') {
          fired++;
          expect(view.fx.sector4.energy.countOf('beam')).toBe(4);
          for (const b of sweep.beams)
            for (const t of [0.1, 0.5, 0.95]) {
              const x = b.startX + (b.endX - b.startX) * t;
              const z = b.startY + (b.endY - b.startY) * t;
              expect(warning.some((m) => inside(m, x, z))).toBe(true);
            }
        } else expect(view.fx.sector4.energy.countOf('beam')).toBe(0);
      }
      expect(warned).toBeGreaterThanOrEqual(89);
      expect(fired).toBeGreaterThan(20);
    },
  );

  function inside(m: Mark, x: number, z: number): boolean {
    if (m.shape !== DECAL.sector) return covers(m, x, z);
    const a = Math.atan2(x - m.x, z - m.z) - m.angle;
    const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    return Math.hypot(x - m.x, z - m.z) <= m.sx && off <= m.arc / 2 + 1e-3;
  }
});

describe('Elite affixes', () => {
  test.each([
    ['refracted', 'mirror', 1],
    ['volatile', 'canister', 2],
    ['reinforced', 'slab', 2],
    ['silencing', 'dish', 1],
    ['overexposed', 'shard', 1],
    ['bleached_stasis', 'shard', 3],
  ] as const)('%s shows its own device', (affix, part, n) => {
    const { sim, view } = scene();
    const e = foe(sim, 'standin', 9, true);
    run(sim, 1);
    forceSector4Affix(sim, e, affix);
    view.draw(sim);
    expect(view.fx.sector4.hardware.countOf(part)).toBeGreaterThanOrEqual(n);
  });

  test('a Volatile elite leaves a circle that fills until it goes off', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'standin', 8, true);
    run(sim, 1);
    forceSector4Affix(sim, e, 'volatile');
    e.destroy();
    run(sim, 1);
    let steps = 0;
    while (zoneOf(sim).blasts.length > 0) {
      expect(circles(view.draw(sim), 5)).toHaveLength(1);
      steps++;
      run(sim, 1);
    }
    expect(steps).toBeGreaterThanOrEqual(44);
    expect(view.draw(sim)).toHaveLength(0);
  });

  test('Bleached Stasis: shell during its immune steps only', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'standin', 9, true);
    run(sim, 1);
    forceSector4Affix(sim, e, 'bleached_stasis');
    let shells = 0;
    for (let i = 0; i < 210; i++) {
      run(sim, 1);
      view.draw(sim);
      shells += view.fx.sector4.energy.countOf('shell');
    }
    expect(shells).toBe(45);
  });
});

test('three muzzles light up before a drafting drone fires its volley', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'drone', 8);
  let seen = 0;
  for (let i = 0; i < 300; i++) {
    run(sim, 1);
    view.draw(sim);
    if (sim.events.some((ev) => ev.type === 'enemy_ability' && ev.action === 'suppression_volley')) break;
    if (view.fx.sector4.hardware.countOf('shard') === 3) seen++;
  }
  expect(seen).toBeGreaterThanOrEqual(HIT_LIMITS.lightWarnSteps - 1);
  expect(e.get(Body)).toBeTruthy();
});

test('the cone of a volley lies where the bolts will fly, from the first step to the last', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'drone', 9, true);
  let warning: { angle: number; arc: number; range: number; steps: number } | undefined;
  let frames = 0;
  let last = -1;
  for (let i = 0; i < 400; i++) {
    run(sim, 1);
    const cones = view.draw(sim).filter((m) => m.shape === DECAL.sector && m.striped);
    if (warning && sim.events.some((ev) => ev.type === 'enemy_ability')) {
      expect(cones).toHaveLength(0);
      break;
    }
    for (const ev of sim.events)
      if (ev.type === 'telegraph' && ev.archetype === 'drafting_drone') warning ??= ev;
    if (!warning) continue;
    frames++;
    expect(cones).toHaveLength(1);
    const c = must(cones[0]);
    expect(Math.cos(c.angle - warning.angle)).toBeCloseTo(1, 5);
    expect(c.arc).toBeCloseTo(warning.arc, 5);
    const volley = must(stateOf(sim, e).volley);
    for (const bolt of volley.bolts) {
      expect((bolt.speed * bolt.remainingSteps) / 60 + bolt.radius).toBeLessThanOrEqual(warning.range);
      const yaw = Math.PI / 2 - bolt.angleRad;
      expect(Math.acos(Math.cos(c.angle - yaw))).toBeLessThanOrEqual(c.arc / 2);
    }
    expect(c.arc).toBeCloseTo(Math.PI / 5, 5); // Three 12 degree lanes, including across the angle wrap.
    expect(Math.sin(c.angle)).toBeLessThan(-0.95);
    expect(c.sx).toBeCloseTo(warning.range, 5);
    expect(c.fill).toBeGreaterThan(last);
    last = c.fill;
  }
  expect(frames).toBe(must(warning).steps);
  expect(last).toBeGreaterThan(0.9);
});

describe('Attack markers', () => {
  test('are dark on the white floors of this Sector and bright everywhere else', () => {
    const { sim, view } = scene();
    run(sim, 1);
    view.draw(sim);
    expect(view.decals.lightFloor.value).toBe(1);
    const dark = lateArena('glitch_scar');
    cleanup.push(() => dark.world.destroy());
    run(dark, 1);
    view.draw(dark);
    expect(view.decals.lightFloor.value).toBe(0);
  });
});
