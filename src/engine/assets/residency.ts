import { createAssetResidencyTracker } from './memoryBudget';

/** What the loader holds in GPU memory. Apart from the loader, so the first chunk can use it without three's loaders. */
export const residencyTracker = createAssetResidencyTracker('mid');
