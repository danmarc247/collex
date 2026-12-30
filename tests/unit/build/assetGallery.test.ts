import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { expect, test } from 'vitest';

test('gallery generation includes nested models and measures packaged bytes', () => {
  const root = mkdtempSync(join(tmpdir(), 'collex-gallery-'));
  try {
    for (const dir of ['src', 'public']) symlinkSync(resolve(dir), join(root, dir), 'junction');
    mkdirSync(join(root, 'scripts'));
    const script = 'scripts/build-asset-gallery.mjs';
    copyFileSync(script, join(root, script));
    execFileSync(process.execPath, [script], { cwd: root });
    const output = readFileSync(join(root, 'ASSETS_GALLERY.md'), 'utf8');
    const assets = readdirSync('public/assets', { recursive: true, encoding: 'utf8' }).filter((file) =>
      /\.(glb|webp|webm)$/.test(file),
    );
    const total = assets.reduce((sum, file) => sum + statSync(join('public/assets', file)).size, 0);
    expect(output).toContain(`**${assets.length} files** | **${(total / 1024 ** 2).toFixed(2)} MB**`);
    for (const file of assets.filter((name) => name.endsWith('.glb'))) {
      expect(output).toContain(file.split(sep).slice(1).join('/'));
    }
    expect(output).not.toMatch(/undefined|NaN/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
