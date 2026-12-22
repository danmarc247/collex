/** Sector II: rare affix weights per Zone. */

import { ENEMY_AFFIX_IDS, type EnemyAffixId } from '../../systems/enemyAffixes';
import { SECTOR2_RARE_AFFIX_UNLOCK_LEVEL, type Sector2ZoneId } from './zones.data';

export const SECTOR2_AFFIX_IDS: readonly EnemyAffixId[] = ENEMY_AFFIX_IDS;

export interface Sector2ZoneAffixWeight {
  readonly id: EnemyAffixId;
  readonly weight: number;
  readonly foundrySignature: string;
}

export interface Sector2ZoneAffixPool {
  readonly zoneId: Sector2ZoneId;
  readonly canonicalZoneLevel: 7 | 9 | 11;
  readonly rareUnlockLevel: typeof SECTOR2_RARE_AFFIX_UNLOCK_LEVEL;
  readonly bossAffixCount: 0;
  readonly entries: readonly Sector2ZoneAffixWeight[];
}

export const SECTOR2_ZONE_AFFIX_POOLS: Readonly<Record<Sector2ZoneId, Sector2ZoneAffixPool>> = {
  sodium_lightbox: {
    zoneId: 'sodium_lightbox',
    canonicalZoneLevel: 7,
    rareUnlockLevel: SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'thermal_slag', weight: 18, foundrySignature: 'Sodium crucible ignition discharge' },
      { id: 'arc_capacitor', weight: 16, foundrySignature: 'High-voltage vapor-lamp ballast arc' },
      { id: 'split_volley', weight: 12, foundrySignature: 'Refracted sodium emitter array' },
      { id: 'overclocked_servos', weight: 10, foundrySignature: 'Thermal-expanded actuator drive' },
      { id: 'reactive_plating', weight: 8, foundrySignature: 'Slag-ceramic impact baffle' },
      { id: 'shield_projector', weight: 7, foundrySignature: 'Eddy-current induction shroud' },
      { id: 'kinetic_suppressor', weight: 7, foundrySignature: 'Hydraulic recoil dampener' },
      { id: 'signal_jammer', weight: 6, foundrySignature: 'Ballast EMI static burst' },
      { id: 'coolant_leak', weight: 5, foundrySignature: 'Ruptured heat-exchanger line' },
      { id: 'vampiric_siphon', weight: 4, foundrySignature: 'Thermal-recovery condenser tap' },
      { id: 'phase_flicker', weight: 4, foundrySignature: 'Heat-haze optical distortion step' },
      { id: 'volatile_core', weight: 3, foundrySignature: 'Over-pressurized sodium vessel' },
    ],
  },
  ferrofluid_forge: {
    zoneId: 'ferrofluid_forge',
    canonicalZoneLevel: 9,
    rareUnlockLevel: SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'shield_projector', weight: 16, foundrySignature: 'Suspended ferrofluid containment shell' },
      { id: 'vampiric_siphon', weight: 15, foundrySignature: 'Ferro-hydraulic integrity siphon' },
      { id: 'reactive_plating', weight: 13, foundrySignature: 'Magnetized iron-slag composite plate' },
      { id: 'kinetic_suppressor', weight: 11, foundrySignature: 'High-viscosity magnetic damper' },
      { id: 'thermal_slag', weight: 9, foundrySignature: 'Induction-heated slag rounds' },
      { id: 'arc_capacitor', weight: 8, foundrySignature: 'Stator-coil arc discharge' },
      { id: 'overclocked_servos', weight: 7, foundrySignature: 'High-torque magnetic drive' },
      { id: 'phase_flicker', weight: 6, foundrySignature: 'Ferro-coil micro-displacement pulse' },
      { id: 'volatile_core', weight: 5, foundrySignature: 'Pressurized ferro-crucible rupture' },
      { id: 'split_volley', weight: 4, foundrySignature: 'Dual-nozzle slag splitter' },
      { id: 'signal_jammer', weight: 3, foundrySignature: 'Flux-gate telemetry scramble' },
      { id: 'coolant_leak', weight: 3, foundrySignature: 'Corrosive quench-bath seepage' },
    ],
  },
  amber_dew: {
    zoneId: 'amber_dew',
    canonicalZoneLevel: 11,
    rareUnlockLevel: SECTOR2_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'coolant_leak', weight: 15, foundrySignature: 'Pressurized amber-dew solvent vent' },
      { id: 'volatile_core', weight: 14, foundrySignature: 'Unstable thermal-magnetic plenum core' },
      { id: 'phase_flicker', weight: 13, foundrySignature: 'Resonance-coupled phase shift' },
      { id: 'signal_jammer', weight: 11, foundrySignature: 'Condenser-plenum telemetry jammer' },
      { id: 'vampiric_siphon', weight: 9, foundrySignature: 'Closed-loop fluid reclamation siphon' },
      { id: 'shield_projector', weight: 8, foundrySignature: 'Dielectric condensation barrier' },
      { id: 'thermal_slag', weight: 7, foundrySignature: 'Superheated condensation droplet burst' },
      { id: 'arc_capacitor', weight: 6, foundrySignature: 'Resonance-coil capacitor arc' },
      { id: 'split_volley', weight: 5, foundrySignature: 'Multi-orifice condenser manifold' },
      { id: 'reactive_plating', weight: 5, foundrySignature: 'Amber-encrusted slag plating' },
      { id: 'kinetic_suppressor', weight: 4, foundrySignature: 'High-density fluid drag field' },
      { id: 'overclocked_servos', weight: 3, foundrySignature: 'Over-driven pressure turbine' },
    ],
  },
};
