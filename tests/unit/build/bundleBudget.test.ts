import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

/**
 * The JavaScript a first visit downloads before any game code can run: the entry chunk and
 * everything it imports statically. Raise the budget only with a reason in the commit.
 */
const BUDGET_GZIP_BYTES = 960_000;

interface BundleChunk {
  fileName: string;
  isEntry: boolean;
  imports: string[];
  dynamicImports: string[];
  moduleIds: string[];
  gzipBytes: number;
}

async function loadBundleChunks(): Promise<BundleChunk[]> {
  const manifestPath = process.env.COLLEX_BUNDLE_MANIFEST;
  if (manifestPath && existsSync(manifestPath)) {
    const parsed = JSON.parse(readFileSync(manifestPath, 'utf8')) as
      | { chunks?: BundleChunk[] }
      | BundleChunk[];
    const chunks = Array.isArray(parsed) ? parsed : parsed.chunks;
    if (!Array.isArray(chunks)) {
      throw new Error(`Invalid bundle manifest at ${manifestPath}: expected chunks array`);
    }
    return chunks;
  }

  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  let result: Awaited<ReturnType<typeof build>>;
  try {
    result = await build({ mode: 'production', logLevel: 'silent', build: { write: false } });
  } finally {
    process.env.NODE_ENV = env;
  }
  const output = (Array.isArray(result) ? result : [result as Rolldown.RolldownOutput]).flatMap(
    (r) => r.output,
  );
  return output.flatMap((o) =>
    o.type === 'chunk'
      ? [
          {
            fileName: o.fileName,
            isEntry: o.isEntry,
            imports: o.imports,
            dynamicImports: o.dynamicImports,
            moduleIds: o.moduleIds,
            gzipBytes: gzipSync(o.code).byteLength,
          },
        ]
      : [],
  );
}

describe('boot bundle', () => {
  it('stays within the size budget and leaves the debug Inspector and console out', async () => {
    const chunks = new Map((await loadBundleChunks()).map((chunk) => [chunk.fileName, chunk] as const));
    const boot = new Set([...chunks.values()].filter((c) => c.isEntry).map((c) => c.fileName));
    for (const name of boot) for (const dep of chunks.get(name)?.imports ?? []) boot.add(dep);

    let gzip = 0;
    const modules: string[] = [];
    for (const name of boot) {
      const chunk = chunks.get(name);
      if (!chunk) continue;
      gzip += chunk.gzipBytes;
      modules.push(...chunk.moduleIds);
    }
    expect(modules.length).toBeGreaterThan(0);
    expect(modules.filter((id) => id.includes('/examples/jsm/inspector/'))).toEqual([]);
    expect(
      modules.filter((id) => /\/(?:tsl-textures\/|GLTFLoader\.js$|meshopt_decoder\.module\.js$)/.test(id)),
    ).toEqual([]);
    expect(modules.filter((id) => id.endsWith('/hud/debug/console.ts'))).toEqual([]);
    expect(modules.filter((id) => id.includes('/node_modules/d3-'))).toEqual([]);
    expect(
      modules.filter((id) => /\/node_modules\/(three-mesh-bvh|three\.quarks|quarks\.core)\//.test(id)),
    ).toEqual([]);
    expect(modules.filter((id) => id.includes('/character/rigViewport/'))).toEqual([]);
    expect(gzip).toBeLessThanOrEqual(BUDGET_GZIP_BYTES);

    // Check built edges too. A static catalog import in a lazy view would bypass the boot check.
    const sectorChunks = [...chunks.values()].filter((c) =>
      c.moduleIds.some((id) => /\/game\/sectors\/sector[1-5]\.ts$/.test(id)),
    );
    expect(sectorChunks).toHaveLength(5);
    const asyncTargets = new Set([...chunks.values()].flatMap((c) => c.dynamicImports));
    const gameplay = new Set(boot);
    for (const chunk of chunks.values()) {
      if (chunk.moduleIds.some((id) => /\/game\/view\/level\/(index|placeFiles)\.ts$/.test(id)))
        gameplay.add(chunk.fileName);
    }
    for (const name of gameplay) for (const dep of chunks.get(name)?.imports ?? []) gameplay.add(dep);
    for (const chunk of sectorChunks) {
      expect(asyncTargets.has(chunk.fileName), chunk.fileName).toBe(true);
      expect(gameplay.has(chunk.fileName), chunk.fileName).toBe(false);
    }
  }, 120_000);
});

it('keeps gameplay registration out of the production generation worker', async () => {
  if (!process.env.COLLEX_BUNDLE_MANIFEST) return;
  const { readdirSync } = await import('node:fs');
  const files = readdirSync('dist/assets').filter((name) => /^levelGen\.worker-.*\.js$/.test(name));
  expect(files).toHaveLength(1);
  expect(gzipSync(readFileSync(`dist/assets/${files[0]}`)).byteLength).toBeLessThan(85000);
});
