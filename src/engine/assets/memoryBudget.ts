import { SECTORS } from '../../shared/tilesets';
import type { TierName } from '../quality';

export const TIER_VRAM_BUDGET_MB = {
  low: 256,
  mid: 512,
  high: 1024,
} as const;

export const EVICTION_HIGH_WATERMARK = 0.8;

const BYTES_PER_MB = 1024 * 1024;
const DEFAULT_TEXTURE_DIMENSION = 1024;
const RGBA8_BYTES_PER_PIXEL = 4;
const MIPMAP_OVERHEAD_FACTOR = 4 / 3;

export type AssetScope = 'core' | 'sector-1' | 'sector-2' | 'sector-3' | 'sector-4' | 'sector-5';

export type AssetKind = 'surface' | 'prop' | 'character' | 'anim';

export interface AssetResidencyEntry {
  key: string;
  kind: AssetKind;
  scope: AssetScope;
  estimatedBytes: number;
  lastUsedOrder: number;
  /** Running number of the place that used it last. */
  lastPlace: number;
  dispose: () => void;
}

export type AssetResidencyEntryInput = Omit<AssetResidencyEntry, 'lastUsedOrder' | 'lastPlace'> & {
  lastUsedOrder?: number;
};

export interface EvictionResult {
  evictedCount: number;
  freedBytes: number;
}

export interface AssetMemoryStats {
  tier: TierName;
  budgetMB: number;
  estimatedVramMB: number;
  utilizationRatio: number;
  entryCount: number;
  countsByKind: Record<AssetKind, number>;
  bytesByScope: Record<AssetScope, number>;
  totalEvictions: number;
  totalFreedBytes: number;
}

export interface AssetResidencyTracker {
  register(entry: AssetResidencyEntryInput): void;
  touch(key: string): boolean;
  setScope(key: string, scope: AssetScope): boolean;
  setTier(tier: TierName): void;
  has(key: string): boolean;
  /** Unregisters a key whose caller already owns disposal, without leaving a 0-byte entry. */
  remove(key: string): boolean;
  evictScope(scope: AssetScope, options?: { forceCore?: boolean }): EvictionResult;
  evictInactiveScopes(activeScope: AssetScope): EvictionResult;
  /** The player goes to a place. Another floor of the same place keeps the count. */
  enterPlace(id: string): void;
  /**
   * Keep the current sector hub and the mounted place. Before visiting a hub, keep the previous place. Call it once the new place has
   * asked for its assets, so shared ones are kept. The place before stays for a quick way back.
   */
  evictOldPlaces(): EvictionResult;
  enforceBudget(activeScope: AssetScope): EvictionResult;
  getStats(): AssetMemoryStats;
}

/** Maps any quality tier (including minimal/ultra) to its VRAM budget in MB from GAME.md. */
export function getTierVramBudgetMB(tier: TierName): number {
  switch (tier) {
    case 'minimal':
    case 'low':
      return TIER_VRAM_BUDGET_MB.low;
    case 'mid':
      return TIER_VRAM_BUDGET_MB.mid;
    case 'high':
    case 'ultra':
      return TIER_VRAM_BUDGET_MB.high;
  }
}

/** Estimates GPU VRAM bytes for an RGBA8 texture, falling back to 1024x1024 when metadata is unloaded. */
export function estimateTextureVramBytes(width: number, height: number, hasMipmaps = true): number {
  const hasValidDimensions = Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
  const w = hasValidDimensions ? width : DEFAULT_TEXTURE_DIMENSION;
  const h = hasValidDimensions ? height : DEFAULT_TEXTURE_DIMENSION;
  const mipFactor = hasMipmaps ? MIPMAP_OVERHEAD_FACTOR : 1;
  return Math.round(w * h * RGBA8_BYTES_PER_PIXEL * mipFactor);
}

/** Estimates GPU VRAM bytes for vertex/index buffer geometry. */
export function estimateGeometryVramBytes(byteLength: number): number {
  if (!Number.isFinite(byteLength) || byteLength <= 0) return 0;
  return Math.round(byteLength);
}

function sanitizeBytes(bytes: number): number {
  if (!Number.isFinite(bytes) || bytes <= 0) return 0;
  return Math.round(bytes);
}

