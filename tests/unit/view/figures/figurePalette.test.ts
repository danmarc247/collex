/**
 * openspec: art-direction-overhaul, surface-harmony. Bodies wear the colours of the Zones they live in.
 * Colours are compared as tints: OKLab a and b over lightness. Shading and wear scale a colour and leave its tint.
 */
import type { NodeIO } from '@gltf-transform/core';
import { beforeAll, describe, expect, test } from 'vitest';
import { modelReader } from '../../../../scripts/asset-lint.mjs';
import { FINALE_KITS, SECTOR_KITS } from '../../../../src/game/view/actors/kits/table';
import { ZONE_PALETTES, type ZonePalette } from '../../../../src/game/view/level/harmony/zonePalettes';
import { SECTORS } from '../../../../src/game/view/level/tilesets';

/** How far a tint may lie from the palette, and how much of a body may carry the accent. */
const NEAR = 0.035;
const ACCENT_SHARE = 0.05;
/** Below this lightness a tint cannot be seen. */
const BLACK = 0.16;
/** Chroma of the red of an attack warning. */
const WARNING = 0.25;
const NEUTRALS = ['base', 'second', 'metal', 'ink'] as const;
const ACCENTS = ['accent', 'light'] as const;

type Tint = readonly [number, number];
type Rgb = readonly [number, number, number];

function lab([r, g, b]: Rgb): { l: number; tint: Tint } {
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z;
  if (l < 1e-4) return { l: 0, tint: [0, 0] };
  const a = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
  const c = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
  return { l, tint: [a / l, c / l] };
}
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const tintOf = (hex: number): Tint =>
  lab([linear((hex >> 16) / 255), linear(((hex >> 8) & 255) / 255), linear((hex & 255) / 255)]).tint;

/** Distance to the line from grey to a tint: a paler shade of a palette colour belongs to it. */
function distance([a, b]: Tint, [p, q]: Tint): number {
  const length = p * p + q * q;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, (a * p + b * q) / length));
  return Math.hypot(a - t * p, b - t * q);
}
const nearest = (tint: Tint, all: readonly Tint[]) => Math.min(...all.map((t) => distance(tint, t)));

/** Every body with the palettes of the Zones it stands in. */
const BODIES = new Map<string, readonly ZonePalette[]>();
for (const [sector, kits] of Object.entries(SECTOR_KITS)) {
  const zones = SECTORS.find((s) => s.sector === Number(sector))?.zones ?? [];
  for (const id of Object.values(kits))
    BODIES.set(
      id,
      zones.map((z) => ZONE_PALETTES[z]),
    );
}
for (const id of Object.values(FINALE_KITS)) BODIES.set(id, [ZONE_PALETTES.wet_room_finale]);

let io: NodeIO;
beforeAll(async () => {
  io = await modelReader();
});

interface Patch {
  readonly area: number;
  readonly tint: Tint;
  readonly l: number;
  readonly glows: boolean;
}

async function patchesOf(id: string): Promise<Patch[]> {
  const doc = await io.read(`public/assets/enemies/parts/${id}.glb`);
  const found: Patch[] = [];
  for (const node of doc.getRoot().listNodes()) {
    // Packed positions are scaled by the node, evenly on all axes.
    const scale = node.getWorldScale()[0] ** 2;
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const [position, color, finish, index] = [
        prim.getAttribute('POSITION'),
        prim.getAttribute('COLOR_0'),
        prim.getAttribute('_FINISH'),
        prim.getIndices(),
      ];
      if (!position || !color || !finish || !index) throw new Error(`${id}: ${node.getName()} is incomplete`);
      for (let i = 0; i < index.getCount(); i += 3) {
        const at = [0, 1, 2].map((k) => index.getScalar(i + k));
        const [p = [], q = [], r = []] = at.map((v) => position.getElement(v, []));
        const u = [0, 1, 2].map((k) => (q[k] ?? 0) - (p[k] ?? 0));
        const w = [0, 1, 2].map((k) => (r[k] ?? 0) - (p[k] ?? 0));
        const [ux = 0, uy = 0, uz = 0] = u;
        const [wx = 0, wy = 0, wz = 0] = w;
        const area = (Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2) * scale;
        const mean = [0, 1, 2].map(
          (k) => at.reduce((sum, v) => sum + (color.getElement(v, [])[k] ?? 0), 0) / 3,
        ) as unknown as Rgb;
        const glow = at.reduce((sum, v) => sum + (finish.getElement(v, [])[2] ?? 0), 0) / 3;
        found.push({ area, ...lab(mean), glows: glow > 0.5 });
      }
    }
  }
  return found;
}

