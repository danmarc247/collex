/** Ailment names and the effect texts of the survival passives. */

import type { AilmentId } from '../../../../../sim/systems/ailments';
import type { SurvivalPassiveId } from '../../../../../sim/systems/survivalPassives';

export const AILMENT_LABELS: Readonly<Record<AilmentId, string>> = {
  burn: 'BURN',
  poison: 'POISON',
  shock: 'SHOCK',
};

export const PASSIVE_EFFECT_SUMMARIES: Readonly<Record<SurvivalPassiveId, string>> = {
  emergency_capacitor: 'Cheat-death at 15% HP + 50% HP shield (45.0s CD)',
  reactive_carapace: 'On hit: +8 Armor & +7% DR per stack (max 5 stacks / 35% DR)',
  kinetic_siphon: 'Crit +3 HP/+6 Shield · Kill +6 HP/+12 Shield',
  thermal_grounding: '-30% Ailment buildup & -25% DoT tick damage',
  evade_phase: '1.5s post-dodge: 30% DR & 1 projectile deflection',
  adrenaline_surge: 'Below 35% HP: +25% Move Speed, +40% Energy Regen, 1.5x Dodge CD rate',
  auto_stim_injector: 'Below 20% HP: auto-triggers Stim (10.0s CD)',
  reinforced_bulkhead: 'Cover/stillness regenerates Over-Shield up to 30% HP',
};
