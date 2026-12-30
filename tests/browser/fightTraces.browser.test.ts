/** Spec surface-wear, "Fights leave traces": the marks as drawn, on a dark, a coloured and a white floor. */
import * as THREE from 'three/webgpu';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { LOOK } from '../../src/engine/look';
import { DecalBatch, decalSpec } from '../../src/game/view/fx/decals';
import { TELEGRAPH } from '../../src/game/view/fx/fx-tuning';
import { viewTime } from '../../src/game/view/fx/shared';
import { TRACE_LOOKS, type TraceKind, tracePaint } from '../../src/game/view/fx/traces/traceTable.data';
import type { TilesetId } from '../../src/game/view/level/tilesets';

const SIDE = 240;
/** Metres shown. 80 pixels per metre: the play camera on a large screen. */
const VIEW = 3;
const KINDS = Object.keys(TRACE_LOOKS) as TraceKind[];
/** Lit floors in the finished picture. */
const FLOORS: readonly [TilesetId, number][] = [
  ['corroded_noir', 0x2a2c30],
  ['bloom_gallery', 0x453882],
  ['white_void', 0xd9d8d6],
];

let renderer: THREE.WebGPURenderer;
const camera = new THREE.OrthographicCamera(-VIEW / 2, VIEW / 2, VIEW / 2, -VIEW / 2, 0.1, 20);
camera.position.set(0, 10, 0);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);

beforeAll(async () => {
  renderer = new THREE.WebGPURenderer({ forceWebGL: true });
  await renderer.init();
  renderer.toneMapping = LOOK.toneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
});
afterAll(() => renderer.dispose());

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Luminance of every pixel of a floor with the traces on it. */
async function look(floor: readonly [TilesetId, number], kinds: readonly TraceKind[], seed = 5) {
  const batch = new DecalBatch(32, false, 'test', TELEGRAPH.color, TELEGRAPH.stripe);
  const scene = new THREE.Scene();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicNodeMaterial(),
  );
  ground.material.color.setHex(floor[1]);
  scene.add(ground, batch.mesh);
  const paint = tracePaint(floor[0]);
  batch.begin();
  for (const kind of kinds) {
    const { shape, half, part, alpha, form } = TRACE_LOOKS[kind];
    const [sx, sz] = half;
    batch.push({
      ...decalSpec(),
      y: 0.018,
      shape,
      sx,
      sz,
      color: paint[part],
      alpha,
      fill: 1,
      arc: seed,
      sides: sx,
      inner: form,
    });
  }
  batch.end();
  const target = new THREE.RenderTarget(SIDE, SIDE, { type: THREE.UnsignedByteType });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  renderer.setRenderTarget(target);
  await renderer.renderAsync(scene, camera);
  const px = (await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIDE, SIDE)) as Uint8Array;
  renderer.setRenderTarget(null);
  target.dispose();
  batch.dispose();
  ground.geometry.dispose();
  ground.material.dispose();
  return Array.from({ length: SIDE * SIDE }, (_, i) => {
    const at = (k: number) => lin((px[i * 4 + k] ?? 0) / 255);
    return 0.2126 * at(0) + 0.7152 * at(1) + 0.0722 * at(2);
  });
}

describe.each(FLOORS)('on %s', (...floor) => {
  // Scenario: After a fight
  test.each(KINDS)('%s can be seen and leaves most of the floor open', async (kind) => {
    const bare = await look(floor, []);
    const marked = await look(floor, [kind]);
    const [sx, sz] = TRACE_LOOKS[kind].half;
    const area = (4 * sx * sz * SIDE * SIDE) / VIEW ** 2;
    const seen = marked.filter((v, i) => contrast(v, bare[i] ?? 0) > 1.25).length;
    expect(seen).toBeGreaterThan(20);
    // Paint and floor stay visible between the pieces. Only an explosion blackens a place.
    if (kind !== 'burn' && kind !== 'scorch') expect(seen / area).toBeLessThan(0.45);
    // Nothing shines: a drop is brighter than any trace.
    const brightest = Math.max(...marked.filter((v, i) => Math.abs(v - (bare[i] ?? 0)) > 0.01));
    expect(brightest).toBeLessThan(Math.max(0.35, (bare[0] ?? 0) * 1.02));
  });
});

test.each(['burn', 'scorch', 'crack'] as const)(
  '%s lets the paint of the fight show through',
  async (kind) => {
    const paint = ['corroded_noir', 0xc4122e] as const;
    const bare = await look(paint, []);
    const marked = await look(paint, [kind]);
    const half = (TRACE_LOOKS[kind].half[0] * SIDE) / VIEW;
    const kept = marked
      .map((v, i) => v / (bare[i] ?? 1))
      .filter((_, i) => Math.hypot((i % SIDE) - SIDE / 2, Math.floor(i / SIDE) - SIDE / 2) < half * 0.9)
      .sort((a, b) => a - b);
    // Half of the place keeps more than half of its brightness, and nowhere is the paint gone.
    expect(kept[Math.floor(kept.length / 2)]).toBeGreaterThan(0.5);
    expect(kept[Math.floor(kept.length / 20)]).toBeGreaterThan(0.1);
  },
);

test('every kind has a form of its own, and two of a kind are not alike', async () => {
  const [noir] = FLOORS;
  if (!noir) throw new Error('no floor');
  const bare = await look(noir, []);
  const drawn = new Set<string>();
  const mask = (v: number[]) => v.map((x, i) => (contrast(x, bare[i] ?? 0) > 1.15 ? 1 : 0)).join('');
  for (const kind of KINDS) for (const seed of [3, 4]) drawn.add(mask(await look(noir, [kind], seed)));
  expect(drawn.size).toBe(KINDS.length * 2);
});

test('they lie still', async () => {
  const [noir] = FLOORS;
  if (!noir) throw new Error('no floor');
  viewTime.value = 0;
  const before = await look(noir, KINDS);
  viewTime.value = 2.3;
  expect(await look(noir, KINDS)).toEqual(before);
  viewTime.value = 0;
});
