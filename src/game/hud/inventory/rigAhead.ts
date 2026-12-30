/** What this device gets ready of the figure before the character screen opens, and what it gives back. */

import { sharedDevice } from '../../../engine/sharedDevice';
import { contoursOn } from '../../view/ink/look';
import type { previewLevel } from '../character/rigViewport/figure';
import { type RigPreloadKind, rigPreloadKind, rigReleased } from './rigPreload';

export const preloadKind = (): RigPreloadKind => rigPreloadKind(contoursOn(), sharedDevice() !== undefined);

/** Whether closing the screen frees the figure. */
export const releasesFigure = (): boolean =>
  rigReleased(contoursOn(), (navigator as Navigator & { deviceMemory?: number }).deviceMemory);

/** The readers come with the first call: the start page has no use for them. */
export async function loadFiles(tier: Parameters<typeof previewLevel>[0]): Promise<void> {
  const [{ loadHero }, { previewLevel }] = await Promise.all([
    import('../../view/actors/heroFile'),
    import('../character/rigViewport/figure'),
  ]);
  await loadHero(previewLevel(tier));
}
