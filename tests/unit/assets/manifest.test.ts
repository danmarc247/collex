import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANIMS, CHARACTERS, ENVIRONMENT, PROPS, SURFACES } from '../../../src/engine/assets/manifest';
import { PROP_KINDS } from '../../../src/sim/level/schema';

const root = path.resolve(__dirname, '../../..');
const pub = path.join(root, 'public');
const onDisk = (rel: string) => path.join(pub, rel);

// Keep identical to the prop row of the Content table in GAME.md and scripts/asset-lint.mjs.
const PROP_BUDGET = { tris: 3000, bytes: 2e6 };
const MAX_SIZE_M = 6; // nothing in a prop catalogue is taller or longer than a bus shelter
const MAX_TOTAL_BYTES = 60 * 1024 * 1024;

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

describe('asset manifest: files', () => {
  it('every character and animation file exists with its recorded size', () => {
    for (const c of Object.values(CHARACTERS)) expect(fs.statSync(onDisk(c.file)).size).toBe(c.bytes);
    for (const a of Object.values(ANIMS)) expect(fs.statSync(onDisk(a.file)).size).toBe(a.bytes);
  });

  it('every surface map exists, and recorded bytes add up', () => {
    for (const [id, s] of Object.entries(SURFACES)) {
      const maps = [s.color, s.normal, s.orm, ...(s.height ? [s.height] : [])];
      let sum = 0;
      for (const m of maps) {
        expect(fs.existsSync(onDisk(m)), `${id}: ${m}`).toBe(true);
        sum += fs.statSync(onDisk(m)).size;
      }
      expect(sum, id).toBe(s.bytes);
      expect([1024, 2048], id).toContain(s.size);
    }
  });

  it('every prop file exists with its recorded size', () => {
    for (const [id, p] of Object.entries(PROPS)) {
      expect(fs.existsSync(onDisk(p.file)), id).toBe(true);
      expect(fs.statSync(onDisk(p.file)).size, id).toBe(p.bytes);
    }
  });

  it('the environment map exists and is under 1.5 MB', () => {
    expect(ENVIRONMENT).not.toBeNull();
    if (!ENVIRONMENT) return;
    const size = fs.statSync(onDisk(ENVIRONMENT.file)).size;
    expect(size).toBe(ENVIRONMENT.bytes);
    expect(size).toBeLessThan(1.5e6);
  });
});

describe('asset manifest: prop budgets', () => {
  it('every prop is within triangle, size and file budgets', () => {
    for (const [id, p] of Object.entries(PROPS)) {
      expect(p.triangles, `${id} triangles`).toBeLessThanOrEqual(PROP_BUDGET.tris);
      expect(p.triangles, `${id} triangles`).toBeGreaterThan(0);
      expect(p.bytes, `${id} bytes`).toBeLessThanOrEqual(PROP_BUDGET.bytes);
      for (const axis of ['x', 'y', 'z'] as const) {
        expect(p.size[axis], `${id} size.${axis}`).toBeGreaterThan(0.02);
        expect(p.size[axis], `${id} size.${axis}`).toBeLessThanOrEqual(MAX_SIZE_M);
      }
    }
  });

  it('prop ids and kinds are consistent', () => {
    const kinds = new Set<string>(PROP_KINDS);
    for (const [id, p] of Object.entries(PROPS)) {
      if (p.kind === null) expect(id.startsWith('clutter_'), id).toBe(true);
      else {
        expect(kinds.has(p.kind), `${id}: ${p.kind}`).toBe(true);
        expect(id, id).toBe(p.kind);
      }
    }
  });

  it('reports which prop kinds have a model', () => {
    const have = new Set(Object.values(PROPS).map((p) => p.kind));
    const missing = PROP_KINDS.filter((k) => !have.has(k));
    console.log(`prop kinds without a model: ${missing.join(', ')}`);
    expect(missing.length).toBeLessThan(PROP_KINDS.length);
  });
});

describe('asset size', () => {
  it('total size of public/assets stays under 60 MB', () => {
    const files = walk(path.join(pub, 'assets'));
    const total = files.reduce((sum, f) => sum + fs.statSync(f).size, 0);
    console.log(`public/assets: ${files.length} files, ${(total / 1048576).toFixed(2)} MB`);
    expect(total).toBeLessThan(MAX_TOTAL_BYTES);
  });
});
