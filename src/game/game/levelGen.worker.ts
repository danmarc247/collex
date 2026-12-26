import type { Theme } from '../../shared/worldVocab';
import { buildLevelSync, type Level } from '../../sim/level';
import { ensureBuiltInSectorsRegistered } from '../../sim/sectors/registerBuiltInSectors';

export interface LevelGenWorkerRequest {
  readonly id: number;
  readonly theme: Theme;
  readonly seed: number;
  readonly depth: number;
  readonly zoneId?: string;
}

export type LevelGenWorkerResponse =
  { readonly id: number; readonly level: Level } | { readonly id: number; readonly error: string };

interface WorkerGlobalLike {
  onmessage: ((event: { readonly data: LevelGenWorkerRequest }) => void) | null;
  postMessage(message: LevelGenWorkerResponse): void;
}

let sectorsReady = false;

function ensureReady(): void {
  if (sectorsReady) return;
  ensureBuiltInSectorsRegistered();
  sectorsReady = true;
}

// Register built-in sector generators once on worker startup.
ensureReady();

const workerScope = globalThis as unknown as WorkerGlobalLike;

workerScope.onmessage = (event) => {
  const { id, theme, seed, depth, zoneId } = event.data;
  try {
    ensureReady();
    // Level consists of plain JSON-serializable arrays and objects (no shared ArrayBuffers),
    // so structured clone is safe and sub-millisecond.
    const level = buildLevelSync(theme, seed, depth, zoneId);
    workerScope.postMessage({ id, level });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    workerScope.postMessage({ id, error: message });
  }
};
