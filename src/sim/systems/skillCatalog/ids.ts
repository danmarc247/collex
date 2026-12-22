/** Categories, archetypes and ids of the 16 active skills, and the ailments they use. */

import type { AilmentId } from '../ailments';

export const SKILL_CATEGORIES = ['offensive', 'mobility', 'control', 'defensive'] as const;
export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const ACTIVE_SKILL_ARCHETYPES = [
  'space_cc',
  'elemental_overdrive',
  'mobility_deception',
  'telemetry_breaker',
] as const;
export type ActiveSkillArchetype = (typeof ACTIVE_SKILL_ARCHETYPES)[number];

export const ACTIVE_SKILL_IDS = [
  'gravity_well_sink',
  'cryo_bulkhead_stasis_dome',
  'magnetic_scrap_vortex',
  'kinetic_repulsor_slam',
  'arc_chain_singularity',
  'slag_meltdown_nova',
  'corrosive_slurry_trench',
  'thermal_lance_sweep',
  'phase_shift_decoy_detonation',
  'optic_mirror_clone',
  'voltage_tether',
  'blink_strike_execution',
  'telemetry_time_dilation',
  'emp_blackout_pulse',
  'capacitor_overdrive_surge',
  'orbital_rail_lock',
] as const;

export type ActiveSkillId = (typeof ACTIVE_SKILL_IDS)[number];

export type SkillAilmentId = AilmentId | 'cryo';

export type AilmentReactionId = 'shatter' | 'overload' | 'volatile_slag' | 'thermal_shock';
