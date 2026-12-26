// Scenario: Async level generator matches synchronous buildLevel bit-for-bit and falls back cleanly
import { afterEach, describe, expect, it } from 'vitest';
import {
  disposeLevelGenWorker,
  generateLevelAsync,
  pregenerateLevel,
  takePregeneratedLevel,
} from '../../../src/game/game/levelGenAsync';
import { buildLevel, buildLevelSync, hashLevel } from '../../../src/sim/level';
import { ensureBuiltInSectorsRegistered } from '../../../src/sim/sectors/registerBuiltInSectors';

ensureBuiltInSectorsRegistered();

afterEach(() => {
  disposeLevelGenWorker();
});

describe('levelGenAsync', () => {
  it('generateLevelAsync matches synchronous buildLevel bit-for-bit on hub, tenement, and foundry', async () => {
    const cases = [
      { theme: 'hub' as const, seed: 7, depth: 0 },
      { theme: 'tenement' as const, seed: 42, depth: 1 },
      { theme: 'foundry' as const, seed: 99, depth: 2 },
    ];

    for (const { theme, seed, depth } of cases) {
      const syncLevel = buildLevelSync(theme, seed, depth);
      const asyncLevel = await generateLevelAsync(theme, seed, depth);

      expect(hashLevel(asyncLevel)).toBe(hashLevel(syncLevel));
      expect(asyncLevel).toEqual(syncLevel);
    }
  });

  it('pregenerateLevel + takePregeneratedLevel hits exact key once and enforces bounded 3-entry LRU eviction', async () => {
    await pregenerateLevel('hub', 101, 0);
    const expected = buildLevelSync('hub', 101, 0);

    const hit = takePregeneratedLevel('hub', 101, 0);
    expect(hit).toBeDefined();
    if (hit) expect(hashLevel(hit)).toBe(hashLevel(expected));
    // Taking removes the entry so a second take misses.
    expect(takePregeneratedLevel('hub', 101, 0)).toBeUndefined();

    // Fill 4 distinct entries into the 3-entry LRU cache; the oldest (seed 1) must be evicted.
    await pregenerateLevel('hub', 1, 0);
    await pregenerateLevel('hub', 2, 0);
    await pregenerateLevel('hub', 3, 0);
    await pregenerateLevel('hub', 4, 0);

    expect(takePregeneratedLevel('hub', 1, 0)).toBeUndefined();
    expect(takePregeneratedLevel('hub', 2, 0)?.seed).toBe(2);
    expect(takePregeneratedLevel('hub', 3, 0)?.seed).toBe(3);
    expect(takePregeneratedLevel('hub', 4, 0)?.seed).toBe(4);
  });

  it('buildLevel transparently consumes a pregenerated cache entry with identical output', async () => {
    await pregenerateLevel('hub', 77, 0);
    const viaBuildLevel = buildLevel('hub', 77, 0);
    const directSync = buildLevelSync('hub', 77, 0);

    expect(viaBuildLevel).toEqual(directSync);
    // Entry was consumed by buildLevel.
    expect(takePregeneratedLevel('hub', 77, 0)).toBeUndefined();
  });

  it('falls back cleanly when Worker is undefined (Node) and cleans up on disposeLevelGenWorker', async () => {
    expect(typeof (globalThis as { Worker?: unknown }).Worker).toBe('undefined');

    await pregenerateLevel('tenement', 17, 1);
    disposeLevelGenWorker();

    // Cache is cleared by disposeLevelGenWorker.
    expect(takePregeneratedLevel('tenement', 17, 1)).toBeUndefined();

    // Subsequent calls still succeed cleanly via synchronous fallback.
    const level = await generateLevelAsync('tenement', 17, 1);
    expect(level).toEqual(buildLevelSync('tenement', 17, 1));
  });

  it('uses a Worker when available outside test mode and terminates it on disposeLevelGenWorker', async () => {
    let terminated = false;
    let postedCount = 0;

    class MockWorker {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;
      postMessage(msg: {
        id: number;
        theme: 'hub' | 'tenement' | 'foundry';
        seed: number;
        depth: number;
        zoneId?: string;
      }): void {
        postedCount++;
        const level = buildLevelSync(msg.theme, msg.seed, msg.depth, msg.zoneId);
        queueMicrotask(() => {
          this.onmessage?.({ data: { id: msg.id, level } });
        });
      }
      terminate(): void {
        terminated = true;
      }
    }

    const g = globalThis as unknown as { Worker?: unknown };
    const prevWorker = g.Worker;
    g.Worker = MockWorker;
    try {
      const level = await generateLevelAsync('hub', 12, 0);
      expect(postedCount).toBe(1);
      expect(level).toEqual(buildLevelSync('hub', 12, 0));

      disposeLevelGenWorker();
      expect(terminated).toBe(true);
    } finally {
      if (prevWorker === undefined) delete g.Worker;
      else g.Worker = prevWorker;
    }
  });
});
