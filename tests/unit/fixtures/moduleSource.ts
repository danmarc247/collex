import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../..');

/**
 * Source text of a module, given by its path from the repository root. A module that was split keeps
 * its old file as a facade and has its parts in a folder of the same name (`foo.ts` and `foo/`); the
 * text then covers both, so tests that search source code do not pass on an empty facade.
 */
export function readModuleSource(file: string): string {
  const path = join(ROOT, file);
  const folder = path.replace(/\.ts$/, '');
  const parts = existsSync(folder)
    ? readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .filter((part) => part.endsWith('.ts'))
        .sort()
        .map((part) => join(folder, part))
    : [];
  return [path, ...parts].map((part) => readFileSync(part, 'utf8')).join('\n');
}
