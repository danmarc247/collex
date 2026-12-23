/** Software rendering on a loaded machine delivers frames late, so waits may take 5 s instead of 1 s. */
import { vi } from 'vitest';

const waitFor = vi.waitFor;
vi.waitFor = (callback, options) => waitFor(callback, options ?? { timeout: 5000 });
