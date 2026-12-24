/** Floor hazards of the zones of Sectors IV and V: shown exactly as the simulation runs them. */
import { afterEach, describe, expect, test } from 'vitest';
import { DECAL } from '../../../../src/game/view/fx/decals';
import type { PartBatch } from '../../../../src/game/view/fx/sectors/partBatch';
import type { HazardPart } from '../../../../src/game/view/fx/sectors/parts/hazardHardware';
import { HAZARD_LOOK } from '../../../../src/game/view/fx/sectors/zoneHazards';
import { createSim, destroySim } from '../../../../src/sim/create';
import { step } from '../../../../src/sim/step';
import type { SimInternal } from '../../../../src/sim/systems/internal';
import {
  isMarkedSquare,
  LATE_HAZARDS,
  type LateHazard,
  readLateZoneHazards,
  setLateZoneHazards,
} from '../../../../src/sim/systems/lateZoneHazards';
import { noActions } from '../../../../src/sim/world/actions';
import { lineOfSight, walkable } from '../../../../src/sim/world/nav';
import { Enemy, Health, Position, PrevPosition } from '../../../../src/sim/world/traits';
import { must } from '../../sim/helpers';
import { type DrawnFrame, drawer, type Mark } from './arena';

const ZONES = Object.keys(LATE_HAZARDS);
const drawers: DrawnFrame[] = [];
const sims: SimInternal[] = [];
afterEach(() => {
  for (const s of sims.splice(0)) destroySim(s);
  for (const d of drawers.splice(0)) d.dispose();
});

/** A zone with one hazard, the player beside it and nobody else. */
function zone(id: string): { sim: SimInternal; h: LateHazard; d: DrawnFrame } {
  const sim = createSim({ seed: 7, scene: 'foundry' }) as SimInternal;
  sims.push(sim);
  sim.level.tilesetId = id;
  setLateZoneHazards(sim, true);
  for (const e of [...sim.world.query(Enemy)]) e.destroy();
  step(sim, noActions());
  const all = must(readLateZoneHazards(sim)).hazards;
  all.splice(1);
  const h = must(all[0]);
  Object.assign(h, { phase: 'idle', steps: 0, cycle: 0 });
  const d = drawer();
  drawers.push(d);
  stand(sim, h.x, h.z);
  return { sim, h, d };
}
function stand(sim: SimInternal, x: number, z: number): void {
  sim.player?.set(Position, { x, z });
  sim.player?.set(PrevPosition, { x, z });
}
function go(sim: SimInternal, n = 1): void {
  for (let i = 0; i < n; i++) {
    sim.player?.set(Health, { hp: 9000, max: 9000 });
    step(sim, noActions());
  }
}
/** Runs a warning from its start to its last step. */
function warn(sim: SimInternal, h: LateHazard): number {
  Object.assign(h, { phase: 'warning', steps: 0 });
  return must(LATE_HAZARDS[must(sim.level.tilesetId)]).warnSteps;
}

interface Shown {
  part: string;
  x: number;
  y: number;
  z: number;
  /** Direction and length of the part's +z axis. */
  dx: number;
  dy: number;
  dz: number;
  glow: number;
  alpha: number;
}
function shown<P extends string>(b: PartBatch<P>, only: P): Shown[] {
  const names = b.parts;
  const m = b.mesh.instanceMatrix.array;
  const part = b.mesh.geometry.getAttribute('iPart').array;
  const color = b.mesh.geometry.getAttribute('iColor').array;
  return Array.from({ length: b.mesh.count }, (_, i) => ({
    part: names[part[i * 4] ?? 0] ?? '',
    x: m[i * 16 + 12] ?? 0,
    y: m[i * 16 + 13] ?? 0,
    z: m[i * 16 + 14] ?? 0,
    dx: m[i * 16 + 8] ?? 0,
    dy: m[i * 16 + 9] ?? 0,
    dz: m[i * 16 + 10] ?? 0,
    glow: part[i * 4 + 1] ?? 0,
    alpha: color[i * 4 + 3] ?? 0,
  })).filter((s) => s.part === only);
}
const hardware = (d: DrawnFrame, part: HazardPart) =>
  d.fx.hazards.hardware.batches.flatMap((b) => shown(b, part));
const beams = (d: DrawnFrame) => shown(d.fx.hazards.energy, 'beam');
const lit = (d: DrawnFrame) => hardware(d, 'housing').filter((s) => s.glow > 1).length;
const attackMarks = (marks: Mark[]) => marks.filter((m) => m.striped);
const edges = (marks: Mark[]) => marks.filter((m) => m.shape === DECAL.ring).map((m) => m.sx * 0.88);

