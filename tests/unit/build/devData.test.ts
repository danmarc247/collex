import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, type Plugin, type ResolvedConfig } from 'vite';
import { afterEach, expect, test, vi } from 'vitest';
import { devDataPlugin } from '../../../scripts/vite-devdata.mjs';

const GAME_FILES = ['favicon.svg', 'assets/props/test.glb', 'story/collex.json'] as const;
const BLOCKED_FILES = ['dev/devdata.json', 'assets/project.json'] as const;

type HookFn<H> = H extends (...args: infer A) => infer R
  ? (...args: A) => R
  : H extends { handler: (...args: infer A) => infer R }
    ? (...args: A) => R
    : never;

function unwrapHook<H>(hook: H, name: string): HookFn<H> {
  const fn =
    typeof hook === 'function'
      ? hook
      : hook && typeof hook === 'object' && 'handler' in hook
        ? hook.handler
        : undefined;
  if (typeof fn !== 'function') throw new Error(`devDataPlugin missing ${name} hook`);
  return fn as HookFn<H>;
}

function writeFixture(file: string, content: string): void {
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, content);
}

function seedPublicDir(root: string): void {
  for (const path of [...GAME_FILES, ...BLOCKED_FILES]) {
    writeFixture(join(root, 'public', path), 'original');
  }
}

function makeResolvedConfig(options: {
  command?: 'build' | 'serve';
  root: string;
  outDir: string;
  publicDir?: string | false;
  write?: boolean;
}): ResolvedConfig {
  return {
    command: options.command ?? 'build',
    root: options.root,
    publicDir: options.publicDir ?? join(options.root, 'public'),
    build: { outDir: options.outDir, write: options.write ?? true },
  } as unknown as ResolvedConfig;
}

async function runBuildHooks(
  plugin: Plugin,
  resolved: ResolvedConfig,
  renderOptions: { dir?: string } = {},
): Promise<{
  configResult: unknown;
  emitFile: ReturnType<typeof vi.fn>;
}> {
  const configHook = unwrapHook(plugin.config, 'config');
  const configResolvedHook = unwrapHook(plugin.configResolved, 'configResolved');
  const buildStartHook = unwrapHook(plugin.buildStart, 'buildStart');
  const renderStartHook = unwrapHook(plugin.renderStart, 'renderStart');

  const configResult = await configHook.call(
    {} as never,
    {},
    { command: resolved.command, mode: 'production' },
  );
  await configResolvedHook.call({} as never, resolved);

  const emitFile = vi.fn();
  await buildStartHook.call({ emitFile } as unknown as ThisParameterType<typeof buildStartHook>, {} as never);
  await renderStartHook.call({} as never, renderOptions as never, {} as never);

  return { configResult, emitFile };
}

afterEach(() => vi.unstubAllEnvs());

