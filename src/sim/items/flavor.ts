import type { EffectId, StatKey, Tier } from './types';

/** Player-facing item text. Placeholders: {n} serial, {n2} second serial, {k} crew code, {t} batch number. */

export const T2_PREFIXES = [
  'Taped',
  'Patched',
  'Scavenged',
  'Rewired',
  'Re-Soldered',
  'Hand-Labelled',
  'Reclaimed',
  'Shimmed',
];

export const T3_PREFIXES = [
  'Contraband',
  'Off-Book',
  'Unsanctioned',
  'Cell Leader\u2019s',
  'Smuggled',
  'Deniable',
  'Back-Channel',
  'Defector\u2019s',
];

export const T5_SUFFIX = ['Batch {t}', 'Lot {t}', 'Series {t}', 'Unit {t}'];
export const T6_NAMES = [
  '{base} of the Unpaid Intern',
  '{base} [REDACTED]',
  '{base} (Unregistered)',
  'Null Index: {base}',
  'Off-Grid {base}',
  '{base} of No Fixed Address',
];

export const TELLS: Record<Tier, string[]> = {
  1: [
    'STAMP: DR-{n} / CORRIDOR PATROL',
    'Die-stamped DR-{n}, same plate riveted to the corridor drones.',
    'Manifest #{n}: one unit, three drones, one wall extinguisher \u2014 shared die.',
    'Unassigned bin, plate {n} \u2014 cross-listed to Level 2 patrol.',
    'Fresh out of factory oil; serial {n} matches the drone idling overhead.',
    'TAG {n} // SECTOR 4 DRONE POOL',
    'Still sealed in cloudy polythene, serial {n} identical to the catwalk chassis.',
    'Ministry stencil {n} under chipped grey enamel.',
  ],
  2: [
    'QA-PASSED // BATCH {n} (INK STILL TACKY)',
    'Bench check {n}/12 \u2014 hand-wired lead, fresh Ministry pass seal on the seam.',
    'Three turns of cloth tape over a QA sticker dated yesterday.',
    'Ditch salvage \u2014 stamped QA-{n} after the mud dried.',
    'Honest solder work under a crooked PASSED decal in Ministry type.',
    'Re-drilled, signed off on ticket {n}, then shimmed again with brass foil.',
    'Scuffed housing with a crisp purchase-order barcode stuck across the grip.',
    '"SCAVENGED" in broad felt-tip \u2014 Ministry supply ink, indelible black.',
  ],
  3: [
    'Margin pencil: "wait till {k} clears the hatch, then pop smoke."',
    'DROP SPEC // {k} LEAVES AT LINE \u2014 NO IMPROVISING',
    'Scratched inside the battery lid: left door in, left door out, same door.',
    'Dispatch p.{n} \u2014 defector loses unit at barricade; keep pursuit believable.',
    'Grease-pencil on strap: "{k} \u2014 second whistle, not first."',
    'DRILL MEMO: DISSENT EXERCISE / 90s CAP',
    'Corner note: if {k} asks, this serial never left the crate.',
    'Rationed to defectors on purpose so the district buys the hardware.',
  ],
  4: [
    '(Price sheet {n} updated on sight.)',
    'Asset register ref: file missing.',
    'Counter clerk checks the serial twice, then reaches for the other clipboard.',
    'Cleared above your grade; vendors straighten up when it hits the counter.',
    'Assigned its own duty roster, with your code pencilled in.',
    'The Optics Technician lowers his goggles, says nothing, and marks the price up.',
  ],
  5: [
    'Brushed titanium frame cinched with duct tape \u2014 Batch {t}.',
    'SERIES {t} // HARMONIC HUM AT SHIFT-BELL PITCH',
    'Inspector chalk on the spar: "more of this, less of that" (Batch {t}).',
    'Grey tape over milled titanium, LENS and CUE scribed beside the sockets in a steady hand.',
    'LOT {t} \u2014 three linked sockets, one collar already scorched.',
  ],
  6: [
    'E-ink data plate rewriting itself mid-glance, colder every revision.',
    'STRUCK FROM INVENTORY // PRESENT',
    'SERIAL: [REDACTED] / ORIGIN: [REDACTED] / UNREGISTERED',
    'No requisition, no signature, balanced to the exact span of your knuckles.',
    'Alloy grain shifting between two metals, one absent from the metallurgical wall chart.',
    'Patrol sweeps straight over it without logging a contact.',
  ],
};

