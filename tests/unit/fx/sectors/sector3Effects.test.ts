/** Every Sector III state that blocks, hurts or protects is drawn while it lasts, and only then. */
import * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test } from 'vitest';
import { DECAL } from '../../../../src/game/view/fx/decals';
import { columnRise } from '../../../../src/game/view/fx/sectors/sector3';
import { hexToWorld } from '../../../../src/sim/core';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import { forceSector3Affix, readSector3Behaviours } from '../../../../src/sim/systems/sector3Behaviours';
import { Health } from '../../../../src/sim/world/traits';
import { covers, type DrawnFrame, drawer, foe, type GalleryZone, galleryArena, hold, run } from './arena';

const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const f of cleanup.splice(0)) f();
});

function scene(zone?: GalleryZone): { sim: SimInternal; view: DrawnFrame } {
  const sim = galleryArena(zone);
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

function positions(mesh: THREE.InstancedMesh): THREE.Vector3[] {
  const m = new THREE.Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, m);
    return new THREE.Vector3().setFromMatrixPosition(m);
  });
}

describe('Wall of the Monolith Warden', () => {
  test('one column stands on every blocked cell, and all are gone when the way is free', () => {
    const { sim, view } = scene();
    const hw = view.fx.sector3.hardware;
    const e = foe(sim, 'enforcer', 6);
    run(sim, 1);
    view.draw(sim);
    expect(hw.countOf('column')).toBe(0);
    const h = must(e.get(Health));
    e.set(Health, { hp: h.max * 0.4, max: h.max });
    hold(e, -Math.PI / 2);
    run(sim, 1);
    const wall = must(readSector3Behaviours(sim)?.barriers[0]);
    view.draw(sim);
    expect(hw.countOf('column')).toBe(wall.cells.length);
    const drawn = positions(must(hw.batches.find((b) => b.has('column'))).mesh);
    for (const c of wall.cells) {
      const p = hexToWorld(c % sim.nav.w, Math.floor(c / sim.nav.w));
      expect(drawn.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < 0.01)).toBe(true);
    }
    e.destroy();
    for (let i = 0; i < 260; i++) {
      run(sim, 1);
      view.draw(sim);
      expect(hw.countOf('column') > 0).toBe(wall.cells.some((c) => sim.nav.walk[c] === 0));
    }
    expect(hw.countOf('column')).toBe(0);
  });

  test('a column is up after 10 steps, sinks at the end and never vanishes while it blocks', () => {
    expect(columnRise(239)).toBeLessThan(0.2);
    expect(columnRise(230)).toBe(1);
    expect(columnRise(46)).toBe(1);
    expect(columnRise(20)).toBeLessThan(1);
    expect(columnRise(1)).toBeGreaterThan(0.4);
  });
});

describe('Triple beam', () => {
  test('three lanes cover exactly what the beams hit, for the whole warning', () => {
    const { sim, view } = scene('polarized_prism');
    const boss = foe(sim, 'understudy', 9);
    let warned = 0;
    let lanes: ReturnType<typeof view.draw> = [];
    for (let i = 0; i < 400; i++) {
      run(sim, 1);
      const beam = readSector3Behaviours(sim)?.enemies.get(boss)?.beam;
      const marks = view.draw(sim).filter((m) => m.shape === DECAL.line);
      if (beam?.stage === 'telegraph') {
        warned++;
        expect(marks).toHaveLength(3);
        expect(view.fx.sector3.hardware.countOf('emitter')).toBe(3);
        expect(view.fx.sector3.energy.countOf('beam')).toBe(0);
        lanes = marks;
      } else if (beam?.stage === 'firing') {
        expect(view.fx.sector3.energy.countOf('beam')).toBe(3);
        // Seen from above, a beam high over the floor looks as if it ran beside its lane.
        for (const shot of positions(view.fx.sector3.energy.mesh)) {
          expect(shot.y).toBeGreaterThan(0.2);
          expect(shot.y).toBeLessThan(0.5);
        }
        for (const [k, ray] of beam.beams.entries()) {
          const lane = must(lanes[k]);
          expect(lane.sx * 2).toBeCloseTo(ray.widthMeters);
          for (const t of [0.02, 0.5, 0.98]) {
            const x = ray.startX + (ray.endX - ray.startX) * t;
            const z = ray.startY + (ray.endY - ray.startY) * t;
            expect(covers(lane, x, z)).toBe(true);
          }
        }
        break;
      } else {
        expect(marks).toHaveLength(0);
      }
    }
    expect(warned).toBeGreaterThanOrEqual(89);
    run(sim, 60);
    view.draw(sim);
    expect(view.fx.sector3.energy.countOf('beam')).toBe(0);
    expect(view.fx.sector3.hardware.countOf('emitter')).toBe(0);
  });

  test('with reduced flashing the shot stays visible, but its lanes do not flash and the beam is dim', () => {
    const { sim, view } = scene('polarized_prism');
    const boss = foe(sim, 'understudy', 9);
    while (readSector3Behaviours(sim)?.enemies.get(boss)?.beam?.stage !== 'firing') run(sim, 1);
    const alpha = () => view.fx.sector3.energy.mesh.geometry.getAttribute('iColor').getW(0);
    const flashes = () => view.draw(sim).map((m) => m.flash);
    expect(Math.max(...flashes())).toBeGreaterThan(0.2);
    const loud = alpha();
    view.fx.calm = true;
    expect(Math.max(...flashes())).toBe(0);
    expect(view.fx.sector3.energy.countOf('beam')).toBe(3);
    expect(alpha()).toBeLessThan(loud * 0.6);
  });
});

