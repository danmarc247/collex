import { gzipSync } from 'node:zlib';
import { build, type Rolldown } from 'vite';
import { describe, expect, it } from 'vitest';

/**
 * The JavaScript a first visit downloads before any game code can run: the entry chunk and
 * everything it imports statically. Raise the budget only with a reason in the commit.
 */
const BUDGET_GZIP_BYTES = 960_000;

describe('boot bundle', () => {
  it('stays within the size budget and leaves the debug Inspector and console out', async () => {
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
    const chunks = new Map(output.flatMap((o) => (o.type === 'chunk' ? [[o.fileName, o] as const] : [])));
    const boot = new Set([...chunks.values()].filter((c) => c.isEntry).map((c) => c.fileName));
    for (const name of boot) for (const dep of chunks.get(name)?.imports ?? []) boot.add(dep);

    let gzip = 0;
    const modules: string[] = [];
    for (const name of boot) {
      const chunk = chunks.get(name);
      if (!chunk) continue;
      gzip += gzipSync(chunk.code).byteLength;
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
    expect(gzip).toBeLessThanOrEqual(BUDGET_GZIP_BYTES);
  }, 120_000);
});
