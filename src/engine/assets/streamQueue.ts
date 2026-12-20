export const DEFAULT_FRAME_SLICE_MS = 4.0;
export const DEFAULT_REVEAL_DURATION_MS = 220;
export const LOD_PROMOTE_DISTANCE_M = 22;
export const LOD_DEMOTE_DISTANCE_M = 28;
export const PREDICTIVE_PREFETCH_CLEARANCE_THRESHOLD = 0.75;
export const PREDICTIVE_PREFETCH_EXIT_DISTANCE_M = 18;

export type AssetTier = 'boot' | 'critical' | 'near' | 'far';

export type StreamItemState =
  'pending' | 'staging' | 'compiling' | 'ready' | 'revealing' | 'visible' | 'evicted';

export type LodLevel = 'high' | 'low';

export interface StreamItemInput {
  id: string;
  tier: AssetTier;
  priority?: number;
  distanceM: number;
  byteSize: number;
  integrate: () => void;
  state?: StreamItemState;
  visible?: boolean;
}

export interface DrainFrameResult {
  integratedIds: string[];
  remainingCount: number;
  elapsedMs: number;
}

export interface StreamProgress {
  loadedBytes: number;
  totalBytes: number;
  ratio: number;
}

export interface AssetStreamQueueOptions {
  frameBudgetMs?: number;
  now?: () => number;
}

export interface AssetStreamQueue {
  enqueue(item: StreamItemInput): void;
  drainFrame(): DrainFrameResult;
  getProgress(): StreamProgress;
  hasVisiblePendingAssets(): boolean;
  setState(id: string, state: StreamItemState): boolean;
  setVisible(id: string, visible: boolean): boolean;
  updateDistance(id: string, distanceM: number): boolean;
  evict(id: string): boolean;
  getState(id: string): StreamItemState | undefined;
  getPendingCount(): number;
  clear(): void;
}

interface InternalStreamItem {
  id: string;
  tier: AssetTier;
  priority: number;
  distanceM: number;
  byteSize: number;
  integrate: () => void;
  state: StreamItemState;
  visible: boolean;
  order: number;
  inQueue: boolean;
}

const TIER_RANK: Record<AssetTier, number> = {
  boot: 0,
  critical: 1,
  near: 2,
  far: 3,
};

const BLOCKING_PENDING_STATES = new Set<StreamItemState>(['pending', 'staging', 'compiling']);
const LOADED_STATES = new Set<StreamItemState>(['ready', 'revealing', 'visible']);

function sanitizeByteSize(byteSize: number): number {
  if (!Number.isFinite(byteSize) || byteSize <= 0) return 0;
  return Math.round(byteSize);
}

function sanitizeDistance(distanceM: number): number {
  if (!Number.isFinite(distanceM)) return Number.POSITIVE_INFINITY;
  return distanceM;
}

function sanitizePriority(priority: number | undefined): number {
  if (typeof priority !== 'number' || !Number.isFinite(priority)) return 0;
  return priority;
}

function compareQueueItems(a: InternalStreamItem, b: InternalStreamItem): number {
  const tierDiff = TIER_RANK[a.tier] - TIER_RANK[b.tier];
  if (tierDiff !== 0) return tierDiff;

  if (a.distanceM !== b.distanceM) {
    return a.distanceM < b.distanceM ? -1 : 1;
  }

  if (a.priority !== b.priority) {
    return b.priority - a.priority;
  }

  return a.order - b.order;
}

/**
 * Creates a deterministic, time-sliced asset integration queue that drains items
 * in tier-and-distance priority order within a per-frame millisecond budget.
 */