export const GEM_TELLS: Record<string, string[]> = {
  lens: [
    'Cracked floodlamp glass, housing warning still legible: DO NOT LOOK DIRECTLY.',
    'Hand-ground prism glass, oily thumbprint from {k} along the bevel.',
    'Polished filter blank with a peeling label \u2014 "Colour is a choice."',
  ],
  cue: [
    'Order chip potted in cloudy resin, instruction line scored out twice.',
    'Folded clipboard slip, {k} inked in millimeter capitals along the crease.',
    'Radio-pack timer board with LATE scratched into the solder mask.',
  ],
};

export const BRICK_NAME = 'Foam Brick';
export const BRICK_TELLS = [
  'Painted high-density foam with a tiny reed horn inside that wheezes a sad trombone when lifted.',
  'Hollow foam brick, zero resale value, miniature brass trombone rattling loose in the core.',
  'VENDING PRIZE // FOAM BRICK (SAD TROMBONE INCLUDED)',
];

export const CREW_CODES = ['K-04', 'K-11', 'G-02', 'M-17', 'S-03', 'A-09', 'F-21', 'R-06'];

/* ---------- relics ---------- */

export interface RelicDef {
  name: string;
  base: string;
  effect: EffectId;
  flavor: string;
}

export const RELICS: readonly RelicDef[] = [
  {
    name: 'The Signal Rigger\u2019s Regret',
    base: 'boom_halberd',
    effect: 'cardboard_decoy',
    flavor: 'Leaves a corrugated cardboard decoy trimmed to your exact silhouette on dodge.',
  },
  {
    name: 'Checksum Error',
    base: 'conduit_halberd',
    effect: 'cardboard_decoy',
    flavor:
      'Logged out of last Tuesday\u2019s count and sitting warm in your grip, unconfirmed by either office.',
  },
  {
    name: 'Static Debt Collector',
    base: 'shock_baton',
    effect: 'static_debt',
    flavor:
      'Copper windings smell of ozone; every impact builds toward a blue-arc discharge billed to your ledger.',
  },
  {
    name: 'Apology Prod',
    base: 'cable_truncheon',
    effect: 'static_debt',
    flavor: 'Thermal paper jammed in the pommel spits an automated apology slip with every strike.',
  },
  {
    name: 'Decommissioned Slug Gun',
    base: 'pneumatic_shotgun',
    effect: 'cardboard_decoy',
    flavor:
      'Pulled from service over an unfiled corridor incident, still dropping an uncannily steady decoy.',
  },
  {
    name: 'Focal Length: Adequate',
    base: 'telephoto_rifle',
    effect: 'cardboard_decoy',
    flavor: 'Crosshair ground for a narrower bridge of the nose, serviceable if you squint.',
  },
  {
    name: 'Union Megaphone',
    base: 'rigged_megaphone',
    effect: 'static_debt',
    flavor: 'Dented aluminum bell packs a stray capacitor charge into every blast \u2014 overtime excluded.',
  },
  {
    name: 'Body Double\u2019s Visor',
    base: 'ranging_optic',
    effect: 'cardboard_decoy',
    flavor: 'Sweat-darkened foam along the inner rim, worn smooth by someone who absorbs hits for you.',
  },
  {
    name: 'Last Shift Overcoat',
    base: 'utility_coat',
    effect: 'cardboard_decoy',
    flavor: 'Lining heavy with unredeemed ration slips and chalk dust from the loading bay.',
  },
  {
    name: 'Line Rigger\u2019s Grips',
    base: 'rigging_gloves',
    effect: 'static_debt',
    flavor: 'Palm leather grooved from a decade of cable pulls; your grip pattern is already on file.',
  },
  {
    name: 'Proxy Frame\u2019s Sneakers',
    base: 'rubber_treads',
    effect: 'cardboard_decoy',
    flavor: 'Vulcanized soles scuffed to your stride by a paid lookalike, leaving a trailing decoy.',
  },
  {
    name: 'Lifetime Pass',
    base: 'visitor_pass',
    effect: 'cardboard_decoy',
    flavor: 'Laminated badge punched with a pre-printed expiry date.',
  },
];

/* ---------- effect and stat text ---------- */

