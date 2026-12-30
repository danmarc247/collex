/** What this device gets ready of the figure before the character screen opens, and what it gives back. */

import { sharedDevice } from '../../../../engine/sharedDevice';
import { loadHero } from '../../../view/actors/heroFile';
import { contoursOn } from '../../../view/ink/look';
import { type RigPreloadKind, rigPreloadKind, rigReleased } from '../../inventory/rigPreload';
import { previewLevel } from './figure';

export const preloadKind = (): RigPreloadKind => rigPreloadKind(contoursOn(), sharedDevice() !== undefined);

/** Whether closing the screen frees the figure. */
export const releasesFigure = (): boolean =>
  rigReleased(contoursOn(), (navigator as Navigator & { deviceMemory?: number }).deviceMemory);

export const loadFiles = (tier: Parameters<typeof previewLevel>[0]) => loadHero(previewLevel(tier));