test('vite build with DEVDATA_SNAPSHOT=1 emits snapshot, filters public dev/editor files, and cleans stale output', async () => {
  vi.stubEnv('DEVDATA_SNAPSHOT', '1');
  const root = mkdtempSync(join(tmpdir(), 'collex-build-'));
  const outDir = join(root, 'artifacts/game');
  const collect = vi.fn(async () => ({ generatedAt: 'fresh' }));
  try {
    writeFileSync(join(root, 'index.html'), '<title>Collex</title>');
    seedPublicDir(root);
    // Pre-seed stale output to verify Vite's emptyOutDir: true cleans it before renderStart runs.
    writeFixture(join(outDir, 'dev/devdata.json'), JSON.stringify({ generatedAt: 'stale' }));
    writeFixture(join(outDir, 'assets/project.json'), 'stale');

    await build({
      root,
      configFile: false,
      logLevel: 'silent',
      plugins: [devDataPlugin(collect)],
      build: { outDir, emptyOutDir: true },
    });

    for (const path of GAME_FILES) expect(readFileSync(join(outDir, path), 'utf8')).toBe('original');
    expect(readFileSync(join(root, 'public/dev/devdata.json'), 'utf8')).toBe('original');
    expect(collect).toHaveBeenCalledOnce();
    expect(JSON.parse(readFileSync(join(outDir, 'dev/devdata.json'), 'utf8'))).toEqual({
      generatedAt: 'fresh',
    });
    expect(existsSync(join(outDir, 'assets/project.json'))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('vite build rejects stale snapshot output when emptyOutDir is disabled', async () => {
  vi.stubEnv('DEVDATA_SNAPSHOT', undefined);
  const root = mkdtempSync(join(tmpdir(), 'collex-rebuild-'));
  const snapshot = join(root, 'dist/dev/devdata.json');
  const collect = vi.fn(async () => ({ generatedAt: 'private' }));
  try {
    writeFileSync(join(root, 'index.html'), '<title>Collex</title>');
    writeFixture(snapshot, JSON.stringify({ generatedAt: 'private' }));

    await expect(
      build({
        root,
        configFile: false,
        logLevel: 'silent',
        plugins: [devDataPlugin(collect)],
        build: { emptyOutDir: false },
      }),
    ).rejects.toThrow(/Clean stale build output/);
    expect(collect).not.toHaveBeenCalled();
    expect(existsSync(snapshot)).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test.each(['0', undefined, 'true', '1'])(
  'plugin hooks isolate developer data with DEVDATA_SNAPSHOT=%s',
  async (flag) => {
    vi.stubEnv('DEVDATA_SNAPSHOT', flag);
    const root = mkdtempSync(join(tmpdir(), 'collex-hooks-'));
    const outDir = join(root, 'artifacts/game');
    const collect = vi.fn(async () => ({ generatedAt: 'fresh' }));
    try {
      seedPublicDir(root);
      mkdirSync(outDir, { recursive: true });

      const { configResult, emitFile } = await runBuildHooks(
        devDataPlugin(collect),
        makeResolvedConfig({ root, outDir }),
        { dir: outDir },
      );

      expect(configResult).toEqual({
        build: { copyPublicDir: false },
        define: { 'import.meta.env.COLLEX_DEV_SNAPSHOT': JSON.stringify(flag === '1') },
      });
      for (const path of GAME_FILES) expect(readFileSync(join(outDir, path), 'utf8')).toBe('original');
      expect(readFileSync(join(root, 'public/dev/devdata.json'), 'utf8')).toBe('original');
      expect(existsSync(join(outDir, 'dev/devdata.json'))).toBe(false);
      expect(existsSync(join(outDir, 'assets/project.json'))).toBe(false);

      if (flag === '1') {
        expect(collect).toHaveBeenCalledOnce();
        expect(emitFile).toHaveBeenCalledOnce();
        expect(emitFile).toHaveBeenCalledWith({
          type: 'asset',
          fileName: 'dev/devdata.json',
          source: JSON.stringify({ generatedAt: 'fresh' }),
        });
      } else {
        expect(collect).not.toHaveBeenCalled();
        expect(emitFile).not.toHaveBeenCalled();
      }
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  },
);

test.each([
  ['dev/devdata.json', /Clean stale build output before packaging: dev/],
  ['assets/project.json', /Clean stale build output before packaging: assets\/project\.json/],
])('renderStart rejects stale %s in outDir when output cleanup is skipped', async (staleFile, pattern) => {
  vi.stubEnv('DEVDATA_SNAPSHOT', undefined);
  const root = mkdtempSync(join(tmpdir(), 'collex-stale-'));
  const outDir = join(root, 'dist');
  const collect = vi.fn(async () => ({ generatedAt: 'private' }));
  try {
    writeFixture(join(outDir, staleFile), 'stale');

    await expect(
      runBuildHooks(devDataPlugin(collect), makeResolvedConfig({ root, outDir: 'dist' })),
    ).rejects.toThrow(pattern);
    expect(collect).not.toHaveBeenCalled();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('plugin hooks are no-ops during serve or non-writing builds', async () => {
  vi.stubEnv('DEVDATA_SNAPSHOT', '1');
  const root = mkdtempSync(join(tmpdir(), 'collex-noop-'));
  const outDir = join(root, 'dist');
  const collect = vi.fn(async () => ({ generatedAt: 'fresh' }));
  try {
    seedPublicDir(root);
    writeFixture(join(outDir, 'dev/devdata.json'), 'stale');

    const serve = await runBuildHooks(
      devDataPlugin(collect),
      makeResolvedConfig({ command: 'serve', root, outDir }),
      { dir: outDir },
    );
    expect(collect).not.toHaveBeenCalled();
    expect(serve.emitFile).not.toHaveBeenCalled();
    expect(existsSync(join(outDir, 'favicon.svg'))).toBe(false);

    const dryBuild = await runBuildHooks(
      devDataPlugin(collect),
      makeResolvedConfig({ command: 'build', root, outDir, write: false }),
      { dir: outDir },
    );
    expect(collect).toHaveBeenCalledOnce();
    expect(dryBuild.emitFile).toHaveBeenCalledOnce();
    expect(existsSync(join(outDir, 'favicon.svg'))).toBe(false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a linked assets folder becomes real files, so later build steps cannot write into its source', async () => {
  const root = mkdtempSync(join(tmpdir(), 'collex-linked-'));
  const outDir = join(root, 'dist');
  const source = join(root, 'elsewhere');
  try {
    writeFixture(join(source, 'body.glb'), 'source');
    mkdirSync(join(root, 'public'), { recursive: true });
    symlinkSync(source, join(root, 'public/assets'));

    await runBuildHooks(devDataPlugin(), makeResolvedConfig({ root, outDir }), { dir: outDir });
    expect(lstatSync(join(outDir, 'assets')).isSymbolicLink()).toBe(false);
    writeFileSync(join(outDir, 'assets/body.glb'), 'packed');
    expect(readFileSync(join(source, 'body.glb'), 'utf8')).toBe('source');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
