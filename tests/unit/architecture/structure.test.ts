/** Structural promises of openspec/specs/architecture-modularity-and-lifecycle. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { countLines } from '../../../scripts/file-size-check';

const ROOT = resolve(import.meta.dirname, '../../..');
const read = (file: string) => readFileSync(join(ROOT, file), 'utf8');

test('Size of the entry: flow.ts has fewer than 500 lines', () => {
  expect(countLines(read('src/sim/systems/flow.ts'))).toBeLessThan(500);
});

test('Exceptions are listed: each import that bypasses an index.ts, with its file and line', () => {
  const root = mkdtempSync(join(tmpdir(), 'collex-deep-'));
  try {
    for (const [file, text] of Object.entries({
      'sim/items/index.ts': 'export {};\n',
      'sim/items/roll.ts': 'export const roll = 1;\n',
      'game/view/panel.ts': "// a comment\nimport { roll } from '../../sim/items/roll';\n",
      'game/view/clean.ts': "import '../../sim/items';\n",
    })) {
      const path = join(root, 'src', file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
    const script = join(ROOT, 'scripts/arch-report.mjs');
    const report = execFileSync(process.execPath, [script, root], { encoding: 'utf8' });
    const deep = report.split('## Deep imports that bypass an index.ts')[1]?.split('## Third-party')[0];
    expect(deep?.trim()).toBe('- `src/game/view/panel.ts:2` -> `src/sim/items/roll.ts`');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Duplicate assets: no two files in public/assets have the same content', () => {
  const assets = join(ROOT, 'public/assets');
  const byHash = new Map<string, string[]>();
  for (const entry of readdirSync(assets, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
    byHash.set(hash, [...(byHash.get(hash) ?? []), relative(assets, file)]);
  }
  expect(byHash.size).toBeGreaterThan(0);
  expect([...byHash.values()].filter((files) => files.length > 1)).toEqual([]);
});

// That all four pass is what the run of the unit suite shows; this keeps them from being removed.
test('Tests exist and pass: each core module has a unit test file of its own', () => {
  for (const file of [
    'sim/projectiles.test.ts',
    'sim/debugSandbox.test.ts',
    'audio/musicPlayer.test.ts',
    'level/hubs45.test.ts',
  ])
    expect(existsSync(join(ROOT, 'tests/unit', file)), file).toBe(true);
});
