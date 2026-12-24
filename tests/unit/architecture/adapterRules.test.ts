import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

test('dependency-cruiser rejects direct library imports and accepts their adapters', () => {
  const root = resolve(import.meta.dirname, '../../..');
  const cwd = mkdtempSync(join(tmpdir(), 'collex-adapters-'));
  const fixtures = {
    animejs: null,
    'three/src/Three.WebGPU.js': null,
    'three/src/renderers/webgpu/WebGPURenderer.js': null,
    'd3-scale': 'game/hud/character/d3Adapter',
    gsap: 'engine/motion',
    inkjs: 'game/story/index',
    tone: 'engine/audio/boot',
    zzfx: 'engine/audio/boot',
    xstate: 'game/flow',
    'three/webgpu': 'game/view/actors/test',
    'zustand/vanilla': 'game/hud/index',
  };
  try {
    symlinkSync(join(root, 'node_modules'), join(cwd, 'node_modules'), 'junction');
    writeFileSync(
      join(cwd, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { moduleResolution: 'bundler' } }),
    );
    const files = new Map<string, string>();
    for (const [pkg, adapter] of Object.entries(fixtures)) {
      const line = `import '${pkg}';\n`;
      if (adapter) files.set(adapter, (files.get(adapter) ?? '') + line);
      files.set('game/rogue', (files.get('game/rogue') ?? '') + line);
    }
    files.set('shared/usage', 'export function markUsed() {}');
    files.set('sim/core/usage', "export { markUsed } from '../../shared/usage';");
    files.set('sim/valid', "import { markUsed } from './core/usage'; markUsed();");
    files.set('sim/rogue', "import '../shared/usage';");
    files.set('engine/valid', "import 'three/tsl'; import 'three/addons/loaders/GLTFLoader.js';");
    for (const [file, source] of files) {
      const path = join(cwd, 'src', `${file}.ts`);
      mkdirSync(resolve(path, '..'), { recursive: true });
      writeFileSync(path, source);
    }
    const result = spawnSync(
      process.execPath,
      [
        join(root, 'node_modules/dependency-cruiser/bin/dependency-cruiser.mjs'),
        'src',
        '--config',
        join(root, '.dependency-cruiser.cjs'),
        '--output-type',
        'json',
      ],
      { cwd, encoding: 'utf8' },
    );
    expect(result.error).toBeUndefined();
    expect(result.stdout, result.stderr).not.toBe('');
    const { summary } = JSON.parse(result.stdout);
    const violations = summary.violations;
    expect(violations.map((v: { rule: { name: string } }) => v.rule.name).sort()).toEqual(
      [
        'adapter-animejs',
        'adapter-d3',
        'adapter-gsap',
        'adapter-inkjs',
        'adapter-three-webgpu',
        'no-webgl-legacy-three-root',
        'no-webgl-legacy-three-root',
        'adapter-tone',
        'adapter-xstate',
        'adapter-zzfx',
        'adapter-zustand',
        'sim-usage-write-only',
      ].sort(),
    );
    for (const v of violations) {
      expect(v.from).toBe(v.rule.name === 'sim-usage-write-only' ? 'src/sim/rogue.ts' : 'src/game/rogue.ts');
      expect(v.rule.severity).toBe('error');
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
