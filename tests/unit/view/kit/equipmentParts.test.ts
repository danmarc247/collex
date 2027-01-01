import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { must } from '../../../../src/sim/systems/internal';

/**
 * Lift, gate, lamps, rack, terminal, traps and floor devices (change asset-renewal): the rebuilt parts keep
 * the space of the parts they replaced, because collision, reach and warnings are measured against it.
 */
type Row = readonly [mesh: number, finish: string, x: number, y: number, z: number, angle: number];
const kit = JSON.parse(readFileSync('src/game/view/actors/foundry.kit', 'utf8')) as {
  paint: Record<string, readonly [number[], number]>;
  faces: number[][];
  meshes: (readonly [number[], number, 1?])[];
  models: Record<string, Row[]>;
};
const boxes = JSON.parse(readFileSync('scripts/blender/kit/footprints.json', 'utf8')) as Record<
  string,
  { box: number[]; lit?: number[] }
>;
const REBUILT =
  /^(economy_)?(station_|service_drop[01]$|exit_beacon|rack_|terminal_(casing|beacon)$|fixture_|pole_|trap_|floor_|d4_pedestal$|d[0-9]_(plinthPrism|crystal|seal|wingNode|bossCore|zoneNode|core|mBody|floraStem|archSpan|em|frame|plaque|housing|baffle|conduit)$|(table|locker|cart|chair|vending|office_chair|telescreen|pipe|cable_spool|plywood_flat|scaffold|camera_post|rubble|booth|crate|barrel|barrel_red|dumpster|ac_unit|terminal|floodlight_stand)[01]$)/;
test('the preview builds its disc and takes only the light ring from the kit', () => {
  expect(Object.keys(kit.models).filter((key) => key.startsWith('suit_'))).toEqual(['suit_inlay']);
});

test('every mesh and triangle list in the kit belongs to a shipped part', () => {
  const used = new Set(Object.values(kit.models).flatMap((rows) => rows.map(([id]) => id)));
  expect(used).toEqual(new Set(kit.meshes.keys()));
  expect(new Set(kit.meshes.map(([, id]) => id))).toEqual(new Set(kit.faces.keys()));
});

/** Millimetres by which a part is slimmer than before: a dent on the fire drum, the hidden back of three panels. */
const THINNER: Record<string, number> = {
  fixture_barrel_fire: 20,
  trap_mirror: 45,
  trap_front: 110,
  trap_plate: 115,
};
const names = Object.keys(kit.models).filter((name) => REBUILT.test(name));

const row = (name: string) => must(kit.models[name]);
const mesh = (id: number) => must(kit.meshes[id]);
const corners = (id: number) => must(kit.faces[mesh(id)[1]]);
const triangles = (name: string) => row(name).reduce((sum, [id]) => sum + corners(id).length / 3, 0);
const lit = (name: string) => row(name).some(([, finish]) => must(kit.paint[finish])[1] > 0);

/** min x, y, z, max x, y, z in millimetres. */
function box(name: string): number[] {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (const [id, , x, y, z, angle] of row(name)) {
    const [at] = mesh(id);
    for (const i of corners(id)) {
      const [a = 0, b = 0, c = 0] = at.slice(3 * i, 3 * i + 3).map((v) => v / 10);
      const point = [
        x + Math.cos(angle) * a - Math.sin(angle) * b,
        y + Math.sin(angle) * a + Math.cos(angle) * b,
        z + c,
      ];
      point.forEach((value, axis) => {
        low[axis] = Math.min(must(low[axis]), value);
        high[axis] = Math.max(must(high[axis]), value);
      });
    }
  }
  return [...low, ...high];
}

test('the fallback rig has matching joint sets and keeps its soles at zero', () => {
  const close = Object.keys(kit.models).filter((k) => k.startsWith('frame_'));
  expect(close).toHaveLength(15);
  for (const prefix of ['frame_', 'small_']) {
    const keys = close.map((k) => k.replace('frame_', prefix));
    const total = keys.reduce((sum, key) => sum + triangles(key), 0);
    expect(total).toBeLessThanOrEqual(prefix === 'frame_' ? 1300 : 450);
    expect(box(`${prefix}boot`)[1]).toBe(0);
    expect(lit(`${prefix}visor`)).toBe(true);
    for (const key of keys) {
      expect(triangles(key)).toBeGreaterThan(0);
      expect(
        row(key).every(([id]) => mesh(id)[2] === 1),
        key,
      ).toBe(true);
    }
  }
});

describe('Rebuilt equipment parts', () => {
  test.each(['service_drop0', 'service_drop1'])(
    '%s keeps its fault lamp and uses the machined kit',
    (name) => {
      expect(lit(name)).toBe(true);
      expect(row(name).length).toBeLessThanOrEqual(9);
    },
  );
  test('the list is complete', () => {
    expect(names.length).toBeGreaterThan(50);
    expect(names.filter((name) => !boxes[name.replace('economy_', '')])).toEqual([]);
  });

  test.each(names.filter((name) => !name.startsWith('economy_')))('%s keeps its space', (name) => {
    const now = box(name);
    const off = must(boxes[name]).box.map((value, i) => Math.abs(value - must(now[i])));
    expect(Math.max(...off)).toBeLessThanOrEqual(THINNER[name] ?? 10);
  });

  test('no part passes 3,000 triangles, and a repeated far version stays small', () => {
    expect(names.filter((name) => triangles(name) > 3000)).toEqual([]);
    const far = names.filter((name) => name.startsWith('economy_'));
    expect(far.length).toBeGreaterThan(10);
    for (const name of far) {
      expect(triangles(name), name).toBeLessThanOrEqual(132);
      expect(triangles(name), name).toBeLessThan(triangles(name.replace('economy_', '')));
    }
  });

  // Scenario: Same outline far away
  test('street objects of the low tier keep their outline and their light far away', () => {
    const street = names.filter((name) =>
      /^(chair|vending|crate|barrel|barrel_red|dumpster|ac_unit|terminal|floodlight_stand)[01]$/.test(name),
    );
    expect(street).toHaveLength(18);
    for (const name of street) {
      const [near, far] = [box(name), box(`economy_${name}`)];
      for (const axis of [0, 1, 2]) {
        const size = (b: number[]) => must(b[axis + 3]) - must(b[axis]);
        expect(size(far) / size(near), `${name}, axis ${axis}`).toBeGreaterThan(0.8);
        expect(size(far) / size(near), `${name}, axis ${axis}`).toBeLessThan(1.05);
      }
      expect(lit(`economy_${name}`), name).toBe(lit(name));
    }
  });

  test('a trap that glows still glows in its far version', () => {
    const lost = names.filter(
      (name) => name.startsWith('economy_trap_') && lit(name.replace('economy_', '')) && !lit(name),
    );
    expect(lost).toEqual([]);
  });
});
