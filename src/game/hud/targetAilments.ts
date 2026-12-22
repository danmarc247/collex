/** What the shown damage leaves out about ailments: it is counted against a target that has none. */

import type { WeaponClass } from '../../sim/items';
import { ailmentText } from '../../sim/systems/ailmentTexts';
import { weaponAilments } from '../../sim/systems/playerAilments';
import { WEAPONS } from '../../sim/tuning';

/** For skills and for the sheet. */
export const WITHOUT_AILMENTS = 'Counted without ailments on the target.';

/** What the hits of a weapon build up; empty for a weapon without ailments. */
export function weaponAilmentText(weaponClass: WeaponClass): string {
  return ailmentText(weaponAilments(WEAPONS[weaponClass]));
}
