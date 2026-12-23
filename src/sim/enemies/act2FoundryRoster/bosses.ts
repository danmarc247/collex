/** Sector II bosses: lookup by name, phases by health and attack plans scaled to the phase. */

import { ACT2_BOSS_ID_ALIASES } from './bosses.data';
import type { Act2CapstoneBossId, Act2ZoneBossId } from './ids';

/** Resolves any Sector II zone or capstone boss ID, canonical alias, or zone ID to its Sector II spec ID. */
export function resolveAct2BossId(key: string): Act2ZoneBossId | Act2CapstoneBossId | undefined {
  return ACT2_BOSS_ID_ALIASES[key.trim().toLowerCase()];
}