const sectorZones = (sector: number) =>
  (SECTORS.find((s) => s.sector === sector)?.zones ?? []).map((z) => ZONE_PALETTES[z]);
const tints = (palettes: readonly ZonePalette[], keys: readonly (keyof ZonePalette)[]) =>
  palettes.flatMap((p) => keys.map((k) => tintOf(Number(p[k]))));

// The body colours count against the neutrals alone: an accent hue in a paler shade is still an accent.
test.each([
  ['cream on a white body', 0xe8d9b4, 4],
  ['pink on a white body', 0xe6b8c4, 4],
  ['rust on a black mirror', 0xb8683e, 3],
  ['the red of a warning', 0xff2442, 5],
  ['the cyan of the focus', 0x18e0d0, 2],
])('the measure notices %s', (_, hex, sector) => {
  expect(nearest(tintOf(hex), tints(sectorZones(sector), NEUTRALS))).toBeGreaterThan(NEAR);
});

describe.each([...BODIES])('%s', (id, palettes) => {
  test('Colours of a body', async () => {
    const neutral = tints(palettes, NEUTRALS);
    const accent = tints(palettes, ACCENTS);
    const patches = await patchesOf(id);
    const whole = patches.reduce((sum, p) => sum + p.area, 0);
    const share = (some: readonly Patch[]) => some.reduce((sum, p) => sum + p.area, 0) / whole;
    const seen = patches.filter((p) => p.glows || p.l > BLACK);
    const coloured = seen.filter((p) => p.glows || nearest(p.tint, neutral) > NEAR);
    const foreign = coloured.filter((p) => nearest(p.tint, [...neutral, ...accent]) > NEAR);
    const hues = new Set(
      coloured
        .filter((p) => Math.hypot(...p.tint) > NEAR)
        .map((p) => Math.round(Math.atan2(p.tint[1], p.tint[0]) / (Math.PI / 6))),
    );
    const loudest = Math.max(0, ...seen.map((p) => p.l * Math.hypot(...p.tint)));
    expect(loudest, 'chroma, against an attack warning').toBeLessThan(WARNING * 0.8);
    expect(share(foreign), 'surface outside the palettes of its Sector').toBeLessThan(0.002);
    expect(share(coloured), 'surface with the accent').toBeLessThanOrEqual(ACCENT_SHARE);
    // Neighbouring steps of 30 degrees are one hue: shading and rounding move a tint across the border.
    const steps = [...hues].sort((a, b) => a - b);
    const gaps = steps.slice(1).map((h, i) => h - (steps[i] ?? 0));
    expect(
      steps.length <= 1 || (steps.length === 2 && (gaps[0] === 1 || gaps[0] === 11 || gaps[0] === 12)),
      `accent hues ${steps}`,
    ).toBe(true);
  });
});

/** Light strips draw the outline of a dark soldier on a dark floor; they are no decoration. */
test.each([
  'noir_runner',
  'noir_heretic',
  'noir_enforcer',
  'foundry_hand',
  'slag_brute',
  'foundry_smelter',
  'ferrofluid_hound',
  'gallery_usher',
])('%s: thin strips of light', async (id) => {
  const patches = await patchesOf(id);
  const area = (some: readonly Patch[]) => some.reduce((sum, p) => sum + p.area, 0);
  const lit = area(patches.filter((p) => p.glows)) / area(patches);
  expect(lit).toBeGreaterThan(0.001);
  expect(lit).toBeLessThanOrEqual(0.02);
});