describe('Why a hit does nothing', () => {
  test('a boss wears a closed shell exactly while it is immune', () => {
    const { sim, view } = scene();
    const boss = foe(sim, 'understudy', 8);
    run(sim, 1);
    const max = must(boss.get(Health)).max;
    boss.set(Health, { hp: max * 0.74, max });
    let immune = 0;
    for (let i = 0; i < 160; i++) {
      run(sim, 1);
      const st = must(readSector3Behaviours(sim)?.enemies.get(boss));
      view.draw(sim);
      expect(view.fx.sector3.energy.countOf('shell')).toBe(st.immuneSteps > 0 ? 1 : 0);
      if (st.immuneSteps > 0) immune++;
    }
    expect(immune).toBeGreaterThan(30);
  });

  test('a sentinel carries its mirror, a caster its prism', () => {
    const { sim, view } = scene();
    foe(sim, 'heretic', 5);
    foe(sim, 'drone', 6);
    run(sim, 1);
    view.draw(sim);
    expect(view.fx.sector3.hardware.countOf('mirror')).toBe(1);
    expect(view.fx.sector3.hardware.countOf('prism')).toBe(1);
  });

  test('Prism-Shielded: shell in 45 of 210 steps, three shards at all times', () => {
    const { sim, view } = scene();
    const e = foe(sim, 'enforcer', 8, true);
    run(sim, 1);
    forceSector3Affix(sim, e, 'prism_shielded');
    let shells = 0;
    for (let i = 0; i < 210; i++) {
      run(sim, 1);
      view.draw(sim);
      shells += view.fx.sector3.energy.countOf('shell');
      expect(view.fx.sector3.hardware.countOf('shard')).toBe(3);
    }
    expect(shells).toBe(45);
  });

  test.each([
    ['refractive_mirror', 'mirror', 1],
    ['chromatic_split', 'shard', 3],
    ['optic_mirage', 'prism', 1],
    ['ultraviolet_flare', 'canister', 2],
    ['monolith_bastion', 'slab', 2],
  ] as const)('elite affix %s shows its own device', (affix, part, n) => {
    const { sim, view } = scene();
    const e = foe(sim, 'enforcer', 8, true);
    run(sim, 1);
    forceSector3Affix(sim, e, affix);
    const st = must(readSector3Behaviours(sim)?.enemies.get(e));
    st.cloaked = false;
    view.draw(sim);
    expect(view.fx.sector3.hardware.countOf(part)).toBe(n);
    e.destroy();
    run(sim, 1);
    view.draw(sim);
    expect(view.fx.sector3.hardware.countOf(part)).toBe(affix === 'ultraviolet_flare' ? 1 : 0);
  });
});

test('a cloaked enemy gives itself away with a ring on the floor', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'runner', 7);
  run(sim, 1);
  const st = must(readSector3Behaviours(sim)?.enemies.get(e));
  expect(st.cloaked).toBe(true);
  expect(view.draw(sim).filter((m) => m.shape === DECAL.ring)).toHaveLength(1);
  st.cloaked = false;
  expect(view.draw(sim)).toHaveLength(0);
});

test('an Ultraviolet Flare leaves a circle that fills until it goes off', () => {
  const { sim, view } = scene();
  const e = foe(sim, 'enforcer', 8, true);
  run(sim, 1);
  forceSector3Affix(sim, e, 'ultraviolet_flare');
  e.destroy();
  run(sim, 1);
  let last = 0;
  let steps = 0;
  while ((readSector3Behaviours(sim)?.flares.length ?? 0) > 0) {
    const circle = must(view.draw(sim).find((m) => m.shape === DECAL.disk));
    expect(circle.sx).toBe(4.5);
    expect(circle.fill).toBeGreaterThan(last);
    last = circle.fill;
    steps++;
    run(sim, 1);
  }
  expect(steps).toBeGreaterThanOrEqual(44);
  expect(view.draw(sim)).toHaveLength(0);
});

test('outside Sector III nothing of it is drawn, and everything is freed', () => {
  const { sim, view } = scene();
  foe(sim, 'heretic', 5);
  run(sim, 1);
  view.draw(sim);
  expect(view.fx.sector3.hardware.visible).toBe(true);
  (sim.level as { tilesetId?: string }).tilesetId = 'corroded_noir';
  run(sim, 1);
  view.draw(sim);
  expect(view.fx.sector3.hardware.visible).toBe(false);
  let freed = 0;
  const batches = view.fx.sector3.hardware.batches;
  for (const batch of batches) {
    batch.mesh.geometry.addEventListener('dispose', () => freed++);
  }
  view.fx.sector3.energy.mesh.geometry.addEventListener('dispose', () => freed++);
  view.fx.dispose();
  expect(freed).toBe(batches.length + 1);
});