describe('zone hazards', () => {
  test('draw nothing while they are switched off', () => {
    for (const id of ZONES) {
      const { sim, d } = zone(id);
      setLateZoneHazards(sim, false);
      go(sim);
      expect(d.draw(sim)).toHaveLength(0);
      expect(d.fx.hazards.hardware.visible).toBe(false);
      expect(d.fx.hazards.energy.mesh.visible).toBe(false);
    }
  });

  test('hardware in the floor is flat enough to walk over', () => {
    const { d } = zone('white_void');
    for (const b of d.fx.hazards.hardware.batches) {
      const pos = b.mesh.geometry.getAttribute('position');
      const part = b.mesh.geometry.getAttribute('aPart');
      for (let i = 0; i < pos.count; i++) {
        const name = b.parts[part.getX(i)];
        if (name === 'ice') continue;
        expect(pos.getY(i), name).toBeLessThanOrEqual(0.13);
      }
    }
  });

  test.each(ZONES)('%s: the housings stand on the edge of the circle at all times', (id) => {
    const { sim, h, d } = zone(id);
    const { radius } = must(LATE_HAZARDS[id]);
    const marks = d.draw(sim);
    const rim = hardware(d, 'housing');
    expect(rim.length).toBeGreaterThanOrEqual(HAZARD_LOOK.lamps * 0.6);
    for (const s of rim) expect(Math.hypot(s.x - h.x, s.z - h.z)).toBeCloseTo(radius, 1);
    // the edge itself is a plain line, never the striped marker of an attack
    expect(attackMarks(marks)).toHaveLength(0);
    // two lines, one on each side of the exact radius
    const [outer = 0, inner = 0] = edges(marks);
    expect((outer + inner) / 2).toBeCloseTo(radius, 3);
    expect(outer - inner).toBeLessThan(0.5);
    expect(lit(d)).toBe(0);
  });

  test.each(ZONES)('%s: the lamps light up one after another and all burn at the end', (id) => {
    const { sim, h, d } = zone(id);
    d.draw(sim);
    const all = hardware(d, 'housing').length;
    const steps = warn(sim, h);
    let before = 0;
    for (let i = 0; i < steps - 1; i++) {
      go(sim);
      expect(h.phase).toBe('warning');
      const marks = d.draw(sim);
      expect(attackMarks(marks)).toHaveLength(0);
      expect(lit(d)).toBeGreaterThanOrEqual(before);
      before = lit(d);
      if (i === Math.floor(steps / 2)) expect(before).toBeLessThan(all);
    }
    expect(before).toBe(all);
  });

  test('a hazard far away from the player is left out', () => {
    const { sim, h, d } = zone('white_void');
    stand(sim, h.x + HAZARD_LOOK.seenWithin + 6, h.z);
    expect(d.draw(sim)).toHaveLength(0);
    expect(d.fx.hazards.hardware.visible).toBe(false);
  });

  test('glare: rays show the floor in sight of the lamp, and end shortly after the flash', () => {
    const { sim, h, d } = zone('white_void');
    d.draw(sim);
    expect(beams(d)).toHaveLength(0);
    const steps = warn(sim, h);
    go(sim, steps - 1);
    d.draw(sim);
    const rays = beams(d);
    expect(rays.length).toBeGreaterThan(8);
    for (const r of rays) {
      const len = Math.hypot(r.dx, r.dz);
      expect(len).toBeLessThanOrEqual(4.51);
      expect(lineOfSight(sim.nav, sim.level, h.x, h.z, h.x + r.dx * 0.95, h.z + r.dz * 0.95)).toBe(true);
    }
    go(sim);
    expect(h.phase).toBe('idle');
    d.draw(sim);
    expect(beams(d).length).toBeGreaterThan(8);
    go(sim, HAZARD_LOOK.traceSteps + 1);
    d.draw(sim);
    expect(beams(d)).toHaveLength(0);
  });

  test('drafting grid: plates lie exactly on the squares that hit, and they swap', () => {
    const { sim, h, d } = zone('schematic_vellum');
    const check = () => {
      d.draw(sim);
      const open = hardware(d, 'grille').map((s) => `${s.x.toFixed(1)} ${s.z.toFixed(1)}`);
      const want: string[] = [];
      for (let i = -5; i < 5; i++)
        for (let j = -5; j < 5; j++) {
          const [x, z] = [h.x + i + 0.5, h.z + j + 0.5];
          if (Math.hypot(x - h.x, z - h.z) > 5 || !walkable(sim.nav, x, z)) continue;
          if (isMarkedSquare(h, x, z)) want.push(`${x.toFixed(1)} ${z.toFixed(1)}`);
        }
      expect(want.length).toBeGreaterThan(12);
      expect(open.sort()).toEqual(want.sort());
      return open;
    };
    const first = check();
    go(sim, warn(sim, h));
    // The flash comes out of the squares that hit, although the pattern has swapped by now.
    d.draw(sim);
    const rays = beams(d);
    expect(rays.length).toBeGreaterThan(12);
    for (const r of rays) {
      expect(r.dy).toBeGreaterThan(0);
      expect(first).toContain(`${r.x.toFixed(1)} ${r.z.toFixed(1)}`);
    }
    go(sim, HAZARD_LOOK.traceSteps + 1);
    const second = check();
    expect(second.some((s) => first.includes(s))).toBe(false);
  });

  test('cryo field: ice stands as long as the field chills', () => {
    const { sim, h, d } = zone('frost_monolith');
    go(sim, warn(sim, h) - 1);
    d.draw(sim);
    expect(hardware(d, 'ice')).toHaveLength(0);
    let steps = 0;
    go(sim);
    while (h.phase === 'active') {
      d.draw(sim);
      expect(hardware(d, 'ice').length).toBeGreaterThan(8);
      expect(d.draw(sim).filter((m) => m.shape === DECAL.disk && m.sx === 4.5)).toHaveLength(1);
      go(sim);
      steps++;
    }
    expect(steps).toBeGreaterThan(100);
    const after = d.draw(sim);
    expect(hardware(d, 'ice')).toHaveLength(0);
    expect(after.filter((m) => m.shape === DECAL.disk)).toHaveLength(0);
  });

  test('overloaded floor: four lamps say that it waits; broken plates tilt while it slows', () => {
    const { sim, h, d } = zone('splintered_web');
    const spec = must(LATE_HAZARDS.splintered_web);
    const tilted = () => hardware(d, 'slab').filter((s) => Math.abs(s.dy) > 0.03).length;
    stand(sim, h.x + spec.radius + 2, h.z);
    h.steps = spec.idleSteps;
    go(sim, 3);
    expect(h.phase).toBe('idle');
    d.draw(sim);
    expect(lit(d)).toBeGreaterThan(1);
    expect(lit(d)).toBeLessThanOrEqual(4);
    expect(tilted()).toBe(0);
    go(sim, warn(sim, h) + 30);
    expect(h.phase).toBe('active');
    d.draw(sim);
    expect(tilted()).toBeGreaterThan(4);
    go(sim, spec.activeSteps);
    d.draw(sim);
    expect(tilted()).toBe(0);
  });

  test('ring beam: the drawn ring is where the simulation tests it', () => {
    const { sim, h, d } = zone('astrolabe_abyss');
    const spec = must(LATE_HAZARDS.astrolabe_abyss);
    go(sim, warn(sim, h));
    let seen = 0;
    while (h.phase === 'active') {
      d.draw(sim);
      // `steps` already counts the step that was just tested
      const want = (spec.radius * h.steps) / spec.activeSteps;
      const ring = beams(d);
      expect(ring.length).toBeGreaterThan(11);
      for (const b of ring) {
        const [mx, mz] = [b.x + b.dx / 2 - h.x, b.z + b.dz / 2 - h.z];
        expect(Math.abs(Math.hypot(mx, mz) - want)).toBeLessThan(0.06);
      }
      seen++;
      go(sim);
    }
    expect(seen).toBeGreaterThan(50);
    d.draw(sim);
    expect(beams(d)).toHaveLength(0);
  });

  test('surge: three discharges, each brightest when it hits, and lamps that count them', () => {
    const { sim, h, d } = zone('synaptic_cortex');
    go(sim, warn(sim, h) - 1);
    d.draw(sim);
    expect(hardware(d, 'node').filter((s) => s.glow > 1)).toHaveLength(3);
    const peaks: number[] = [];
    let last = 0;
    go(sim);
    for (let k = 0; h.phase === 'active'; k++) {
      d.draw(sim);
      const a = Math.max(0, ...beams(d).map((b) => b.alpha));
      expect(a).toBeGreaterThan(0);
      if (a > last + 0.2) peaks.push(k);
      last = a;
      go(sim);
    }
    expect(peaks).toEqual([0, 15, 30]);
    d.draw(sim);
    expect(beams(d)).toHaveLength(0);
  });

  test('reduced flashing: the dial still counts, the discharge stays dim', () => {
    const { sim, h, d } = zone('white_void');
    go(sim, warn(sim, h));
    d.draw(sim);
    const loud = Math.max(...beams(d).map((b) => b.alpha));
    d.fx.calm = true;
    d.draw(sim);
    expect(Math.max(...beams(d).map((b) => b.alpha))).toBeLessThan(loud * 0.6);
    go(sim, warn(sim, h) - 1);
    d.draw(sim);
    expect(lit(d)).toBe(hardware(d, 'housing').length);
  });

  test('four hazards side by side fit into the batches', () => {
    for (const id of ZONES) {
      const { sim, h, d } = zone(id);
      const all = must(readLateZoneHazards(sim)).hazards;
      const { warnSteps, activeSteps } = must(LATE_HAZARDS[id]);
      Object.assign(h, { phase: 'warning', steps: warnSteps - 1 });
      for (let i = 1; i < 4; i++) all.push({ ...h, x: h.x + i });
      for (const n of [0, 1, Math.floor(activeSteps / 2)]) {
        go(sim, n);
        d.draw(sim);
        for (const b of [...d.fx.hazards.hardware.batches, d.fx.hazards.energy])
          expect(b.mesh.count, `${id} ${b.mesh.name}`).toBeLessThan(b.capacity);
      }
    }
  });
});
