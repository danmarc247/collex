/** Which figure of K-04 the preview shows, and what happens when it cannot be loaded. */

import type { TierName } from '../../../../engine/quality';
import type { HeroFigure, HeroLevel } from '../../../view/actors/heroFile';
import { contoursOn, sparingly } from '../../../view/ink/look';

/** `tier` is the setting, where "auto" reads as ultra; the drawn line knows what the device really runs. */
export function previewLevel(tier: TierName | undefined): HeroLevel {
  const fine = tier === 'high' || tier === 'ultra';
  return fine && contoursOn() && !sparingly() ? 'portrait' : 'play';
}

export async function loadPreviewFigure(
  level: HeroLevel,
  load: (level: HeroLevel) => Promise<HeroFigure>,
): Promise<HeroFigure> {
  if (level === 'play') return load('play');
  try {
    return await load('portrait');
  } catch (error) {
    console.warn('K-04 portrait unavailable, showing the figure of play', error);
    return load('play');
  }
}
