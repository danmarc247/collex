/** Lights of the ground hazards, signs, screens and dioramas over time (spec photosensitive-safety). */
import * as THREE from 'three/webgpu';
import { describe, expect, test } from 'vitest';
import { createBreakableHazardView } from '../../../src/game/view/level/breakableHazardView';
import { createFloorHazardView } from '../../../src/game/view/level/floorHazardView';
import { createFoundryHazardView } from '../../../src/game/view/level/foundryHazardView';
import {
  createFoundryHubLandmarksRig,
  createHubLandmarksRig,
} from '../../../src/game/view/level/hubLandmarks';
import { kitEffects } from '../../../src/game/view/level/kit/kitMaterial';
import { createFoundrySigns } from '../../../src/game/view/level/stations/foundrySigns';
import { createLevelUniforms, syncUniforms } from '../../../src/game/view/level/uniforms';
import type { FrameInfo } from '../../../src/game/view/types';
import { createSim, destroySim } from '../../../src/sim/create';
import { buildLevel } from '../../../src/sim/level';
import { step } from '../../../src/sim/step';
import { createAct2FoundryHazardState } from '../../../src/sim/systems/act2FoundryHazards';
import { getWorldFloorHazardsState } from '../../../src/sim/systems/floorHazardState';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';
import { mostFlashes } from '../fixtures/flashes';

const frameAt = (tick: number): FrameInfo => ({
  tick,
  alpha: 1,
  time: tick / 60,
  dt: 1 / 60,
  focus: { x: 0, z: 0 },
  azimuth: 0,
});

/** Every number that a material below `root` reads from a uniform. */
function uniformsOf(root: THREE.Object3D): { value: number }[] {
  const found = new Set<{ value: number }>();
  root.traverse((o) => {
    for (const material of [(o as THREE.Mesh).material].flat())
      for (const part of Object.values(material ?? {}))
        (part as THREE.Node | null)?.isNode &&
          (part as THREE.Node).traverse((node) => {
            const u = node as unknown as { isUniformNode?: boolean; value: unknown };
            if (u.isUniformNode && typeof u.value === 'number') found.add(u as { value: number });
          });
  });
  return [...found];
}

/** Sizes, places and colours of every instance, which carry the light of a hazard. */
function instancesOf(root: THREE.Object3D): number[] {
  const out: number[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) return;
    out.push(...mesh.instanceMatrix.array.slice(0, mesh.count * 16));
    out.push(...(mesh.instanceColor?.array.slice(0, mesh.count * 3) ?? []));
  });
  return out;
}

/** Runs `update` over four seconds and returns one series per number that `read` gives. */
function record(update: (tick: number) => void, read: () => number[]): number[][] {
  const rows = Array.from({ length: 240 }, (_, i) => {
    update(i + 1);
    return read();
  });
  return (rows[0] ?? []).map((_, n) => rows.map((row) => row[n] as number));
}
const moving = (series: number[][]) => series.filter((s) => new Set(s).size > 1);
const flashes = (series: number[]) => {
  const full = Math.max(...series.map(Math.abs));
  return mostFlashes(series.map((v) => Math.abs(v) / full));
};

/** A Foundry in which every hazard burns: steam blows, wires are armed, canisters are nearly dead. */
function burningFoundry(): Sim {
  const sim = createSim({ seed: 7, scene: 'foundry' });
  step(sim, noActions());
  const state = getWorldFloorHazardsState(sim);
  if (!state) throw new Error('no hazards');
  for (const v of state.pressureVents) v.active = true;
  for (const p of state.arcPylons) p.armed = true;
  for (const c of state.slagCanisters) c.hp = c.maxHp * 0.01;
  return sim;
}