/** Creates an isolated, pure residency tracker for GPU asset memory accounting and eviction. */
export function createAssetResidencyTracker(tier: TierName): AssetResidencyTracker {
  let currentTier: TierName = tier;
  let nextOrder = 1;
  let placeId: string | undefined;
  let place = 0;
  let sectorStart = 0;
  let home: string | undefined;
  const hubKeys = new Set<string>();
  const rememberHub = (key: string) => {
    if (home && placeId === home) hubKeys.add(key);
  };
  let totalEvictions = 0;
  let totalFreedBytes = 0;
  const entries = new Map<string, AssetResidencyEntry>();

  const totalEstimatedBytes = (): number => {
    let total = 0;
    for (const entry of entries.values()) total += entry.estimatedBytes;
    return total;
  };

  const evictEntry = (entry: AssetResidencyEntry): number => {
    // Delete before disposing so re-entrant lookups never double-dispose the same entry.
    entries.delete(entry.key);
    hubKeys.delete(entry.key);
    totalEvictions += 1;
    totalFreedBytes += entry.estimatedBytes;
    entry.dispose();
    return entry.estimatedBytes;
  };

  const evictMatching = (predicate: (entry: AssetResidencyEntry) => boolean): EvictionResult => {
    const victims: AssetResidencyEntry[] = [];
    for (const entry of entries.values()) {
      if (predicate(entry)) victims.push(entry);
    }
    let freedBytes = 0;
    for (const victim of victims) {
      freedBytes += evictEntry(victim);
    }
    return { evictedCount: victims.length, freedBytes };
  };

  return {
    register(entryInput: AssetResidencyEntryInput): void {
      const existing = entries.get(entryInput.key);
      const order =
        typeof entryInput.lastUsedOrder === 'number' && Number.isFinite(entryInput.lastUsedOrder)
          ? entryInput.lastUsedOrder
          : nextOrder++;
      nextOrder = Math.max(nextOrder, order + 1);

      const resolvedScope: AssetScope =
        existing?.scope === 'core' || entryInput.scope === 'core' ? 'core' : entryInput.scope;

      rememberHub(entryInput.key);
      entries.set(entryInput.key, {
        key: entryInput.key,
        kind: entryInput.kind,
        scope: resolvedScope,
        estimatedBytes: sanitizeBytes(entryInput.estimatedBytes),
        lastUsedOrder: order,
        lastPlace: place,
        dispose: entryInput.dispose,
      });
    },

    touch(key: string): boolean {
      const entry = entries.get(key);
      if (!entry) return false;
      entry.lastUsedOrder = nextOrder++;
      entry.lastPlace = place;
      rememberHub(key);
      return true;
    },

    setScope(key: string, scope: AssetScope): boolean {
      const entry = entries.get(key);
      if (!entry) return false;
      if (entry.scope !== 'core') {
        entry.scope = scope;
      }
      return true;
    },

    setTier(nextTier: TierName): void {
      currentTier = nextTier;
    },

    has(key: string): boolean {
      return entries.has(key);
    },

    remove(key: string): boolean {
      hubKeys.delete(key);
      return entries.delete(key);
    },

    evictScope(scope: AssetScope, options?: { forceCore?: boolean }): EvictionResult {
      if (scope === 'core' && !options?.forceCore) {
        return { evictedCount: 0, freedBytes: 0 };
      }
      return evictMatching((entry) => entry.scope === scope);
    },

    evictInactiveScopes(activeScope: AssetScope): EvictionResult {
      return evictMatching((entry) => entry.scope !== 'core' && entry.scope !== activeScope);
    },

    enterPlace(id: string): void {
      if (id === placeId) return;
      const next = SECTORS.find(
        (s) => s.hub === id || s.finale === id || s.zones.some((zone) => zone === id),
      )?.hub;
      if (next !== home) {
        hubKeys.clear();
        sectorStart = place + 1;
      }
      home = next;
      placeId = id;
      place += 1;
    },

    evictOldPlaces(): EvictionResult {
      return evictMatching(
        (entry) =>
          entry.scope !== 'core' &&
          !hubKeys.has(entry.key) &&
          entry.lastPlace < (home ? sectorStart : place - 1),
      );
    },

    enforceBudget(activeScope: AssetScope): EvictionResult {
      const budgetBytes = getTierVramBudgetMB(currentTier) * BYTES_PER_MB;
      let currentBytes = totalEstimatedBytes();
      if (currentBytes < budgetBytes * EVICTION_HIGH_WATERMARK) {
        return { evictedCount: 0, freedBytes: 0 };
      }

      const inactiveResult = evictMatching((entry) => entry.scope !== 'core' && entry.scope !== activeScope);
      let evictedCount = inactiveResult.evictedCount;
      let freedBytes = inactiveResult.freedBytes;
      currentBytes -= inactiveResult.freedBytes;

      // Spare capacity belongs to recently visited zones. Trim those first under pressure.
      if (home) {
        const old = [...entries.values()]
          .filter((e) => e.scope !== 'core' && e.lastPlace < place && !hubKeys.has(e.key))
          .sort((a, b) => a.lastUsedOrder - b.lastUsedOrder);
        for (const candidate of old) {
          if (currentBytes < budgetBytes * EVICTION_HIGH_WATERMARK) break;
          const freed = evictEntry(candidate);
          currentBytes -= freed;
          freedBytes += freed;
          evictedCount++;
        }
      }
      if (currentBytes <= budgetBytes) {
        return { evictedCount, freedBytes };
      }

      const lruCandidates = [...entries.values()]
        .filter((entry) => entry.scope !== 'core')
        .sort(
          (a, b) =>
            Number(hubKeys.has(a.key)) - Number(hubKeys.has(b.key)) || a.lastUsedOrder - b.lastUsedOrder,
        );

      for (const candidate of lruCandidates) {
        if (currentBytes <= budgetBytes) break;
        const freed = evictEntry(candidate);
        currentBytes -= freed;
        freedBytes += freed;
        evictedCount += 1;
      }

      return { evictedCount, freedBytes };
    },

    getStats(): AssetMemoryStats {
      const budgetMB = getTierVramBudgetMB(currentTier);
      const budgetBytes = budgetMB * BYTES_PER_MB;
      const estimatedBytes = totalEstimatedBytes();

      const countsByKind: Record<AssetKind, number> = {
        surface: 0,
        prop: 0,
        character: 0,
        anim: 0,
      };
      const bytesByScope: Record<AssetScope, number> = {
        core: 0,
        'sector-1': 0,
        'sector-2': 0,
        'sector-3': 0,
        'sector-4': 0,
        'sector-5': 0,
      };

      for (const entry of entries.values()) {
        countsByKind[entry.kind] += 1;
        bytesByScope[entry.scope] += entry.estimatedBytes;
      }

      return {
        tier: currentTier,
        budgetMB,
        estimatedVramMB: estimatedBytes / BYTES_PER_MB,
        utilizationRatio: budgetBytes > 0 ? estimatedBytes / budgetBytes : 0,
        entryCount: entries.size,
        countsByKind,
        bytesByScope,
        totalEvictions,
        totalFreedBytes,
      };
    },
  };
}
