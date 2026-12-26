import { closeSync, existsSync, openSync, readSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { disposeKtx2Loader, shouldUseKtx2Textures, toKtx2Path } from '../../../src/engine/assets/ktx2';
import { SURFACES } from '../../../src/engine/assets/manifest';

const ROOT = resolve(import.meta.dirname, '../../..');
const PUBLIC_DIR = join(ROOT, 'public');
const KTX2_MAGIC = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function readMagicBytes(filePath: string): number[] {
  const buf = Buffer.alloc(12);
  const fd = openSync(filePath, 'r');
  try {
    readSync(fd, buf, 0, 12, 0);
  } finally {
    closeSync(fd);
  }
  return [...buf];
}

// Scenario: KTX2 surface textures exist on disk and loadSurface prefers KTX2 with safe WebP fallback
describe('KTX2 surface texture streaming', () => {
  afterEach(() => {
    disposeKtx2Loader();
    vi.unstubAllGlobals();
  });

  test('all SURFACES entries have valid .ktx2 siblings with KTX2 magic header alongside intact .webp files', () => {
    const entries = Object.entries(SURFACES);
    expect(entries.length).toBeGreaterThan(0);

    for (const [id, surface] of entries) {
      const maps = [
        surface.color,
        surface.normal,
        surface.orm,
        ...(surface.emissive ? [surface.emissive] : []),
      ];
      for (const webpRelPath of maps) {
        const webpAbsPath = join(PUBLIC_DIR, webpRelPath);
        expect(existsSync(webpAbsPath), `missing .webp original for ${id}: ${webpRelPath}`).toBe(true);

        const ktx2RelPath = toKtx2Path(webpRelPath);
        expect(ktx2RelPath, `expected .ktx2 path for ${id}: ${webpRelPath}`).not.toBeNull();
        const ktx2AbsPath = join(PUBLIC_DIR, ktx2RelPath as string);
        expect(existsSync(ktx2AbsPath), `missing .ktx2 sibling for ${id}: ${ktx2RelPath}`).toBe(true);
        expect(readMagicBytes(ktx2AbsPath), `invalid KTX2 magic header for ${ktx2RelPath}`).toEqual([
          ...KTX2_MAGIC,
        ]);
      }
    }
  });

  test('toKtx2Path converts .webp paths to .ktx2 and ignores non-webp paths', () => {
    expect(toKtx2Path('assets/textures/concrete_wall_color.webp')).toBe(
      'assets/textures/concrete_wall_color.ktx2',
    );
    expect(toKtx2Path('assets/textures/RUST_NORMAL.WEBP')).toBe('assets/textures/RUST_NORMAL.ktx2');
    expect(toKtx2Path('assets/textures/concrete_wall_color.ktx2')).toBeNull();
    expect(toKtx2Path('assets/textures/concrete_wall_color.png')).toBeNull();
    expect(toKtx2Path('assets/characters/auditor.glb')).toBeNull();
  });

  test('shouldUseKtx2Textures returns false when KTX2Loader is uninitialized or when ?test=1 is active', () => {
    disposeKtx2Loader();
    expect(shouldUseKtx2Textures()).toBe(false);

    vi.stubGlobal('location', { search: '?test=1&seed=7&forceWebGL=1' });
    expect(shouldUseKtx2Textures()).toBe(false);

    vi.stubGlobal('location', { search: '?seed=7' });
    expect(shouldUseKtx2Textures()).toBe(false);
  });
});
