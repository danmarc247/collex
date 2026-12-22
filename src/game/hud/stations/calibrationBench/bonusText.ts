/** Texts for stat bonuses and level tiers. */

import { STAT_KEYS, type StatKey, type Stats } from '../../../../sim/items';
import {
  CHASSIS_ENDGAME_STAGE_LEVEL,
  CHASSIS_MID_STAGE_LEVEL,
  type ProfileTierStage,
} from '../../../../sim/systems/chassisProfiles';
import { fmtNum, STAT_LABELS } from '../../strings';

function formatStatBonus(key: StatKey, value: number): string {
  const rawLabel = STAT_LABELS[key] ?? key;
  const isPct = rawLabel.endsWith(' %');
  const isMeters = rawLabel.endsWith(' (m)');
  const cleanLabel = rawLabel.replace(/ (%|\(m\))$/, '');
  const sign = value >= 0 ? '+' : '-';
  const mag = fmtNum(Math.abs(value));
  const unit = isPct ? '%' : isMeters ? 'm' : '';
  return `${sign}${mag}${unit} ${cleanLabel}`;
}

export function formatStatsSummary(stats: Readonly<Stats>): string {
  const parts: string[] = [];
  for (const key of STAT_KEYS) {
    const val = stats[key];
    if (val !== undefined && Number.isFinite(val) && val !== 0) {
      parts.push(formatStatBonus(key, val));
    }
  }
  return parts.length > 0 ? parts.join(' · ') : 'No direct stat shift';
}

export function tierLabelForStage(stage: ProfileTierStage): string {
  if (stage === 'endgame') return `ENDGAME TIER (LV ${CHASSIS_ENDGAME_STAGE_LEVEL}+)`;
  if (stage === 'mid') {
    return `MID TIER (LV ${CHASSIS_MID_STAGE_LEVEL}-${CHASSIS_ENDGAME_STAGE_LEVEL - 1})`;
  }
  return `EARLY TIER (LV 1-${CHASSIS_MID_STAGE_LEVEL - 1})`;
}
