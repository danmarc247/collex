import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type * as THREE from 'three/webgpu';
import { afterEach, describe, expect, test } from 'vitest';
import { disposeKtx2Loader, getKtx2Loader, initKtx2Support } from '../../../src/engine/assets/ktx2';

const ROOT = resolve(import.meta.dirname, '../../..');
const BASIS_DIR = join(ROOT, 'public', 'basis');
const PROPS_DIR = join(ROOT, 'public', 'assets', 'props');
const KTX2_SCRIPT = join(ROOT, 'scripts', 'assets-ktx2.mjs');

const MAX_PROP_BYTES = 500 * 1024;

// Scenario: KTX2 loader initializes safely and prop GLBs stay validated and slim
describe('KTX2 transcoding pipeline and prop GLB budgets', () => {
  afterEach(() => {
    disposeKtx2Loader();
  });

  test('public/basis/ contains basis_transcoder.js and basis_transcoder.wasm', () => {
    const jsPath = join(BASIS_DIR, 'basis_transcoder.js');
    const wasmPath = join(BASIS_DIR, 'basis_transcoder.wasm');
    expect(existsSync(jsPath), 'basis_transcoder.js missing').toBe(true);
    expect(existsSync(wasmPath), 'basis_transcoder.wasm missing').toBe(true);
    expect(statSync(jsPath).size).toBeGreaterThan(10_000);
    expect(statSync(wasmPath).size).toBeGreaterThan(100_000);
  });

  test('initKtx2Support degrades safely in Node and when renderer lacks support', async () => {
    const emptyRenderer = {} as unknown as THREE.WebGPURenderer;
    await expect(initKtx2Support(emptyRenderer)).resolves.toBe(false);
    expect(getKtx2Loader()).toBeNull();

    const mockWebGpu = {
      isWebGPURenderer: true,
      hasFeature: () => false,
    } as unknown as THREE.WebGPURenderer;
    await expect(initKtx2Support(mockWebGpu)).resolves.toBe(false);
    expect(getKtx2Loader()).toBeNull();

    expect(() => disposeKtx2Loader()).not.toThrow();
  });

  test('scripts/assets-ktx2.mjs --dry-run runs cleanly', () => {
    const output = execFileSync(process.execPath, [KTX2_SCRIPT, '--dry-run', '--limit', '5'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    expect(output).toContain('[dry-run]');
    expect(output).toContain('Dry run complete: 5/');
  });

  test('all public/assets/props/*.glb stay under 500 KB', () => {
    const files = readdirSync(PROPS_DIR)
      .filter((f) => f.endsWith('.glb'))
      .sort();
    expect(files.length).toBeGreaterThan(0);

    const oversized: string[] = [];
    for (const file of files) {
      const size = statSync(join(PROPS_DIR, file)).size;
      if (size > MAX_PROP_BYTES) {
        oversized.push(`${file}: ${(size / 1024).toFixed(1)} KB`);
      }
    }
    expect(oversized, 'oversized prop GLBs > 500 KB').toEqual([]);
  });
});
