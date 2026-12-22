/** Style and progress of one phase-shift ring. */

import type { Sector1ZoneBossId } from '../../../../../sim/systems/bossChoreography';
import { clamp01, finiteOr } from '../numbers';
import {
  PHASE_SHIFT_DEFAULT_TICKS,
  SECTOR1_PHASE_SHIFT_RING_STYLES,
  SECTOR2_PHASE_SHIFT_RING_STYLES,
  type Sector1PhaseShiftRingStyle,
} from './styles.data';
import type { PhaseShiftRingInput } from './types';

export function resolvePhaseShiftStyle(entry: PhaseShiftRingInput): {
  key: string;
  style: Sector1PhaseShiftRingStyle;
  outerColor: number;
} {
  const s2Key =
    entry.sector2ZoneId ??
    entry.bossArchetype ??
    (typeof entry.zoneId === 'string' ? entry.zoneId : undefined);
  const s2Style = s2Key ? SECTOR2_PHASE_SHIFT_RING_STYLES[s2Key] : undefined;
  if (s2Key && s2Style) {
    const outerColor =
      typeof entry.ringAccentHex === 'number' && Number.isFinite(entry.ringAccentHex)
        ? entry.ringAccentHex
        : s2Style.outerColor;
    return { key: s2Key, style: s2Style, outerColor };
  }
  const zoneId: Sector1ZoneBossId =
    entry.zoneId === 'subdeck_media' || entry.zoneId === 'cyanotype_vault' ? entry.zoneId : 'corroded_noir';
  const s1Style = SECTOR1_PHASE_SHIFT_RING_STYLES[zoneId];
  const outerColor =
    typeof entry.ringAccentHex === 'number' && Number.isFinite(entry.ringAccentHex)
      ? entry.ringAccentHex
      : s1Style.outerColor;
  return { key: zoneId, style: s1Style, outerColor };
}

export function resolvePhaseShiftProgress(entry: PhaseShiftRingInput): number {
  if (typeof entry.progress === 'number' && Number.isFinite(entry.progress)) {
    return clamp01(entry.progress);
  }
  const total = Math.max(1, finiteOr(entry.totalTicks, PHASE_SHIFT_DEFAULT_TICKS));
  if (typeof entry.remainingTicks === 'number' && Number.isFinite(entry.remainingTicks)) {
    return clamp01(1 - entry.remainingTicks / total);
  }
  return 0;
}
