import { type AssetResidencyTracker, type AssetScope, createAssetResidencyTracker } from './memoryBudget';

export type CacheAbandoner = (activeScope: AssetScope) => void;

export interface ResidencyTracker extends AssetResidencyTracker {
  registerAbandoner(fn: CacheAbandoner): () => void;
  abandonInactiveCaches(activeScope: AssetScope): void;
}

const baseTracker = createAssetResidencyTracker('mid');
const abandoners = new Set<CacheAbandoner>();

/** What the loader holds in GPU memory. Apart from the loader, so the first chunk can use it without three's loaders. */
export const residencyTracker: ResidencyTracker = {
  ...baseTracker,
  registerAbandoner(fn: CacheAbandoner): () => void {
    abandoners.add(fn);
    return () => {
      abandoners.delete(fn);
    };
  },
  abandonInactiveCaches(activeScope: AssetScope): void {
    for (const abandon of abandoners) abandon(activeScope);
  },
};

let scope: AssetScope | undefined;
/** The Sector whose level is mounted; assets loaded now belong to it. */
export const activeAssetScope = (): AssetScope | undefined => scope;
export function selectAssetScope(next: AssetScope): void {
  scope = next;
}
