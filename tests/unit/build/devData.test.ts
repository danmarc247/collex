import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { afterEach, expect, test, vi } from 'vitest';
import { devDataPlugin } from '../../../scripts/vite-devdata.mjs';

afterEach(() => vi.unstubAllEnvs());

test.each(['0', undefined, 'true', '1'])(
  'build isolates developer data with DEVDATA_SNAPSHOT=%s',
  async (flag) => {
    vi.stubEnv('DEVDATA_SNAPSHOT', flag);
    const root = mkdtempSync(join(tmpdir(), 'collex-build-'));
    const outDir = join(root, 'artifacts/game');
    const collect = vi.fn(async () => ({ generatedAt: 'fresh' }));
    try {
      writeFileSync(join(root, 'index.html'), '<title>Collex</title>');
      const game = ['favicon.svg', 'assets/props/test.glb', 'story/collex.json'];
      for (const path of [...game, 'dev/devdata.json', 'assets/project.json']) {
        const file = join(root, 'public', path);
        mkdirSync(join(file, '..'), { recursive: true });
        writeFileSync(file, 'original');
      }
      await build({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [devDataPlugin(collect)],
        build: { outDir },
      });
      for (const path of game) expect(readFileSync(join(outDir, path), 'utf8')).toBe('original');
      expect(readFileSync(join(root, 'public/dev/devdata.json'), 'utf8')).toBe('original');
      const snapshot = join(outDir, 'dev/devdata.json');
      if (flag === '1') {
        expect(collect).toHaveBeenCalledOnce();
        expect(JSON.parse(readFileSync(snapshot, 'utf8'))).toEqual({ generatedAt: 'fresh' });
      } else {
        expect(existsSync(snapshot)).toBe(false);
        expect(collect).not.toHaveBeenCalled();
      }
      expect(existsSync(join(outDir, 'assets/project.json'))).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test('a release rebuild removes the previous internal snapshot or fails if output cleanup is disabled', async () => {
  const root = mkdtempSync(join(tmpdir(), 'collex-rebuild-'));
  const buildGame = (emptyOutDir: boolean) =>
    build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [devDataPlugin(async () => ({ generatedAt: 'private' }))],
      build: { emptyOutDir },
    });
  const snapshot = join(root, 'dist/dev/devdata.json');
  try {
    writeFileSync(join(root, 'index.html'), '<title>Collex</title>');
    vi.stubEnv('DEVDATA_SNAPSHOT', '1');
    await buildGame(true);
    expect(existsSync(snapshot)).toBe(true);
    vi.stubEnv('DEVDATA_SNAPSHOT', undefined);
    await expect(buildGame(false)).rejects.toThrow(/Clean stale build output/);
    await buildGame(true);
    expect(existsSync(snapshot)).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
