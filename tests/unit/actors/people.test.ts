/** The files of the people of the Outposts (openspec: minor-figure-look, outpost-operators). */
import type { NodeIO, Primitive } from '@gltf-transform/core';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../scripts/asset-lint.mjs';
import {
  HUB_OPERATORS,
  HUB_STATION_ASSETS,
  operatorAt,
} from '../../../src/game/view/level/stations/stationModels';
import { SECTORS } from '../../../src/shared/tilesets';
import { HUB_CREW_IDS } from '../../../src/sim/npc/crewCast';

const CREW = HUB_CREW_IDS.map((id) => `crew_${id}`);
const PEOPLE = [...HUB_OPERATORS, ...CREW];

interface Person {
  readonly extras: Record<string, unknown>;
  readonly prim: Primitive;
  readonly joints: ReadonlyMap<string, readonly number[]>;
  readonly clips: readonly string[];
  readonly textures: number;
}
let io: NodeIO;
const people = new Map<string, Person>();
beforeAll(async () => {
  io = await modelReader();
  for (const id of PEOPLE) {
    const root = (await io.read(`public/assets/characters/${id}.glb`)).getRoot();
    const drawn = root.listNodes().filter((n) => n.getMesh());
    const [body] = drawn;
    const prims = body?.getMesh()?.listPrimitives() ?? [];
    if (!body || !prims[0] || drawn.length !== 1 || prims.length !== 1) throw Error(`${id}: one mesh each`);
    const joints = root.listSkins()[0]?.listJoints() ?? [];
    people.set(id, {
      extras: root.listScenes()[0]?.getExtras() ?? {},
      prim: prims[0],
      joints: new Map(joints.map((j) => [j.getName(), j.getWorldTranslation()])),
      clips: root.listAnimations().map((a) => a.getName()),
      textures: root.listTextures().length,
    });
  }
});
const person = (id: string): Person => people.get(id) as Person;

describe.each(PEOPLE)('%s', (id) => {
  test('one drawing: at most 3,500 triangles, one material and no texture', () => {
    const { prim, textures } = person(id);
    expect((prim.getIndices()?.getCount() ?? 0) / 3).toBeLessThanOrEqual(3500);
    expect(textures).toBe(0);
  });

  // Scenario: Proportions of every walking figure
  test('stands on long legs with a small head', () => {
    const at = person(id).joints;
    const y = (name: string) => at.get(name)?.[1] ?? 0;
    const hip = y('UpLeg_L') / 1.76;
    expect(hip).toBeGreaterThanOrEqual(0.46);
    expect(hip).toBeLessThanOrEqual(0.54);
    expect(y('Leg_L') / y('UpLeg_L')).toBeGreaterThan(0.45);
    expect(y('Leg_L') / y('UpLeg_L')).toBeLessThan(0.62);
    expect(y('UpLeg_R')).toBeCloseTo(y('UpLeg_L'), 3);
  });

  // Scenario: Surfaces of a body
  test('has at least five surfaces, and one light', () => {
    const { surfaces, lights } = person(id).extras as { surfaces: string[]; lights: string[] };
    expect(surfaces.length).toBeGreaterThanOrEqual(5);
    expect(lights).toHaveLength(1);
  });

  // Scenario: Held things stay whole
  test('hangs every corner on one joint', () => {
    const { prim } = person(id);
    const weight = prim.getAttribute('WEIGHTS_0');
    for (let i = 0; i < (weight?.getCount() ?? 0); i++)
      expect(weight?.getElement(i, [])[0]).toBeCloseTo(1, 3);
  });
});

test('operators bring the clips of their skeleton, the walking crew brings none', () => {
  for (const id of HUB_OPERATORS) expect(person(id).clips).toContain('Idle');
  for (const id of CREW) expect(person(id).clips).toEqual([]);
});

// Scenario: Who works where
test('each post is held by the person the story puts there', () => {
  const staff = SECTORS.map(({ hub }) =>
    (['merchant', 'gaffer', 'supervisor'] as const).map((kind) => {
      const spec = HUB_STATION_ASSETS[kind];
      return spec && operatorAt(spec, hub)?.replace('op_', '');
    }),
  );
  expect(staff).toEqual([
    ['quartermaster', 'optics_tech', 'telemetry_archivist'],
    ['quartermaster', 'lamp_rigger', 'records_clerk'],
    ['quartermaster', 'optics_tech', 'records_clerk'],
    ['quartermaster', 'lamp_rigger', 'records_clerk'],
    ['quartermaster', 'optics_tech', 'records_clerk'],
  ]);
});
