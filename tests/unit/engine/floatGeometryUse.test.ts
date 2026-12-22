import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

const SRC = resolve(import.meta.dirname, '../../../src');
/** Copies of a loaded mesh's geometry. A `template` has been converted when it was made. */
const COPY = /(?<!template)\.geometry\.(?:toNonIndexed|clone)\(\)/;

/** Statements that copy a loaded geometry in order to change it, without converting it to floats. */
function unprotected(source: string): string[] {
  if (!/\bnew GLTFLoader\b/.test(source)) return [];
  return source
    .split(';')
    .filter((statement) => COPY.test(statement) && !statement.includes('floatGeometry('))
    .map((statement) => statement.trim());
}

test('the check sees a copy that is not converted', () => {
  const loader = 'const l = new GLTFLoader();\n';
  expect(unprotected(`${loader}const part = mesh.geometry.clone();`)).toHaveLength(1);
  expect(unprotected(`${loader}const part = floatGeometry(\n  mesh.geometry.clone(),\n);`)).toEqual([]);
});

test('every module that loads models converts a geometry to floats before it changes it', () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  const found = files.flatMap((file) =>
    unprotected(readFileSync(join(SRC, file), 'utf8')).map((statement) => `${file}: ${statement}`),
  );
  expect(files.length).toBeGreaterThan(100);
  expect(found).toEqual([]);
});
