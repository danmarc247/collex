/** The four calibration tiers. */

import { MAX_CALIBRATION } from '../../items';
import { calibrationStatMultiplier } from '../outpost';
import type { CalibrationTier, OutpostServiceHubId } from './ids';

export interface CalibrationTierSpec {
  readonly tier: CalibrationTier;
  readonly id: 'field_forge' | 'optic_precision' | 'archival_vault' | 'paradox_overclock';
  readonly name: string;
  readonly hubId: OutpostServiceHubId;
  readonly minSector: 2 | 3 | 4 | 5;
  readonly minPip: number;
  readonly maxPip: number;
  readonly scripMultiplier: number;
  readonly statMultiplierAtCap: number;
}

export const CALIBRATION_TIER_SPECS: Readonly<Record<CalibrationTier, CalibrationTierSpec>> = Object.freeze({
  1: Object.freeze({
    tier: 1,
    id: 'field_forge',
    name: 'Tier I // Field Foundry',
    hubId: 'hub_foundry',
    minSector: 2,
    minPip: 0,
    maxPip: 5,
    scripMultiplier: 1.0,
    statMultiplierAtCap: calibrationStatMultiplier(5),
  }),
  2: Object.freeze({
    tier: 2,
    id: 'optic_precision',
    name: 'Tier II // Optic Precision',
    hubId: 'hub_gallery',
    minSector: 3,
    minPip: 0,
    maxPip: 9,
    scripMultiplier: 1.15,
    statMultiplierAtCap: calibrationStatMultiplier(9),
  }),
  3: Object.freeze({
    tier: 3,
    id: 'archival_vault',
    name: 'Tier III // Archival Vault',
    hubId: 'hub_bleach',
    minSector: 4,
    minPip: 0,
    maxPip: MAX_CALIBRATION,
    scripMultiplier: 1.3,
    statMultiplierAtCap: calibrationStatMultiplier(MAX_CALIBRATION),
  }),
  4: Object.freeze({
    tier: 4,
    id: 'paradox_overclock',
    name: 'Tier IV // Paradox Overclock',
    hubId: 'hub_collapse',
    minSector: 5,
    minPip: 0,
    maxPip: MAX_CALIBRATION,
    scripMultiplier: 1.5,
    statMultiplierAtCap: calibrationStatMultiplier(MAX_CALIBRATION),
  }),
});
