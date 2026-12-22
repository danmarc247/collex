/** Bonuses of the Lens and Cue pairs. */

import type { Stats } from '../types';
import type { CueEffectId, LensEffectId } from './constants';

export type SynergyGrade = 'signature' | 'harmonic';

export interface SocketPairSynergyExtra {
  readonly thermalConversionPct: number;
  readonly energyRegenPct: number;
  readonly compliancePct: number;
  readonly overcritDamagePct: number;
}

export interface SocketPairSynergy {
  readonly id: string;
  readonly name: string;
  readonly lens: LensEffectId;
  readonly cue: CueEffectId;
  readonly grade: SynergyGrade;
  readonly stats: Readonly<Stats>;
  readonly extra: SocketPairSynergyExtra;
  readonly summary: string;
}

const makeSynergy = (
  id: string,
  name: string,
  lens: LensEffectId,
  cue: CueEffectId,
  grade: SynergyGrade,
  stats: Readonly<Stats>,
  extra: Partial<SocketPairSynergyExtra>,
  summary: string,
): SocketPairSynergy => ({
  id,
  name,
  lens,
  cue,
  grade,
  stats,
  extra: {
    thermalConversionPct: extra.thermalConversionPct ?? 0,
    energyRegenPct: extra.energyRegenPct ?? 0,
    compliancePct: extra.compliancePct ?? 0,
    overcritDamagePct: extra.overcritDamagePct ?? 0,
  },
  summary,
});

export const SOCKET_PAIR_SYNERGIES: readonly SocketPairSynergy[] = [
  // Sodium Overdrive pairs
  makeSynergy(
    'amber_freeze',
    'Amber Freeze',
    'sodium_overdrive',
    'missed_mark',
    'harmonic',
    { attackSpeedPct: 6, cooldownPct: 8, splatterPct: 12 },
    { thermalConversionPct: 10 },
    'Sodium smears chill dodge-struck targets longer and extend thermal splatter.',
  ),
  makeSynergy(
    'kiln_reduction',
    'Kiln Reduction',
    'sodium_overdrive',
    'budget_cut',
    'harmonic',
    { damagePct: 12, attackSpeedPct: 8, scripPct: 10 },
    { thermalConversionPct: 10 },
    'Fragile packs ignite under sodium floodlight, amplifying thermal burst and scrip yield.',
  ),
  makeSynergy(
    'hot_standin',
    'Hot Proxy Frame',
    'sodium_overdrive',
    'second_take',
    'harmonic',
    { splatterPct: 18, attackSpeedPct: 8, leechPct: 2 },
    { thermalConversionPct: 10 },
    'Second Take decoys detonate in amber paint that returns Retention on hit.',
  ),
  makeSynergy(
    'eclipse_burn',
    'Eclipse Burn',
    'sodium_overdrive',
    'cut_to_black',
    'signature',
    { critDamagePct: 35, attackSpeedPct: 10, splatterPct: 20 },
    { thermalConversionPct: 15, energyRegenPct: 10 },
    'Signature pair: amber crits superheat Cut to Black void tiles and offset energy drain.',
  ),

  // Chromatic Shearing pairs
  makeSynergy(
    'triple_feint',
    'Triple Feint',
    'chromatic_shearing',
    'missed_mark',
    'harmonic',
    { critPct: 6, cooldownPct: 10, dodgeDistancePct: 10 },
    {},
    'Three-hit shear ripples around your dodge shadow for faster evasion recovery.',
  ),
  makeSynergy(
    'razor_props',
    'Razor Props',
    'chromatic_shearing',
    'budget_cut',
    'harmonic',
    { damagePct: 14, critPct: 5, staggerPct: 15 },
    {},
    'Multi-hit shearing shatters fragile Budget Cut packs in a single volley.',
  ),
  makeSynergy(
    'double_exposure',
    'Double Exposure',
    'chromatic_shearing',
    'second_take',
    'signature',
    { attackSpeedPct: 12, critPct: 8, critDamagePct: 25 },
    { overcritDamagePct: 20 },
    'Signature pair: sheared attacks echo through Second Take decoys for cascading crits.',
  ),
  makeSynergy(
    'prism_void',
    'Prism Void',
    'chromatic_shearing',
    'cut_to_black',
    'harmonic',
    { critPct: 7, critDamagePct: 30, splatterPct: 15 },
    { overcritDamagePct: 15 },
    'Every third sheared strike deepens void crit multipliers.',
  ),

  // Industrial Cyan pairs
  makeSynergy(
    'cyan_ghost',
    'Cyan Ghost',
    'industrial_cyan',
    'missed_mark',
    'signature',
    { moveSpeedPct: 10, cooldownPct: 14, dodgeDistancePct: 15 },
    { energyRegenPct: 10 },
    'Signature pair: cyan slicks accelerate dodge cycling and freeze pursuing shadows.',
  ),
  makeSynergy(
    'assembly_line',
    'Assembly Line',
    'industrial_cyan',
    'budget_cut',
    'harmonic',
    { moveSpeedPct: 8, attackSpeedPct: 8, scripPct: 12 },
    {},
    'Sprint speed across cyan paint chains packs directly into Budget Cut windows.',
  ),
  makeSynergy(
    'wet_rehearsal',
    'Wet Rehearsal',
    'industrial_cyan',
    'second_take',
    'harmonic',
    { moveSpeedPct: 8, splatterPct: 16, leechPct: 2 },
    {},
    'Slain Proxy Frames burst into high-slip cyan puddles that sustain momentum.',
  ),
  makeSynergy(
    'neon_blackout',
    'Neon Blackout',
    'industrial_cyan',
    'cut_to_black',
    'harmonic',
    { critDamagePct: 25, moveSpeedPct: 10, attackSpeedPct: 6 },
    { energyRegenPct: 5 },
    'Cyan acceleration keeps pressure high despite Cut to Black energy draw.',
  ),

  // Monochrome Bleach pairs
  makeSynergy(
    'stark_still',
    'Stark Still',
    'monochrome_bleach',
    'missed_mark',
    'harmonic',
    { armor: 12, cooldownPct: 10, critDamagePct: 18 },
    { compliancePct: 10 },
    'Bleached shadows lock targets in place while hardening your stance.',
  ),
  makeSynergy(
    'redacted_print',
    'Redacted Print',
    'monochrome_bleach',
    'budget_cut',
    'signature',
    { damagePct: 18, scripPct: 18, critDamagePct: 25 },
    { compliancePct: 20 },
    'Signature pair: white-out kills accelerate Compliance and strip enemy durability.',
  ),
  makeSynergy(
    'ghost_reel',
    'Ghost Reel',
    'monochrome_bleach',
    'second_take',
    'harmonic',
    { splatterPct: 20, critDamagePct: 20, detection: 3 },
    { compliancePct: 15 },
    'Bleached Proxy Frames burst in pale slurry that widens cue clarity and Compliance.',
  ),
  makeSynergy(
    'silver_halide',
    'Silver Halide',
    'monochrome_bleach',
    'cut_to_black',
    'harmonic',
    { critDamagePct: 40, critPct: 6 },
    { compliancePct: 15, overcritDamagePct: 15 },
    'High-contrast bleach and void frames push critical multipliers to extremes.',
  ),
];

export const SOCKET_PAIR_SYNERGY_BY_KEY: ReadonlyMap<string, SocketPairSynergy> = new Map(
  SOCKET_PAIR_SYNERGIES.map((s) => [`${s.lens}+${s.cue}`, s]),
);
