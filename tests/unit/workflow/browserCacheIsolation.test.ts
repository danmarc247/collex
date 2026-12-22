import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import browserConfig from '../../../vitest.browser.config';

/**
 * Worktrees link the shared folder's node_modules. A browser test cache inside it is re-bundled by
 * every other worktree's run, so a file half way through loads two copies of three ("Multiple
 * instances of Three.js", TSL `If()` without a stack, black read-backs).
 */
test('browser tests bundle their dependencies outside the shared node_modules', () => {
  const root = process.cwd();
  const cacheDir = browserConfig.cacheDir;
  expect(cacheDir, 'vitest.browser.config.ts sets cacheDir').toBeTypeOf('string');
  const dir = resolve(root, cacheDir as string);
  expect(dir.startsWith(`${root}/`)).toBe(true);
  expect(dir.split(/[\\/]/)).not.toContain('node_modules');
  expect(dir.startsWith(`${realpathSync(resolve(root, 'node_modules'))}/`)).toBe(false);
});
