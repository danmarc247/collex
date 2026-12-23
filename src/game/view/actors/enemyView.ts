/** Rim colours of the Sector II elite affixes, read by the affix overlays (`affixOverlays.ts`). */
import { ACT2_AFFIX_DEFS, type Act2AffixId } from '../../../sim/enemies/act2FoundryRoster';

const UNREADABLE_RIM_COLOR = 0xffb347;

function parseHex6(hex: string): number {
  const start = hex.charCodeAt(0) === 35 ? 1 : 0;
  if (hex.length - start !== 6) return UNREADABLE_RIM_COLOR;
  let value = 0;
  for (let i = 0; i < 6; i++) {
    const c = hex.charCodeAt(start + i);
    let nibble = -1;
    if (c >= 48 && c <= 57) nibble = c - 48;
    else if (c >= 65 && c <= 70) nibble = c - 55;
    else if (c >= 97 && c <= 102) nibble = c - 87;
    if (nibble < 0) return UNREADABLE_RIM_COLOR;
    value = (value << 4) | nibble;
  }
  return value >>> 0;
}

/**
 * Distinct high-contrast emissive hex colors for every Sector II affix,
 * synchronized with `ACT2_AFFIX_DEFS[*].rimColor`.
 */
export const ACT2_AFFIX_RIM_COLORS: Readonly<Record<Act2AffixId, number>> = {
  volatile: parseHex6(ACT2_AFFIX_DEFS.volatile.rimColor),
  vampiric: parseHex6(ACT2_AFFIX_DEFS.vampiric.rimColor),
  shielded: parseHex6(ACT2_AFFIX_DEFS.shielded.rimColor),
  phased: parseHex6(ACT2_AFFIX_DEFS.phased.rimColor),
  ferrofluid_surge: parseHex6(ACT2_AFFIX_DEFS.ferrofluid_surge.rimColor),
  thermal_crucible: parseHex6(ACT2_AFFIX_DEFS.thermal_crucible.rimColor),
} as const;