export const EFFECT_TEXT: Record<EffectId, string> = {
  sodium_overdrive:
    'Sodium Overdrive: crits leave a permanent amber smear. Its glare keeps normal enemies from attacking for a moment.',
  chromatic_shearing: 'Chromatic Shearing: each melee strike hits three times, for 40 % of its damage each.',
  industrial_cyan: 'Industrial Cyan: your paint is cyan and speeds you up.',
  monochrome_bleach: 'Monochrome Bleach: your paint is white and kills raise more Compliance.',
  missed_mark: 'Missed Mark: enemies that hit your dodge shadow freeze and apologize.',
  budget_cut: 'Austerity: 5 kills in 3 s turn the next pack into painted cardboard (fragile).',
  second_take: 'Afterimage: every 4 s, a slain normal enemy returns as a decoy that bursts into paint.',
  cut_to_black: 'Blackout: crit kills leave a black void tile.',
  cardboard_decoy: 'Dodge leaves a cardboard decoy that draws aggro for 2 seconds.',
  static_debt: 'Static Debt: hits with any weapon build extra charge that detonates in blue sparks.',
  mirror_clause:
    'Mirror Clause: the third hit of a combo strikes again from the opposite side for half damage.',
  blot_treads: 'Blot Treads: a dodge that crosses paint staggers normal enemies within 1 m of its path.',
  feedback_loop: 'Feedback Loop: a skill that hits 4 or more enemies gets back half its remaining cooldown.',
  dead_channel:
    'Dead Channel: after 1 s without moving, your next skill first pulls normal enemies within 5 m by 2 m.',
  load_bearing_line:
    'Load-Bearing Line: a critical hit leaves a line to the target for 2 s. It staggers each normal enemy that crosses it once.',
  blueprint_harness:
    'Blueprint Harness: losing 30 % of your maximum health within 1 s blocks projectiles for 1.5 s. Once every 10 s.',
  clean_acquittal:
    'Clean Acquittal: when an attack passes through your dodge, you can dodge again at once. Once every 3 s.',
  opposite_poles:
    'Opposite Poles: a weapon hit on a normal enemy pulls the nearest other one within 4 m into it and staggers both. Once every 2.5 s.',
  overflow_valve:
    'Overflow Valve: a slain enemy passes its ailments to the nearest enemy within 4 m. Once every 1.5 s. What was passed on is not passed on again.',
  uv_reserve:
    'Ultraviolet Reserve: after 1.5 s without a weapon hit or skill, your next weapon hit also strikes up to 3 enemies within 6 m behind the target for half damage.',
  three_party_accord:
    'Three-Party Accord: three attacks within 3 s that each have a different nearest target stagger those three, unless they are elites or bosses. Once every 3 s.',
  return_angle: 'Return Angle: your shots bounce off a wall once.',
  blank_allowance:
    'Blank Allowance: a stim erases enemy shots within 6 m and pushes normal enemies within 4 m away by 3 m.',
  plotted_course:
    'Plotted Course: after you run 8 m without stopping, your next weapon hit throws a normal enemy 4 m and staggers the normal enemies it passes.',
  frost_escrow:
    'Frost Escrow: every 2 s, a slain normal enemy leaves a column of ice for 3 s that stops enemy shots. Yours pass. At most 2 stand at once.',
};

export const STAT_LABEL: Record<StatKey, string> = {
  damage: 'Damage',
  damagePct: 'Damage',
  armor: 'Armor',
  retention: 'Retention',
  caffeine: 'Caffeine',
  critPct: 'Crit Chance',
  critDamagePct: 'Crit Damage',
  attackSpeedPct: 'Attack Speed',
  moveSpeedPct: 'Move Speed',
  dodgeDistancePct: 'Dodge Distance',
  cooldownPct: 'Dodge Cooldown Refund',
  leechPct: 'Leech',
  splatterPct: 'Splatter Spread',
  scripPct: 'Scrip Found',
  detection: 'UI Clarity',
  stillCritPct: 'Crit Damage while still',
  staggerPct: 'Stagger Build-up',
  resistBurnPct: 'Burn Resistance',
  resistPoisonPct: 'Poison Resistance',
  resistShockPct: 'Shock Resistance',
};

export const STRINGS = {
  noEffects: '',
  calibration: 'Rig Calibration +{n}',
  lensSocket: 'Lens socket: {v}',
  cueSocket: 'Cue socket: {v}',
  empty: 'empty',
  paradox: '(paradox)',
  brickLine: 'Worth nothing.',
} as const;
