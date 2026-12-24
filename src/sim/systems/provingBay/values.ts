/** Rounding and an empty counter per ailment. */

import type { ProvingAilment } from './modes.data';

export function emptyAilmentRecord(): Record<ProvingAilment, number> {
  return {
    stagger: 0,
    shock: 0,
    burn: 0,
    corrosive: 0,
    cryo: 0,
  };
}