export function createAssetStreamQueue(options: AssetStreamQueueOptions = {}): AssetStreamQueue {
  const rawBudget = options.frameBudgetMs ?? DEFAULT_FRAME_SLICE_MS;
  const frameBudgetMs = Number.isFinite(rawBudget) && rawBudget >= 0 ? rawBudget : DEFAULT_FRAME_SLICE_MS;
  const now = options.now ?? (() => performance.now());

  const items = new Map<string, InternalStreamItem>();
  let nextOrder = 0;

  return {
    enqueue(input: StreamItemInput): void {
      const initialState: StreamItemState = input.state ?? 'pending';
      const item: InternalStreamItem = {
        id: input.id,
        tier: input.tier,
        priority: sanitizePriority(input.priority),
        distanceM: sanitizeDistance(input.distanceM),
        byteSize: sanitizeByteSize(input.byteSize),
        integrate: input.integrate,
        state: initialState,
        visible: input.visible ?? false,
        order: nextOrder++,
        inQueue: initialState === 'pending',
      };
      items.set(input.id, item);
    },

    drainFrame(): DrainFrameResult {
      const start = now();
      const pending: InternalStreamItem[] = [];

      for (const item of items.values()) {
        if (item.inQueue) {
          pending.push(item);
        }
      }

      if (pending.length === 0) {
        return {
          integratedIds: [],
          remainingCount: 0,
          elapsedMs: Math.max(0, now() - start),
        };
      }

      pending.sort(compareQueueItems);

      const integratedIds: string[] = [];

      for (let i = 0; i < pending.length; i++) {
        if (i > 0 && now() - start >= frameBudgetMs) {
          break;
        }
        const item = pending[i];
        if (!item) continue;

        item.inQueue = false;
        item.state = 'compiling';
        item.integrate();
        if (item.state === 'compiling') {
          item.state = 'ready';
        }
        integratedIds.push(item.id);
      }

      return {
        integratedIds,
        remainingCount: pending.length - integratedIds.length,
        elapsedMs: Math.max(0, now() - start),
      };
    },

    getProgress(): StreamProgress {
      let loadedBytes = 0;
      let totalBytes = 0;
      let activeCount = 0;
      let loadedCount = 0;

      for (const item of items.values()) {
        if (item.state === 'evicted') continue;
        activeCount += 1;
        totalBytes += item.byteSize;
        if (LOADED_STATES.has(item.state)) {
          loadedBytes += item.byteSize;
          loadedCount += 1;
        }
      }

      let ratio = 1;
      if (totalBytes > 0) {
        ratio = Math.min(1, loadedBytes / totalBytes);
      } else if (activeCount > 0) {
        ratio = loadedCount / activeCount;
      }

      return {
        loadedBytes,
        totalBytes,
        ratio,
      };
    },

    hasVisiblePendingAssets(): boolean {
      for (const item of items.values()) {
        if (item.visible && BLOCKING_PENDING_STATES.has(item.state)) {
          return true;
        }
      }
      return false;
    },

    setState(id: string, state: StreamItemState): boolean {
      const item = items.get(id);
      if (!item) return false;
      item.state = state;
      item.inQueue = state === 'pending';
      return true;
    },

    setVisible(id: string, visible: boolean): boolean {
      const item = items.get(id);
      if (!item) return false;
      item.visible = visible;
      return true;
    },

    updateDistance(id: string, distanceM: number): boolean {
      const item = items.get(id);
      if (!item) return false;
      item.distanceM = sanitizeDistance(distanceM);
      return true;
    },

    evict(id: string): boolean {
      const item = items.get(id);
      if (!item) return false;
      item.state = 'evicted';
      item.visible = false;
      item.inQueue = false;
      return true;
    },

    getState(id: string): StreamItemState | undefined {
      return items.get(id)?.state;
    },

    getPendingCount(): number {
      let count = 0;
      for (const item of items.values()) {
        if (item.inQueue) count += 1;
      }
      return count;
    },

    clear(): void {
      items.clear();
    },
  };
}

/**
 * Evaluates LOD switching with a 6 m hysteresis band (22 m promote, 28 m demote)
 * so objects hovering near the boundary never oscillate between detail levels.
 */
export function stepLodHysteresis(currentLod: LodLevel, distanceM: number): LodLevel {
  if (Number.isNaN(distanceM)) return currentLod;
  if (currentLod === 'low' && distanceM <= LOD_PROMOTE_DISTANCE_M) {
    return 'high';
  }
  if (currentLod === 'high' && distanceM >= LOD_DEMOTE_DISTANCE_M) {
    return 'low';
  }
  return currentLod;
}

/**
 * Advances a normalized dither/opacity reveal factor monotonically from 0 to 1
 * over `durationMs`, or snaps immediately to 1 when `reducedMotion` is enabled.
 */
export function stepDitherReveal(
  currentReveal: number,
  dtMs: number,
  reducedMotion: boolean,
  durationMs = DEFAULT_REVEAL_DURATION_MS,
): number {
  if (reducedMotion) return 1;

  const base = Number.isFinite(currentReveal) ? Math.min(1, Math.max(0, currentReveal)) : 0;
  if (!Number.isFinite(dtMs) || dtMs <= 0) return base;

  const safeDuration = Number.isNaN(durationMs) ? DEFAULT_REVEAL_DURATION_MS : durationMs;
  if (safeDuration <= 0) return 1;

  return Math.min(1, base + dtMs / safeDuration);
}

/**
 * Determines whether the next sector or installment should begin predictive prefetching
 * based on encounter clearance progress (>= 0.75) or proximity to the sector exit (<= 18 m).
 */
export function shouldTriggerPredictivePrefetch(clearanceRatio: number, distanceToExitM: number): boolean {
  const clearanceReady =
    Number.isFinite(clearanceRatio) && clearanceRatio >= PREDICTIVE_PREFETCH_CLEARANCE_THRESHOLD;
  const nearExit = Number.isFinite(distanceToExitM) && distanceToExitM <= PREDICTIVE_PREFETCH_EXIT_DISTANCE_M;
  return clearanceReady || nearExit;
}
