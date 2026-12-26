/** Software rendering on a loaded machine delivers frames late, so waits may take 5 s instead of 1 s. */
import { beforeAll, vi } from 'vitest';
import { preloadLazyPanels } from '../../../src/game/hud/lazyPanelCache';

if (typeof performance !== 'undefined' && typeof performance.setResourceTimingBufferSize === 'function') {
  performance.setResourceTimingBufferSize(4000);
}
beforeAll(preloadLazyPanels);

const waitFor = vi.waitFor;
vi.waitFor = (callback, options) => waitFor(callback, options ?? { timeout: 5000 });
