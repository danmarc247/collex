import { type AssetScope, createAssetResidencyTracker } from './memoryBudget';

/** What the loader holds in GPU memory. Apart from the loader, so the first chunk can use it without three's loaders. */
export const residencyTracker = createAssetResidencyTracker('mid');

let scope: AssetScope | undefined;
/** The Sector whose level is mounted; assets loaded now belong to it. */
export const activeAssetScope = (): AssetScope | undefined => scope;
export function selectAssetScope(next: AssetScope): void {
  scope = next;
}
