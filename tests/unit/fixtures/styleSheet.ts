import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '../../..');
const LOCAL_IMPORT = /^@import "(\.[^"]+)";$/gm;

/**
 * Text of a style sheet, given by its path from the repository root, with its local `@import` lines
 * replaced by the imported files. A sheet that was split is only a list of imports.
 */
export function readStyleSheet(file: string): string {
  const text = readFileSync(join(ROOT, file), 'utf8');
  return text.replace(LOCAL_IMPORT, (_line, part: string) => readStyleSheet(join(dirname(file), part)));
}