describe('ground hazards', () => {
  test.each([
    ['floor', createFloorHazardView],
    ['breakable', createBreakableHazardView],
  ] as const)('%s hazards hold still with Reduce flashing and stay below 3 a second without', (_, create) => {
    const sim = burningFoundry();
    const view = create(new THREE.Scene());
    const uniforms = uniformsOf(view.group);
    const read = () => [...instancesOf(view.group), ...uniforms.map((u) => u.value)];
    expect(moving(record((tick) => view.update(sim, frameAt(tick), true), read))).toEqual([]);
    const live = moving(
      record(
        (tick) => view.update(sim, frameAt(tick), false),
        () => instancesOf(view.group),
      ),
    );
    expect(live.length).toBeGreaterThan(0);
    for (const series of live) expect(flashes(series)).toBeLessThanOrEqual(3);
    view.dispose();
    destroySim(sim);
  });

  test('Foundry pools, vents and the shield hologram do the same', () => {
    const hazards = createAct2FoundryHazardState({ zoneId: 'sodium_lightbox', seed: 7 });
    for (const v of hazards.vents) v.phase = 'erupting';
    const sim = { act2Hazards: hazards } as unknown as Sim;
    const view = createFoundryHazardView(new THREE.Scene());
    const uniforms = uniformsOf(view.group);
    const sizes = () => {
      const out: number[] = [];
      view.group.traverse((o) => out.push(o.scale.x, o.scale.y));
      return out;
    };
    const read = () => [...sizes(), ...uniforms.map((u) => u.value)];
    const run = (calm: boolean) => record((tick) => view.update(sim, [], frameAt(tick), calm), read);
    expect(hazards.vents.length).toBeGreaterThan(0);
    expect(moving(run(true))).toEqual([]);
    const live = moving(record((tick) => view.update(sim, [], frameAt(tick), false), sizes));
    expect(live.length).toBeGreaterThan(0);
    for (const series of live) expect(flashes(series)).toBeLessThanOrEqual(3);
    expect(moving(run(false)).length).toBeGreaterThan(live.length);
    view.dispose();
  });
});

describe('outposts', () => {
  test('screens, lamps, exit ring and beacon read only the light clock, which stands at once', () => {
    const uniforms = createLevelUniforms();
    const { glow } = kitEffects(THREE.TSL.float(1) as never, uniforms);
    const read = new Set<unknown>();
    (glow as unknown as THREE.Node).traverse((node) => void read.add(node));
    expect(read.has(uniforms.lightTime)).toBe(true);
    expect(read.has(uniforms.time)).toBe(false);
    syncUniforms(uniforms, frameAt(90), false, false, false);
    expect(uniforms.lightTime.value).toBe(1.5);
    syncUniforms(uniforms, frameAt(91), false, false, true);
    expect(uniforms.lightTime.value).toBe(0);
    expect(uniforms.time.value).toBeCloseTo(91 / 60, 5);
  });

  test('hologram signs of Outpost II', () => {
    const signs = createFoundrySigns(buildLevel('hub', 7, 0).stations);
    const uniforms = uniformsOf(signs.group);
    const read = () => uniforms.map((u) => u.value);
    expect(moving(record((tick) => signs.update(tick / 60, true), read))).toEqual([]);
    expect(moving(record((tick) => signs.update(tick / 60), read)).length).toBeGreaterThan(0);
    const heights = () => signs.group.children.map((sign) => sign.position.y);
    expect(moving(record((tick) => signs.update(tick / 60, true), heights))).toEqual([]);
    expect(moving(record((tick) => signs.update(tick / 60), heights)).length).toBeGreaterThan(0);
    signs.dispose();
  });

  test('dioramas and floor strips; rain and steam of Outpost I fall on', () => {
    for (const [create, name] of [
      [createHubLandmarksRig, 'Outpost I'],
      [createFoundryHubLandmarksRig, 'Outpost II'],
    ] as const) {
      const rig = create();
      const lit: THREE.Object3D[] = [];
      const weather: THREE.Object3D[] = [];
      rig.group.traverse((o) => {
        if (!(o as THREE.Mesh).isMesh) return;
        (/rain|steam/i.test(o.name) ? weather : lit).push(o);
      });
      const run = (parts: THREE.Object3D[], calm: boolean) => {
        const uniforms = parts.flatMap(uniformsOf);
        return moving(
          record(
            () => rig.syncDiorama(1, false, 1 / 60, calm),
            () => uniforms.map((u) => u.value),
          ),
        ).length;
      };
      expect(run(lit, true), name).toBe(0);
      expect(run(lit, false)).toBeGreaterThan(0);
      expect(run(weather, true) > 0).toBe(weather.length > 0);
      rig.dispose();
    }
  });
});
