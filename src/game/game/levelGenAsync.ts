import { SECTOR_CATALOG } from '../../shared/sectorCatalog';
import type { Theme } from '../../shared/worldVocab';
import {
  buildLevelSync,
  clearPregeneratedLevels,
  type Level,
  levelCacheKey,
  storePregeneratedLevel,
  takePregeneratedLevel,
} from '../../sim/level';

declare global {
  interface ImportMeta {
    url: string;
  }
}

export { takePregeneratedLevel };

interface LevelGenRequestMessage {
  readonly id: number;
  readonly theme: Theme;
  readonly seed: number;
  readonly depth: number;
  readonly zoneId?: string;
}

type LevelGenResponseMessage =
  { readonly id: number; readonly level: Level } | { readonly id: number; readonly error: string };

interface WorkerLike {
  onmessage: ((event: { readonly data: LevelGenResponseMessage }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  postMessage(message: LevelGenRequestMessage): void;
  terminate(): void;
}

interface WorkerConstructorLike {
  new (scriptURL: unknown, options?: { readonly type?: 'classic' | 'module' }): WorkerLike;
}

interface UrlConstructorLike {
  new (url: string, base?: string): unknown;
}

interface PendingRequest {
  readonly resolve: (level: Level) => void;
  readonly reject: (err: Error) => void;
  readonly fallback: () => Level;
}

let worker: WorkerLike | null = null;
let workerDisabled = false;
let nextRequestId = 1;
let cacheGeneration = 0;

const pending = new Map<number, PendingRequest>();
const inFlightPregen = new Map<string, Promise<void>>();

function isTestMode(): boolean {
  const scope = globalThis as { readonly location?: { readonly search?: string } };
  const search = scope.location?.search;
  if (typeof search !== 'string' || !search) return false;
  return /(?:^|[?&])test=1(?:&|$)/.test(search);
}

function getOrCreateWorker(): WorkerLike | null {
  if (worker) return worker;
  if (workerDisabled || isTestMode()) return null;

  const scope = globalThis as unknown as {
    readonly Worker?: WorkerConstructorLike;
    readonly URL?: UrlConstructorLike;
  };
  const Worker = scope.Worker;
  const URL = scope.URL;
  if (typeof Worker !== 'function' || typeof URL !== 'function') return null;

  try {
    const instance = new Worker(new URL('./levelGen.worker.ts', import.meta.url), { type: 'module' });
    instance.onmessage = (event) => {
      const msg = event.data;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if ('level' in msg) {
        entry.resolve(msg.level);
      } else {
        entry.reject(new Error(msg.error));
      }
    };
    instance.onerror = () => {
      const failed = worker;
      worker = null;
      workerDisabled = true;
      failed?.terminate();
      const entries = [...pending.values()];
      pending.clear();
      for (const entry of entries) {
        try {
          entry.resolve(entry.fallback());
        } catch (err) {
          entry.reject(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };
    worker = instance;
    return instance;
  } catch {
    workerDisabled = true;
    return null;
  }
}

/**
 * Generates a level off the main thread via a lazy module Web Worker when available
 * (outside `?test=1`), falling back cleanly to synchronous `buildLevelSync` in Node
 * or if Worker creation fails.
 */
export async function generateLevelAsync(
  theme: Theme,
  seed: number,
  depth: number,
  zoneId?: string,
): Promise<Level> {
  const activeWorker = getOrCreateWorker();
  if (!activeWorker) {
    return buildLevelSync(theme, seed, depth, zoneId);
  }

  const id = nextRequestId++;
  return new Promise<Level>((resolve, reject) => {
    pending.set(id, {
      resolve,
      reject,
      fallback: () => buildLevelSync(theme, seed, depth, zoneId),
    });
    try {
      activeWorker.postMessage({ id, theme, seed, depth, zoneId });
    } catch {
      pending.delete(id);
      workerDisabled = true;
      worker?.terminate();
      worker = null;
      try {
        resolve(buildLevelSync(theme, seed, depth, zoneId));
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    }
  });
}

/**
 * Speculatively pre-generates a level into the bounded 3-entry LRU cache.
 * Fire-and-forget safe (errors are swallowed); awaiting it is deterministic in tests.
 */
export function pregenerateLevel(theme: Theme, seed: number, depth: number, zoneId?: string): Promise<void> {
  const key = levelCacheKey(theme, seed, depth, zoneId);
  const existing = inFlightPregen.get(key);
  if (existing) return existing;

  const gen = cacheGeneration;
  const task = generateLevelAsync(theme, seed, depth, zoneId)
    .then((level) => {
      if (gen === cacheGeneration) {
        storePregeneratedLevel(theme, seed, depth, level, zoneId);
      }
    })
    .catch(() => {
      // Speculative pregeneration must never surface unhandled errors.
    })
    .finally(() => {
      if (inFlightPregen.get(key) === task) {
        inFlightPregen.delete(key);
      }
    });

  inFlightPregen.set(key, task);
  return task;
}

/** Terminates the background worker and clears the pregenerated level cache. */
export function disposeLevelGenWorker(): void {
  cacheGeneration++;
  const active = worker;
  worker = null;
  workerDisabled = false;
  active?.terminate();
  const entries = [...pending.values()];
  pending.clear();
  for (const entry of entries) {
    entry.reject(new Error('Level generation worker disposed'));
  }
  inFlightPregen.clear();
  clearPregeneratedLevels();
}

/** Speculative work during gameplay must never start a synchronous build on the main thread. */
export function prepareEarlyFloor({
  seed,
  floor,
  zone,
}: {
  seed: number;
  floor: number;
  zone: string;
}): void {
  if (!getOrCreateWorker()) return;
  const first = SECTOR_CATALOG[1].zoneTilesets.some((id) => id === zone);
  void pregenerateLevel(first ? 'tenement' : 'foundry', seed, floor, zone);
}
