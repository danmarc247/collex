/**
 * openspec: art-direction-overhaul, minor-figure-look. Enemies on two legs have hard heads and wide shoulders.
 * Measured on the packed files in their rest pose, where the arms stand out to the sides.
 */
import type { Node, NodeIO } from '@gltf-transform/core';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../../scripts/asset-lint.mjs';
import { FINALE_KITS, isLean, SECTOR_KITS } from '../../../../src/game/view/actors/kits/table';

/** Shoulders in head widths, and the widest light as a part of the head. */
const SHOULDERS = 2.4;
const LIGHT = 0.25;
/** Heights of the shoulder line on a figure 2.17 units tall. */
const BAND = [1.56, 1.8] as const;
const SLICES = 30;
/** Two millimetres: packed positions are rounded. */
const ROUNDING = 0.002;

/** Every body that stands on the tall skeleton in the roles that walk. Drones hang in the air. */
const IDS = [
  ...new Set(
    [...Object.values(SECTOR_KITS), FINALE_KITS].flatMap((kits) =>
      Object.entries(kits)
        .filter(([kind, id]) => kind !== 'drone' && isLean(id))
        .map(([, id]) => id),
    ),
  ),
];
/** Bodies in a walking role that float: they have no legs and no skeleton. */
const FLOATING = ['astrolabe_arbiter'];
const BIPEDS = IDS.filter((id) => !FLOATING.includes(id));

type Point = readonly [number, number, number];
type Triangle = readonly [Point, Point, Point];

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

function trianglesOf(node: Node): Triangle[] {
  const m = node.getWorldMatrix();
  const found: Triangle[] = [];
  for (const prim of node.getMesh()?.listPrimitives() ?? []) {
    const position = prim.getAttribute('POSITION');
    const index = prim.getIndices();
    if (!position || !index) throw new Error(`${node.getName()} has no triangles`);
    const at = (i: number): Point => {
      const [x = 0, y = 0, z = 0] = position.getElement(index.getScalar(i), []);
      return [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
      ];
    };
    for (let i = 0; i < index.getCount(); i += 3) found.push([at(i), at(i + 1), at(i + 2)]);
  }
  return found;
}

/** The part of a triangle in front of the plane z. */
function frontOf(triangle: Triangle, z: number): Point[] {
  const kept: Point[] = [];
  triangle.forEach((a, i) => {
    const b = triangle[(i + 1) % 3] as Point;
    if (a[2] >= z) kept.push(a);
    if (a[2] >= z !== b[2] >= z) {
      const k = (z - a[2]) / (b[2] - a[2]);
      kept.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z]);
    }
  });
  return kept;
}

/** Where an outline crosses the height y: the smallest and the largest x. */
function widthAt(shapes: readonly Point[][], y: number): number {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const shape of shapes)
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length] as Point;
      if (a[1] > y === b[1] > y) return;
      const x = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    });
  return Math.max(0, hi - lo);
}

async function measure(id: string) {
  const doc = await io.read(`public/assets/enemies/parts/${id}.glb`);
  const nodes = doc.getRoot().listNodes();
  const named = (name: string) => nodes.filter((n) => n.getMesh()?.getName() === name);
  const shape = (name: string) => named(name).flatMap(trianglesOf);
  const head = named('head')[0];
  if (!head) throw new Error(`${id} has no head`);

  // The face: what stands in front of the neck. Spines that sweep back from the skull do not count.
  const neck = head.getWorldTranslation()[2];
  const face = trianglesOf(head)
    .map((t) => frontOf(t, neck))
    .filter((s) => s.length > 2);
  const heights = face.flat().map((p) => p[1]);
  const chin = Math.min(...heights);
  const top = Math.max(...heights);
  const widths = Array.from({ length: SLICES }, (_, i) =>
    widthAt(face, chin + ((i + 0.5) / SLICES) * (top - chin)),
  );
  const crownStart = Math.round((SLICES * 2) / 3);

  // Plates on the chest reach over the arms. Those on an upper arm point up here and out when it hangs.
  const chest = shape('chest')
    .flat()
    .filter((p) => p[1] > BAND[0] && p[1] < BAND[1]);
  const half = (side: 1 | -1) => {
    const plates = Math.max(...chest.map((p) => p[0] * side));
    const arms = nodes
      .filter((n) => /^upperarm/.test(n.getMesh()?.getName() ?? ''))
      .filter((n) => Math.sign(n.getWorldTranslation()[0]) === side)
      .map((n) => {
        const [x, y] = n.getWorldTranslation();
        const up = trianglesOf(n)
          .flat()
          .filter((p) => Math.abs(p[0] - x) < 0.1)
          .map((p) => p[1] - y);
        return Math.abs(x) + Math.max(0, ...up);
      });
    return Math.max(plates, ...arms);
  };

  // How much of the head's width is lit, however many lamps share it.
  const lit = shape('head.lamp')
    .map((t) => t.map((p) => p[0]))
    .map((x): [number, number] => [Math.min(...x), Math.max(...x)])
    .sort((a, b) => a[0] - b[0]);
  let light = 0;
  let reached = Number.NEGATIVE_INFINITY;
  for (const [from, to] of lit) {
    light += Math.max(0, to - Math.max(from, reached));
    reached = Math.max(reached, to);
  }
  const cheek = Math.max(...widths.slice(0, crownStart));
  const crown = Math.max(...widths.slice(crownStart));
  return { cheek, crown, shoulders: half(1) + half(-1), light };
}

describe('Hard heads and wide shoulders', () => {
  test('every walking role of all Sectors and of the finale is measured', () => {
    expect(BIPEDS.length).toBeGreaterThanOrEqual(15);
  });

  test.each(BIPEDS)('%s', async (id) => {
    // Scenario: Hard heads and wide shoulders
    const { cheek, crown, shoulders, light } = await measure(id);
    const head = Math.max(cheek, crown);
    expect(head).toBeGreaterThan(0.08);
    expect.soft(crown, 'crown wider than the cheeks').toBeLessThanOrEqual(cheek + ROUNDING);
    expect.soft(shoulders / head, 'shoulders in head widths').toBeGreaterThanOrEqual(SHOULDERS);
    expect.soft(light / head, 'light on the head').toBeLessThanOrEqual(LIGHT);
  });
});
