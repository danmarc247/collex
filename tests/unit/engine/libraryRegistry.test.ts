import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LOADED_LIBRARIES } from '../../../src/engine/libraryRegistry';

const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8')) as {
  dependencies: Record<string, string>;
};

test('Library Lab represents every pinned runtime package and links to real adapters', () => {
  const packages = new Map<string, string>();
  for (const lib of LOADED_LIBRARIES) {
    for (const file of lib.module.split(', ')) expect(existsSync(file.replace(/\*\*$/, '')), file).toBe(true);
    for (const [name, version] of Object.entries(lib.packages ?? { [lib.pkg]: lib.version })) {
      expect(packages.has(name), name).toBe(false);
      packages.set(name, version);
    }
  }
  expect(Object.fromEntries(packages)).toEqual(dependencies);
});

test('the README runtime table lists the installed package names and exact versions', () => {
  const table =
    readFileSync('README.md', 'utf8')
      .split('### Exhaustive Loaded Runtime Libraries')[1]
      ?.split('\n### ')[0] ?? '';
  const rows = [...table.matchAll(/^\| [^|]+ \| `([^`]+)` \| `([^`]+)` \|/gm)];
  expect(Object.fromEntries(rows.map(([, name, version]) => [name, version]))).toEqual(dependencies);
  expect(rows).toHaveLength(Object.keys(dependencies).length);
});
