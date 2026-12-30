import type { SampleDef, SampleGroup } from './types.ts';

const cue = (group: SampleGroup, gain: number): SampleDef => ({ scope: 'core', group, variants: 4, gain });
export const COMBAT_SAMPLES: Readonly<Record<string, SampleDef>> = {
  swing_halberd: cue('swing', 0.84),
  swing_baton: cue('swing', 0.78),
  swing_floodlight: cue('swing', 0.72),
  swing_megaphone: cue('swing', 0.74),
  shot_shotgun: cue('shot', 0.96),
  shot_rifle: cue('shot', 0.86),
  hit_armour_light: cue('hit', 0.55),
  hit_armour_heavy: cue('hit', 0.72),
  hit_armour_crit: cue('hit', 0.85),
  hit_flesh_light: cue('hit', 0.55),
  hit_flesh_heavy: cue('hit', 0.72),
  hit_flesh_crit: cue('hit', 0.85),
  hit_shield_light: cue('hit', 0.55),
  hit_shield_heavy: cue('hit', 0.72),
  hit_shield_crit: cue('hit', 0.85),
  passive_deflect: cue('guard', 0.85),
  dodge: cue('guard', 0.77),
  stagger: cue('guard', 0.72),
  explosion: cue('blast', 0.95),
  splat: cue('blast', 0.78),
  hit_shock: cue('hit', 0.71),
};
