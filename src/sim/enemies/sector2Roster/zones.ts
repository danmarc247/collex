/** Sector II: active Zone level and boss spawn level. */

import type { Sector2ZoneId } from './zones.data';

export function isSector2ZoneId(value: string | undefined | null): value is Sector2ZoneId {
  return value === 'sodium_lightbox' || value === 'ferrofluid_forge' || value === 'amber_dew';
}
