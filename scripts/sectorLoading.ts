/** Run with node scripts/sectorLoading.ts. Inspect Vite's production chunks without writing dist/. */
import { strict as assert } from 'node:assert';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import type { Rolldown } from 'vite';

type Chunk = Pick<Rolldown.OutputChunk, 'fileName' | 'imports' | 'moduleIds' | 'code' | 'isEntry'>;

const sectorSource = /\/src\/game\/sectors\/sector([1-5])\.ts$/;
const rosterSource = /\/src\/sim\/enemies\/act([2-5])\w+Roster\/enemyKinds\.ts$/;

/** Count an imported chunk only once, including in the presence of cyclic chunk imports. */
export function inspectSectorChunks(chunks: readonly Chunk[]) {
  const byName = new Map(chunks.map((c) => [c.fileName, c]));
  const closure = (roots: Chunk[]) => {
    const seen = new Set<Chunk>();
    function visit(c: Chunk) {
      if (seen.has(c)) return;
      seen.add(c);
      for (const name of c.imports) {
        const dependency = byName.get(name);
        if (dependency) visit(dependency);
      }
    }
    for (const chunk of roots) visit(chunk);
    return seen;
  };
  const entry = closure(chunks.filter((c) => c.isEntry));
  assert(entry.size > 0, 'No production entry');
  const sectorChunks = new Map<string, Chunk>();
  const owners = new Map<Chunk, Set<string>>();
  const rosters = new Map<string, Chunk>();
  for (const chunk of chunks) {
    for (const name of chunk.moduleIds) {
      const file = name.replaceAll('\\', '/');
      const sector = sectorSource.exec(file)?.[1];
      const roster = rosterSource.exec(file)?.[1];
      const id = sector ?? roster;
      if (!id) continue;
      assert(!entry.has(chunk), `Sector ${id} in startup chunk ${chunk.fileName}`);
      if (sector) sectorChunks.set(id, chunk);
      if (roster) rosters.set(id, chunk);
      if (!owners.has(chunk)) owners.set(chunk, new Set());
      owners.get(chunk)?.add(id);
    }
  }
  const bytes = (graph: Set<Chunk>) =>
    [...graph].reduce((sum, chunk) => sum + gzipSync(chunk.code).byteLength, 0);
  const sectorGzip: Record<string, number> = {};
  for (const id of ['1', '2', '3', '4', '5']) {
    const chunk = sectorChunks.get(id);
    assert(chunk, `Missing sector ${id} entry`);
    const graph = closure([chunk]);
    for (const member of graph) {
      for (const owner of owners.get(member) ?? []) {
        assert.equal(owner, id, `Sector ${id} pulls in sector ${owner} via ${member.fileName}`);
      }
    }
    if (id !== '1') {
      const roster = rosters.get(id);
      assert(roster && graph.has(roster), `Missing deferred roster for sector ${id}`);
    }
    for (const shared of entry) graph.delete(shared);
    sectorGzip[id] = bytes(graph);
  }
  return { entryGzip: bytes(entry), sectorGzip };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { build } = await import('vite');
  const result = await build({ build: { write: false, copyPublicDir: false }, logLevel: 'error' });
  assert('output' in result, 'Expected one production build');
  console.log(inspectSectorChunks(result.output.filter((file) => file.type === 'chunk')));
}
