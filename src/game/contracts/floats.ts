/** Shared enemy nameplate constants and view contract between HUD sync and overlay floats. */
import type { ThreatBandColor } from '../../sim/enemies';
import type { EnemyBar } from './hudState';

export const MAX_NAMEPLATE_RANGE_M = 14;

/** Extended nameplate view fields supported alongside base `EnemyBar`. */
export interface EnemyBarView extends EnemyBar {
  level?: number;
  spawnLevel?: number;
  energyPct?: number;
  shieldPct?: number;
  resourcePct?: number;
  hasEnergy?: boolean;
  caster?: boolean;
  hovered?: boolean;
  targeted?: boolean;
  distance?: number;
  priority?: number;
  w?: number;
  h?: number;
  threatBand?: ThreatBandColor;
  threatHex?: string;
}
