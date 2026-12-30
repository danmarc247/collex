import { PARADOX_AFFIX_BY_ID } from './craftingParadox/paradoxAffixes.data';
import { AFFIX_COUNT, levelScale } from './tuning';
import type { Affix, Item, Tier } from './types';

export function normalRange(tier: Tier, level: number): readonly [number, number] {
  if (tier === 3 && level < 20) return [2, 2];
  if (tier === 5) return level >= 30 ? [2, 2] : [1, 1];
  if (tier === 6) return [0, 0];
  return AFFIX_COUNT[tier];
}

const crit = 'overcapped_singularity';
const impact = 'unbounded_impact';
const speed = 'redacted_velocity';
const paint = 'ruptured_horizon';
const power = 'entropy_surge';
const time = 'temporal_breach';
const plate = 'redacted_plating';
const drain = 'bleedthrough_leech';

const pairs: Record<string, readonly [string, string]> = {
  rebar_halberd: [power, impact],
  conduit_halberd: [speed, power],
  boom_halberd: [paint, impact],
  shock_baton: [speed, crit],
  taped_shocker: [speed, drain],
  cable_truncheon: [speed, impact],
  pneumatic_shotgun: [power, drain],
  slurry_shotgun: [paint, drain],
  telephoto_rifle: [crit, impact],
  longlens_rifle: [crit, power],
  leaky_floodlight: [paint, power],
  rigged_megaphone: [paint, speed],
  plastic_visor: [crit, impact],
  ranging_optic: [crit, time],
  safety_goggles: [time, plate],
  utility_coat: [plate, drain],
  kevlar_rig: [plate, drain],
  hivis_vest: [plate, drain],
  work_grips: [speed, impact],
  rigging_gloves: [speed, plate],
  foam_mitts: [paint, crit],
  rubber_treads: [time, plate],
  steel_toe_treads: [plate, drain],
  slurry_waders: [time, drain],
  visitor_pass: [time, plate],
  press_credentials: [time, drain],
  unpaid_intern: [plate, drain],
};

export function artifactAffixes(base: string, level: number): Affix[] {
  const pair = pairs[base];
  if (!pair) throw new Error(`Missing Artifact design ${base}`);
  return pair.map((id) => {
    const spec = PARADOX_AFFIX_BY_ID.get(id);
    if (!spec) throw new Error(`Unknown Artifact affix ${id}`);
    return {
      id,
      stat: spec.stat,
      value: Math.round(spec.max * levelScale(level, spec.perLevel)),
      paradox: true,
    };
  });
}

export function fixArtifact(item: Item): void {
  item.affixes = artifactAffixes(item.base, item.level);
  item.effects = [];
  delete item.skillChange;
  delete item.overclock;
  delete item.workshop;
  delete item.drawback;
  delete item.reserveAction;
  if (!item.sockets?.lens && !item.sockets?.cue) item.sockets = null;
}
