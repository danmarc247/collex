/** Sector III: rare affix weights per Zone. */

import { ENEMY_AFFIX_IDS, type EnemyAffixId } from '../../systems/enemyAffixes';
import { SECTOR3_RARE_AFFIX_UNLOCK_LEVEL, type Sector3ZoneId } from './zones.data';

export const SECTOR3_AFFIX_IDS: readonly EnemyAffixId[] = ENEMY_AFFIX_IDS;

export interface Sector3ZoneAffixWeight {
  readonly id: EnemyAffixId;
  readonly weight: number;
  readonly gallerySignature: string;
}

export interface Sector3ZoneAffixPool {
  readonly zoneId: Sector3ZoneId;
  readonly canonicalZoneLevel: 13 | 15 | 17;
  readonly rareUnlockLevel: typeof SECTOR3_RARE_AFFIX_UNLOCK_LEVEL;
  readonly bossAffixCount: 0;
  readonly entries: readonly Sector3ZoneAffixWeight[];
}

export const SECTOR3_ZONE_AFFIX_POOLS: Readonly<Record<Sector3ZoneId, Sector3ZoneAffixPool>> = {
  bloom_gallery: {
    zoneId: 'bloom_gallery',
    canonicalZoneLevel: 13,
    rareUnlockLevel: SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'phase_flicker', weight: 17, gallerySignature: 'UV-aperture optical phase step' },
      { id: 'split_volley', weight: 16, gallerySignature: 'Chromatic prism beam splitter' },
      { id: 'arc_capacitor', weight: 12, gallerySignature: 'High-voltage gallery lamp ballast' },
      { id: 'shield_projector', weight: 11, gallerySignature: 'Polarized Fresnel containment shell' },
      { id: 'signal_jammer', weight: 9, gallerySignature: 'Optic-telemetry carrier scramble' },
      { id: 'overclocked_servos', weight: 8, gallerySignature: 'Stage-rig kinetic actuator overdrive' },
      { id: 'vampiric_siphon', weight: 6, gallerySignature: 'Photovoltaic energy-drain coupler' },
      { id: 'thermal_slag', weight: 5, gallerySignature: 'Superheated UV emitter discharge' },
      { id: 'reactive_plating', weight: 5, gallerySignature: 'Tempered gallery-glass composite' },
      { id: 'kinetic_suppressor', weight: 4, gallerySignature: 'Acoustic-damped gallery field' },
      { id: 'volatile_core', weight: 4, gallerySignature: 'Over-biased xenon capacitor core' },
      { id: 'coolant_leak', weight: 3, gallerySignature: 'Pressurized optical-chiller vent' },
    ],
  },
  triptych_monolith: {
    zoneId: 'triptych_monolith',
    canonicalZoneLevel: 15,
    rareUnlockLevel: SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'shield_projector', weight: 17, gallerySignature: 'Three-panel directional barrier array' },
      { id: 'reactive_plating', weight: 15, gallerySignature: 'Laminated basalt-chrome armor plate' },
      { id: 'kinetic_suppressor', weight: 13, gallerySignature: 'Monolith inertial recoil dampener' },
      { id: 'signal_jammer', weight: 10, gallerySignature: 'Triptych sensor-grid interference' },
      { id: 'phase_flicker', weight: 9, gallerySignature: 'Mirror-plane refraction shift' },
      { id: 'split_volley', weight: 8, gallerySignature: 'Tri-axis collimator emitter' },
      { id: 'arc_capacitor', weight: 7, gallerySignature: 'Panel-bus high-voltage surge' },
      { id: 'vampiric_siphon', weight: 6, gallerySignature: 'Capacitive hull-repair tap' },
      { id: 'overclocked_servos', weight: 5, gallerySignature: 'Heavy-gantry servo overdrive' },
      { id: 'volatile_core', weight: 4, gallerySignature: 'Unstable monolith capacitor bank' },
      { id: 'thermal_slag', weight: 3, gallerySignature: 'Fused optical-slag discharge' },
      { id: 'coolant_leak', weight: 3, gallerySignature: 'Ruptured cryogenic mirror-chiller' },
    ],
  },
  polarized_prism: {
    zoneId: 'polarized_prism',
    canonicalZoneLevel: 17,
    rareUnlockLevel: SECTOR3_RARE_AFFIX_UNLOCK_LEVEL,
    bossAffixCount: 0,
    entries: [
      { id: 'split_volley', weight: 16, gallerySignature: 'Ruby-chevron tri-beam diffraction' },
      { id: 'arc_capacitor', weight: 15, gallerySignature: 'Polarized laser-bus arc discharge' },
      { id: 'volatile_core', weight: 13, gallerySignature: 'Critical prism-resonator rupture' },
      { id: 'phase_flicker', weight: 11, gallerySignature: 'High-frequency polarization blink' },
      { id: 'shield_projector', weight: 10, gallerySignature: 'Chrome-dreadnought refractive dome' },
      { id: 'signal_jammer', weight: 8, gallerySignature: 'Broadband optical lock disruption' },
      { id: 'overclocked_servos', weight: 7, gallerySignature: 'Precision-gimbal pursuit overdrive' },
      { id: 'vampiric_siphon', weight: 6, gallerySignature: 'Coherent-beam energy siphon' },
      { id: 'thermal_slag', weight: 5, gallerySignature: 'Focused ruby-beam thermal ignition' },
      { id: 'reactive_plating', weight: 4, gallerySignature: 'Mirror-alloy reactive laminate' },
      { id: 'kinetic_suppressor', weight: 3, gallerySignature: 'Polarized momentum baffle' },
      { id: 'coolant_leak', weight: 2, gallerySignature: 'Laser-cavity dielectric vent' },
    ],
  },
};
