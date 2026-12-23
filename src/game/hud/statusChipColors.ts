/** Accent colour of each ailment and passive chip, as a role of the active skin. */
import type { AilmentId } from '../../sim/systems/ailments';
import type { SurvivalPassiveId } from '../../sim/systems/survivalPassives';

export const AILMENT_ACCENT_COLOR: Readonly<Record<AilmentId, string>> = Object.freeze({
  burn: 'var(--ui-status-burn)',
  poison: 'var(--ui-status-poison)',
  shock: 'var(--ui-status-shock)',
});

export const PASSIVE_ACCENT_COLOR: Readonly<Record<SurvivalPassiveId, string>> = Object.freeze({
  emergency_capacitor: 'var(--ui-accent-primary)',
  reactive_carapace: 'var(--ui-accent-warn)',
  kinetic_siphon: 'var(--ui-status-poison)',
  thermal_grounding: 'var(--ui-status-cold)',
  evade_phase: 'var(--ui-accent-primary)',
  adrenaline_surge: 'var(--ui-accent-warn)',
  auto_stim_injector: 'var(--ui-status-poison)',
  reinforced_bulkhead: 'var(--ui-status-cold)',
});
