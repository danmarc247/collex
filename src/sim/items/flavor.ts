import type { EffectId, StatKey, Tier } from './types';

/** Player-facing item text. Placeholders: {n} serial, {n2} second serial, {k} crew code, {t} take number. */

export const T2_PREFIXES = [
  'Taped',
  'Patched',
  'Scavenged',
  'Rewired',
  'Re-Gaffed',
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

export const T5_SUFFIX = ['Take {t}', 'Cut {t}', 'Reel {t}', 'Slate {t}'];
export const T6_NAMES = [
  '{base} of the Unpaid Intern',
  '{base} [REDACTED]',
  '{base} (Unscripted)',
  'Focal Length: {base}',
  'Off-Camera {base}',
  '{base} of No Fixed Scene',
];

export const TELLS: Record<Tier, string[]> = {
  1: [
    'Serial {n} matches the crowd-control drone that just walked past you.',
    'Stamped DR-{n}. The drones in the corridor carry the same number.',
    'Factory finish. Serial {n} is also printed on three drones and a fire extinguisher.',
    'Issued to nobody. Serial {n} belongs to a drone on Level 2.',
    'Standard issue. The serial plate reads {n}, and so does the drone watching you.',
    'Inventory tag {n}. A drone in Sector 4 is registered under the same tag.',
    'Wrapped in plastic. Serial {n}, same as the patrol unit on the catwalk.',
    'Property of the Ministry, serial {n}. The drones call it "ours".',
  ],
  2: [
    '"Scavenged" from a ditch. The Ministry QA sticker is still wet. Batch {n}.',
    'Improvised by someone who passed inspection on {n} of 12 points. QA sticker: fresh.',
    'Tape-wrapped by hand. Underneath, a QA sticker dated yesterday.',
    'Salvaged, allegedly. Ministry QA stamp {n}, applied after the alleged salvage.',
    'The repair is genuine. The QA sticker above it says PASSED, in the Ministry font.',
    'Hand-modified, then inspected, then hand-modified again. Sticker {n} is crooked.',
    'A found object with a barcode. The barcode scans as a purchase order.',
    'Marked "SCAVENGED" in marker. The marker is the Ministry\u2019s own brand.',
  ],
  3: [
    'Margin note: "Wait for {k} to clear the doorway before popping smoke."',
    'Script note: "{k} drops this at the line. Do not improvise."',
    'Margin note: "Cell leader enters stage left, exits stage left. Same door."',
    'Script note, page {n}: "The defector is supposed to lose this. Make it look hard."',
    'Handwritten: "Cue {k} on the second whistle. Not the first."',
    'Script note: "Dissent beat. Keep it under 90 seconds."',
    'Margin note: "If {k} asks, you never saw this prop."',
    'Rehearsal note: "Defectors get the good gear so the audience believes it."',
  ],
  4: [
    'Equipping this changes how the vendors greet you. Scene {n} has been rewritten around it.',
    'Credited in the end titles. Nobody can find the title sequence.',
    'A signature prop. The merchant looks at it, then at you, then at a clipboard.',
    'Billed above the title. The vendors stand up when you carry it.',
    'It has a call sheet of its own. You are on it.',
    'The Optics Technician lowers his goggles to inspect it. He says nothing and charges more.',
  ],
  5: [
    'A Rig Frame: brushed titanium, bolted together with duct tape. Take {t} of the shot.',
    'The frame hums at the pitch of a rehearsal bell. Reel {t}.',
    'Director\u2019s note on the frame: "More of this, less of that." Take {t}.',
    'Duct tape over titanium. The sockets are labelled LENS and CUE in a very steady hand.',
    'Three linked sockets, one of them already apologizing. Slate {t}.',
  ],
  6: [
    'The tooltip rewrites itself while you read it. The last version was kinder.',
    'This item was cut from the final edit. It is still here.',
    'Serial number: [REDACTED]. Scene: [REDACTED]. Status: unscripted.',
    'Nobody wrote this. Nobody is credited. It fits your hand exactly.',
    'It flickers between a model and a wireframe cube. The cube looks more honest.',
    'You were not supposed to find this. The crew pretends they did not see.',
  ],
};

export const GEM_TELLS: Record<string, string[]> = {
  lens: [
    'A cracked stage light, repurposed. The label still says "do not look directly".',
    'Ground glass from a prism cart. Smudged with a thumbprint from {k}.',
    'Shader mod, hand-polished. Sticker on the back: "Colour is a choice."',
  ],
  cue: [
    'A cue card sealed in resin. The stage direction has been crossed out twice.',
    'A clipboard page folded into a cube. Cue {k}, written very small.',
    'Timing chip from a talkback pack. Someone has written "LATE" on it.',
  ],
};

export const BRICK_NAME = 'Prop Brick';
export const BRICK_TELLS = [
  'Painted foam. It is not worth anything. When picked up, it plays a very small sad trombone.',
  'A prop brick. The trombone sound when you pick it up is technically a sound effect.',
  'Worthless. The vending machine seems proud of it. Sad trombone.',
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
    name: 'The Boom Operator\u2019s Regret',
    base: 'boom_halberd',
    effect: 'cardboard_decoy',
    flavor: 'Dash leaves a cardboard decoy that draws aggro for 2 seconds. It has your haircut.',
  },
  {
    name: 'Continuity Error',
    base: 'conduit_halberd',
    effect: 'cardboard_decoy',
    flavor: 'It was in the previous shot, and now it is in your hand. Nobody will confirm either.',
  },
  {
    name: 'Static Debt Collector',
    base: 'shock_baton',
    effect: 'static_debt',
    flavor: 'Hits build charge that detonates in noisy blue sparks. The invoice is addressed to you.',
  },
  {
    name: 'Apology Prod',
    base: 'cable_truncheon',
    effect: 'static_debt',
    flavor: 'Every strike comes with a printed apology. The receipt is on the floor.',
  },
  {
    name: 'Hero Prop Slug Gun',
    base: 'pneumatic_shotgun',
    effect: 'cardboard_decoy',
    flavor: 'Used in the finale of a scene that has not been shot yet. The decoy it leaves is very good.',
  },
  {
    name: 'Focal Length: Adequate',
    base: 'telephoto_rifle',
    effect: 'cardboard_decoy',
    flavor: 'The lens was calibrated for a different actor. It works anyway.',
  },
  {
    name: 'Union Megaphone',
    base: 'rigged_megaphone',
    effect: 'static_debt',
    flavor: 'Broadcasts a charge into whatever you shout at. Overtime is not included.',
  },
  {
    name: 'Stunt Double\u2019s Visor',
    base: 'ranging_optic',
    effect: 'cardboard_decoy',
    flavor: 'The rim is scuffed on the inside, as if worn by someone who also gets hit for you.',
  },
  {
    name: 'Last Reel Overcoat',
    base: 'utility_coat',
    effect: 'cardboard_decoy',
    flavor: 'Pockets full of unspent scenes. The vendors treat you like a lead.',
  },
  {
    name: 'Best Boy\u2019s Grips',
    base: 'rigging_gloves',
    effect: 'static_debt',
    flavor: 'Hold anything for long enough and it becomes a cue. Your grip is credited.',
  },
  {
    name: 'Proxy Frame\u2019s Sneakers',
    base: 'rubber_treads',
    effect: 'cardboard_decoy',
    flavor: 'Worn by someone who looks exactly like you, but gets paid. They leave decoys.',
  },
  {
    name: 'Lifetime Pass',
    base: 'visitor_pass',
    effect: 'cardboard_decoy',
    flavor: 'Valid for the duration of the production. The expiry date is also the production date.',
  },
];

/* ---------- effect and stat text ---------- */

export const EFFECT_TEXT: Record<EffectId, string> = {
  sodium_overdrive:
    'Sodium Overdrive: crits leave a permanent amber smear. Its glare keeps normal enemies from attacking for a moment.',
  chromatic_shearing: 'Chromatic Shearing: attacks hit three times at reduced damage.',
  industrial_cyan: 'Industrial Cyan: your paint is cyan and speeds you up.',
  monochrome_bleach: 'Monochrome Bleach: your paint is white and kills raise more Compliance.',
  missed_mark: 'Missed Mark: enemies that hit your dodge shadow freeze and apologize.',
  budget_cut: 'Budget Cut: 5 kills in 3 s turn the next pack into painted cardboard (fragile).',
  second_take: 'Second Take: every 4 s, a slain normal enemy returns as a decoy that bursts into paint.',
  cut_to_black: 'Cut to Black: crit kills leave a black void tile.',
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
};

export const STAT_LABEL: Record<StatKey, string> = {
  damage: 'Damage',
  damagePct: 'Damage',
  armor: 'Armor',
  retention: 'Audience Retention',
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
