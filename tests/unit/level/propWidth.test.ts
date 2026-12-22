import { join, resolve } from 'node:path';
import { type mat4, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { describe, expect, test } from 'vitest';
import { propSpecsFor } from '../../../src/game/view/level/props/tilesetProps';
import { TILESET_IDS, TILESETS } from '../../../src/game/view/level/tilesets';
import { PROP_RULES } from '../../../src/sim/level/tuning';

/** A solid prop blocks one cell of 1.07 m, so what is drawn may not reach much further than that. */
const MAX_WIDTH = 1.4;
/** Single machines that read wrongly when smaller. They reach at most 0.3 m over each edge. */
const MAX_WIDTH_EXCEPTION = 1.7;
const EXCEPTIONS: Readonly<Record<string, string>> = {
  ph_b6_tool_cart: 'cart with a handle that sticks out',
  ph_security_light: 'lamp on an arm, the arm sticks out',
  ph_b3_industrial_storage_cart: 'cart with a handle that sticks out',
  ph_vintage_spacecraft_instrument: 'console, narrower would be too low to read as one',
  ph_b6_industrial_pastic_container: 'lying canister, long on one side only',
  ph_b5_old_military_compressor: 'thin machine, long on one side only',
};

const PROPS_DIR = resolve(import.meta.dirname, '../../../public/assets/props');

const at = (m: mat4, i: number): number => m[i] ?? 0;

function widen(lo: number[], hi: number[], m: mat4, [x, y, z]: number[]): void {
  for (let r = 0; r < 3; r++) {
    const v = at(m, r) * (x ?? 0) + at(m, 4 + r) * (y ?? 0) + at(m, 8 + r) * (z ?? 0) + at(m, 12 + r);
    lo[r] = Math.min(lo[r] ?? v, v);
    hi[r] = Math.max(hi[r] ?? v, v);
  }
}

async function sizeInFile(io: NodeIO, model: string): Promise<[number, number, number]> {
  const lo: number[] = [];
  const hi: number[] = [];
  const doc = await io.read(join(PROPS_DIR, `${model}.glb`));
  for (const node of doc.getRoot().listNodes()) {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const points = prim.getAttribute('POSITION');
      for (let i = 0; points && i < points.getCount(); i++) {
        widen(lo, hi, node.getWorldMatrix(), points.getElement(i, []));
      }
    }
  }
  const side = (r: number) => (hi[r] ?? 0) - (lo[r] ?? 0);
  return [side(0), side(1), side(2)];
}

describe('width of solid props', () => {
  test('every solid prop of every place fits its cell', async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    const sizes = new Map<string, [number, number, number]>();
    const tooWide: string[] = [];
    const usedExceptions = new Set<string>();
    for (const id of TILESET_IDS) {
      for (const [kind, model, height] of propSpecsFor(TILESETS[id])) {
        if (!PROP_RULES[kind].solid) continue;
        const [x, y, z] = sizes.get(model) ?? (await sizeInFile(io, model));
        sizes.set(model, [x, y, z]);
        const width = (Math.max(x, z) * height) / Math.max(y, 0.1);
        if (width <= MAX_WIDTH) continue;
        if (model in EXCEPTIONS) usedExceptions.add(model);
        if (width > (model in EXCEPTIONS ? MAX_WIDTH_EXCEPTION : MAX_WIDTH))
          tooWide.push(`${id}.${kind} ${model}: ${width.toFixed(2)} m`);
      }
    }
    expect(sizes.size).toBeGreaterThan(30);
    expect(tooWide).toEqual([]);
    expect([...usedExceptions].sort(), 'no exception without a use').toEqual(Object.keys(EXCEPTIONS).sort());
  }, 60_000);
});
