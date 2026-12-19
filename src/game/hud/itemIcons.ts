/**
 * Item icons (OpenSpec change item-icons): an original line-icon set, one drawing per item base,
 * lens gem, cue core and the prop brick, plus a dashed placeholder per equipment slot.
 *
 * Design language (openspec/changes/item-icons/design.md): 24 x 24 grid, drawing inside 2..22,
 * one 1.25 hairline in currentColor, square caps, miter joins, non-scaling stroke, at most one
 * small solid accent, one measurement mark (a three-tick scale in the lower right corner).
 * Weapons are side profiles on a rising 30 degree diagonal: they are drawn in a local frame
 * (s along the weapon, t across it, +t below) and turned onto the diagonal once, at load.
 * Gear is a front elevation about x = 12; gems are plan views inside a hex outline.
 *
 * The table is plain data; `itemIcon` and `slotIcon` build SVG elements with createElementNS.
 */
import './itemIcons.css';
import { BASES, GEMS, PROP_BRICK_BASE } from '../../sim/items/bases';
import { TIER_COLORS } from '../../sim/items/tuning';
import type { Item, ItemKind, ItemSlot, WeaponClass } from '../../sim/items/types';
import { ITEM_SLOTS } from '../../sim/items/types';
import { svg } from './dom';
import { cssColor } from './icons';
import { STR } from './strings';

export interface IconCircle {
  cx: number;
  cy: number;
  r: number;
}

export interface IconData {
  /** Base id, or `slot:<slot>` for a placeholder. */
  key: string;
  /** Stroked path, absolute commands only. */
  d: string;
  /** Stroked circles (only where the object is round). */
  circles: IconCircle[];
  /** The one solid accent: a closed path or a circle. */
  accent: { d: string } | IconCircle | null;
  /** Empty-slot placeholders are drawn dashed. */
  dashed: boolean;
  /** The drawing without the measurement mark; shown below `MARK_MIN_PX`, where the mark is noise. */
  body: string;
}

/* ---------- geometry helpers ---------- */

const COS = Math.cos(Math.PI / 6);
const SIN = 0.5;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Local weapon frame to the 24 x 24 grid: rising 30 degrees, centred on (12, 12). */
function toGrid(s: number, t: number): [number, number] {
  return [r2(12 + s * COS + t * SIN), r2(12 - s * SIN + t * COS)];
}

/** Turn a local path (absolute M, L, C, Z only) onto the diagonal, scaled by `k` about the centre. */
function turn(d: string, k = 1): string {
  const out: string[] = [];
  const tokens = d.match(/[MLCZ]|-?\d*\.?\d+/g) ?? [];
  let i = 0;
  while (i < tokens.length) {
    const tk = tokens[i] as string;
    if (/[MLCZ]/.test(tk)) {
      out.push(tk);
      i++;
      continue;
    }
    const [x, y] = toGrid(Number(tk) * k, Number(tokens[i + 1]) * k);
    out.push(`${x} ${y}`);
    i += 2;
  }
  return out.join(' ').replace(/ ?([MLCZ]) ?/g, '$1');
}

/** Local rectangle (s0..s1 by t0..t1) as a closed path. */
const box = (s0: number, t0: number, s1: number, t1: number): string =>
  `M${s0} ${t0}L${s1} ${t0}L${s1} ${t1}L${s0} ${t1}Z`;
/** Grid rectangle as a closed path. */
const rect = (x: number, y: number, w: number, hgt: number): string => `M${x} ${y}H${x + w}V${y + hgt}H${x}Z`;
/** Mirror a gear path about x = 12 (absolute M, L, H, V, C, Z only). */
function mirror(d: string): string {
  return d.replace(/([MLHC])([^MLHVCZ]*)/g, (_m, c: string, args: string) => {
    const nums = args.match(/-?\d*\.?\d+/g) ?? [];
    if (c === 'H') return `H${r2(24 - Number(nums[0]))}`;
    const out = nums.map((n, k) => (k % 2 === 0 ? r2(24 - Number(n)) : Number(n)));
    return `${c}${out.join(' ')}`;
  });
}

/** The set's measurement mark: a three-tick scale in the lower right corner. */
const MARK = 'M18 21.5H22M18 20V21.5M20 20.75V21.5M22 20V21.5';
/** Below this size the mark is two or three pixels of noise beside the object, so it is left out. */
const MARK_MIN_PX = 40;

const icon = (
  key: string,
  d: string,
  extra: { circles?: IconCircle[]; accent?: IconData['accent']; mark?: boolean } = {},
): IconData => ({
  key,
  d: extra.mark === false ? d : `${d}${MARK}`,
  body: d,
  circles: extra.circles ?? [],
  accent: extra.accent ?? null,
  dashed: false,
});

/** A weapon: local profile turned onto the diagonal, optional grid-space extras (drips, cables). */
function weapon(
  key: string,
  local: string,
  o: { accent?: string; circles?: IconCircle[]; grid?: string; gridAccent?: string; scale?: number } = {},
): IconData {
  const k = o.scale ?? 1;
  return icon(key, `${turn(local, k)}${o.grid ?? ''}`, {
    circles: (o.circles ?? []).map((c) => {
      const [cx, cy] = toGrid(c.cx * k, c.cy * k);
      return { cx, cy, r: c.r * k };
    }),
    accent: o.accent ? { d: turn(o.accent, k) } : o.gridAccent ? { d: o.gridAccent } : null,
  });
}

/* ---------- weapons ---------- */

// Sonic Pole-Cannons share the pole: butt ferrule, shaft, grip sleeve. The head differs.
const POLE = (end: number) =>
  `${box(-10.5, -1.25, -9.25, 1.25)}M-9.25 -0.75L-6.5 -0.75M-9.25 0.75L-6.5 0.75${box(-6.5, -1.25, -3.5, 1.25)}` +
  `M-3.5 -0.75L${end} -0.75M-3.5 0.75L${end} 0.75`;

// Shock-Batons share the grip: pommel, wrapped grip, guard. The working end differs.
const GRIP =
  `${box(-7.75, -1, -7, 1)}${box(-7, -1.25, -2.5, 1.25)}M-5.5 -1.25L-5.5 1.25M-4 -1.25L-4 1.25` +
  box(-2.5, -2.25, -1.75, 2.25);
/** Batons are short: drawn 1.2 times larger so they hold the diagonal at 24 px. */
const BATON_SCALE = 1.2;
const BATON_SHAFT = (end: number) => `M-1.75 -0.75L${end} -0.75M-1.75 0.75L${end} 0.75`;

// Pneumatic Shotguns share stock, receiver, pistol grip, barrel and pump. The feed differs.
const SHOTGUN =
  'M-10 -1L-5 -1.5L-5 1.75L-10 3.25Z' +
  box(-5, -1.75, 0, 1.75) +
  'M-4.25 1.75L-5 5L-3.25 5L-2.5 1.75M-2.5 3.25L-0.75 3.25L-0.75 1.75' +
  'M0 -1.5L8.5 -1.5M0 0L8.5 0M0 1.25L6 1.25L6 0' +
  box(2, 0, 5, 2);

// Telephoto Rifles: skeletal stock, camera body with prism hump, grip. The lens differs.
const RIFLE =
  'M-10.5 -0.75L-6 -1.25L-6 1.5L-10.5 3.25ZM-9.25 1.25L-7.25 0.5' +
  box(-6, -2.25, -1.5, 1.5) +
  'M-5 -2.25L-4.25 -3.5L-3 -3.5L-2.25 -2.25M-5 1.5L-5.75 4.5L-4 4.5L-3.25 1.5';

// Prop-Tools share a stand-pole handle. The rigged head differs.
const HANDLE = (end: number) =>
  `${box(-10, -1, -9, 1)}M-9 -0.75L${end} -0.75M-9 0.75L${end} 0.75${box(-7, -1.25, -4.5, 1.25)}`;

const WEAPONS: IconData[] = [
  // Rebar: a drum bound with three rebar rings that stand proud of it; solid emitter face.
  weapon(
    'rebar_halberd',
    `${POLE(3)}${box(3, -2.5, 9, 2.5)}M4.5 -3.25L4.5 3.25M6 -3.25L6 3.25M7.5 -3.25L7.5 3.25`,
    { accent: box(9, -1.75, 10, 1.75) },
  ),
  // Conduit: a junction box and a flared horn with one stiffening ring; driver at the throat.
  weapon(
    'conduit_halberd',
    `${POLE(2)}${box(-1, -1.25, 0, 1.25)}${box(2, -1.75, 4.5, 1.75)}` +
      'M4.5 -1.25L9.25 -3.25L9.25 3.25L4.5 1.25M7 -2.3L7 2.3',
    { accent: box(4.5, -1.25, 5.5, 1.25) },
  ),
  // Boom-Pole: a film sound boom with a telescope collar and a ribbed windshield blimp on top.
  weapon(
    'boom_halberd',
    `${POLE(6)}M6 -0.75L6 0.75${box(-0.5, -1.25, 0.5, 1.25)}` +
      'M2 -5L8.5 -5C10.25 -5 10.25 -1.5 8.5 -1.5L2 -1.5C0.25 -1.5 0.25 -5 2 -5Z' +
      'M4.25 -5L4.25 -1.5M6.75 -5L6.75 -1.5M3 -1.5L3 -0.75M5.5 -1.5L5.5 -0.75',
  ),
  // Shock Baton: the solid shock head with two electrode prongs.
  weapon('shock_baton', `${GRIP}${BATON_SHAFT(5)}M7.5 -0.75L9 -0.75M7.5 0.75L9 0.75`, {
    accent: box(5, -1.25, 7.5, 1.25),
    scale: BATON_SCALE,
  }),
  // Taped Shocker: a battery taped to the shaft, splayed bare wires at the tip.
  weapon(
    'taped_shocker',
    `${GRIP}${BATON_SHAFT(6.5)}${box(6.5, -1, 7.25, 1)}M7.25 -0.5L8.5 -1.5M7.25 0.5L8.5 1.5` +
      `${box(0, -2.75, 4.5, -0.75)}${box(4.5, -2.25, 5.25, -1.25)}M1.25 -3.5L1.25 1.25M3.25 -3.5L3.25 1.25`,
    { scale: BATON_SCALE },
  ),
  // Cable Truncheon: a coil-wrapped club with a cable tail that hangs to a plug.
  weapon(
    'cable_truncheon',
    `${GRIP}M-1.75 -1.25L6.5 -1.25M-1.75 1.25L6.5 1.25${box(6.5, -1.5, 7.75, 1.5)}` +
      'M-1.25 1.25L0 -1.25M0.5 1.25L1.75 -1.25M2.25 1.25L3.5 -1.25M4 1.25L5.25 -1.25M5.25 1.25L6.5 -1.25',
    {
      grid: 'M3.95 16.65C2.75 17.25 2.5 18.25 3.25 19',
      gridAccent: rect(2.5, 19, 1.75, 1.75),
      scale: BATON_SCALE,
    },
  ),
  // Pneumatic Shotgun: a pressure gauge on the receiver and a compensator at the muzzle.
  weapon('pneumatic_shotgun', `${SHOTGUN}M8.5 -1.5L8.5 0M-2.5 -1.75L-2.5 -2.5${box(8.5, -2, 9.75, 0.5)}`, {
    circles: [{ cx: -2.5, cy: -3.75, r: 1.25 }],
  }),
  // Slurry Canister Gun: a canister on top with its fill level, and a flared nozzle.
  weapon(
    'slurry_shotgun',
    `${SHOTGUN}${box(-4, -5.75, 1, -1.75)}${box(-3, -6.5, 0, -5.75)}M8.5 -1.5L10 -2.25L10 0.75L8.5 0`,
    { accent: box(-3.25, -3.5, 0.25, -2.5) },
  ),
  // Telephoto Rifle: a lens barrel with a raised focus ring and a flared hood; glass at the hood.
  weapon(
    'telephoto_rifle',
    `${RIFLE}${box(-1.5, -1.75, 6, 1.75)}${box(0, -2.25, 2.5, 2.25)}M6 -1.75L8.75 -2.75L8.75 2.75L6 1.75`,
    { accent: box(6, -1.75, 6.75, 1.75) },
  ),
  // Long-Lens Rifle: a stepped super-telephoto over the full diagonal with a tripod collar foot.
  weapon(
    'longlens_rifle',
    `${RIFLE}${box(-1.5, -1.5, 3.5, 1.5)}${box(3.5, -2.25, 10, 2.25)}M5.5 -2.25L5.5 2.25` +
      'M1 1.5L1 3.25L0 3.25L0 4L3.5 4L3.5 3.25L2.5 3.25L2.5 1.5',
    { accent: box(9.25, -2.25, 10, 2.25) },
  ),
  // Leaking Floodlight: a fresnel lamp head with vent fins and barn doors; one drip falls.
  weapon(
    'leaky_floodlight',
    `${HANDLE(-1)}${box(-1, -3, 5.5, 3)}M0.5 -3.75L0.5 -3M2 -3.75L2 -3M3.5 -3.75L3.5 -3` +
      'M5.5 -3L8 -4.75M5.5 3L8 4.75M6.5 -1.75L6.5 1.75',
    { grid: 'M15.5 14.25V16', gridAccent: 'M15.5 17L16.25 18.25L15.5 19.25L14.75 18.25Z' },
  ),
  // Rigged Megaphone: a horn on a pistol grip, its battery box rigged on top.
  weapon(
    'rigged_megaphone',
    `${HANDLE(-3)}${box(-3, -1.5, 1, 1.5)}M1 -1.5L7.5 -4.25L7.5 4.25L1 1.5M5.5 -3.4L5.5 3.4` +
      'M-2.25 1.5L-3 4.5L-1.5 4.5L-0.75 1.5',
    { accent: box(-2.5, -3, 0.25, -1.5) },
  ),
];

/* ---------- gear (front elevation, about x = 12) ---------- */

// Head: a strap or band at eye height. Visor: one shield; optic: one central lens; goggles: two.
const HEAD: IconData[] = [
  icon(
    'plastic_visor',
    `M6.5 6.5C6.5 3 17.5 3 17.5 6.5${rect(4, 6.5, 16, 1.5)}` +
      'M5 8V13.5C5 17.5 8.5 19.5 12 19.5C15.5 19.5 19 17.5 19 13.5V8M7.25 10L8.75 14.5M9.25 10L9.75 11.5',
  ),
  icon(
    'ranging_optic',
    'M8.5 8H15.5L17 9.5V14.5L15.5 16H8.5L7 14.5V9.5ZM2.5 11H7M2.5 13H7M17 11H21.5M17 13H21.5' +
      'M10 6.5H14V8M10 6.5V8',
    { circles: [{ cx: 12, cy: 12, r: 2.75 }], accent: { cx: 12, cy: 12, r: 1.25 } },
  ),
  icon(
    'safety_goggles',
    'M3.5 9H20.5V15.5H14.5L13 14H11L9.5 15.5H3.5Z' +
      'M5 10.5H10.75V13.25H5ZM13.25 10.5H19V13.25H13.25Z' +
      'M2 11H3.5M2 13.5H3.5M20.5 11H22M20.5 13.5H22M8 9V7.75M12 9V7.75M16 9V7.75',
  ),
];

// Chest: neck at y 3, hem at y 20. Coat: sleeves, lapels, pockets; rig: plates and pouches;
// vest: deep V and reflective bands.
const CHEST: IconData[] = [
  icon(
    'utility_coat',
    'M9.5 3L5 4.5L2.5 17L5 17.5L6.5 9.5V20H17.5V9.5L19 17.5L21.5 17L19 4.5L14.5 3' +
      'M9.5 3L12 10L14.5 3M9.5 3L8.5 5.5L10.5 7.5M14.5 3L15.5 5.5L13.5 7.5M12 10V20' +
      `${rect(7.75, 14, 2.75, 3)}${rect(13.5, 14, 2.75, 3)}`,
  ),
  icon(
    'kevlar_rig',
    'M8 3V6M10 3V6M8 3H10M14 3V6M16 3V6M14 3H16' +
      'M7.5 6H10C10 8.5 14 8.5 14 6H16.5L18 7.5V19H6V7.5Z' +
      'M6 12H4V18H6M18 12H20V18H18' +
      `${rect(6.75, 13.5, 3, 4.75)}${rect(10.5, 13.5, 3, 4.75)}${rect(14.25, 13.5, 3, 4.75)}`,
    { accent: { d: rect(10.5, 9.75, 3, 1.5) } },
  ),
  icon(
    'hivis_vest',
    'M9 3L12 11L15 3H18C18 7 18.5 8.5 19.5 9.5V20H4.5V9.5C5.5 8.5 6 7 6 3Z' +
      'M12 11V20M4.5 13.5H19.5M4.5 14.75H19.5M4.5 17H19.5M4.5 18.25H19.5' +
      'M7.25 4V13.5M8.5 4V13.5M16.75 4V13.5M15.5 4V13.5',
  ),
];

// Gloves: one glove, palm view, cuff at the bottom. Grips: dotted palm; rigging: cut fingertips
// and a velcro tab; foam mitt: the stadium foam hand, index raised.
const GLOVE_CUFF = rect(8, 16.5, 8, 3);
const GLOVES: IconData[] = [
  icon(
    'work_grips',
    `${GLOVE_CUFF}M8.5 16.5L8 13.5L5 10.5L6 9.25L8 11V5H10V3.5H12V4H14V6H16V16.5` +
      'M10 5V10M12 4V10M14 6V10M10 12.5H10.5M12.5 12.5H13M10 14.5H10.5M12.5 14.5H13M14.75 13.5H15',
  ),
  icon(
    'rigging_gloves',
    `${GLOVE_CUFF}M8.5 16.5L8 13.5L5.5 11L6.5 9.75L8 11V7.5H10V6.5H12V7H14V8H16V16.5` +
      'M10 7.5V10M12 6.5V10M14 8V10M8 18.5L16 17',
    { accent: { d: rect(14.25, 16.75, 1.75, 1.5) } },
  ),
  icon(
    'foam_mitts',
    `${GLOVE_CUFF}M7 16.5C5.5 16.5 5 15 5 13.5C5 12 6 11 7.5 11H10.5V3.5C10.5 2.5 13.5 2.5 13.5 3.5V9` +
      'C15.5 8.5 19 9 19 10.75C19 11.75 18.5 12.25 18 12.5C19 13 19 14.75 18 15.25C18 16 17.5 16.5 16.5 16.5Z' +
      'M13.5 9C13.5 10.5 15.5 11.75 18 12.5M13.5 12.5C14.5 14 16 15 18 15.25M7.5 11C8 12.5 9 13.25 10.5 13.25',
  ),
];

// Boots: a pair in profile, toes out, mirrored about x = 12.
const BOOT_L = 'M6.5 5H10.5V18H2.5V16.25C2.5 15 3.25 14.25 4.5 14L6.5 13.25Z';
const pair = (left: string): string => `${left}${mirror(left)}`;
const BOOTS: IconData[] = [
  // Rubber Treads: a roll band at the top and a lugged sole.
  icon('rubber_treads', pair(`${BOOT_L}M6.5 6.5H10.5M2.5 16.75H10.5M3.5 18V19M6 18V19M8.5 18V19`)),
  // Steel-Toe Treads: lacing hooks and a toe cap hatched as steel.
  icon(
    'steel_toe_treads',
    pair(
      'M6.5 7.5H10.5V18H2.5V16.25C2.5 15 3.25 14.25 4.5 14L6.5 13.25Z' +
        'M6.5 9L7.75 9.5M6.5 11L7.75 11.5M5.75 13.5V18M3 16.75L4.5 15.25M3.5 18L5 16.5M2.5 17H10.5',
    ),
  ),
  // Slurry Waders: thigh-high, with a strap buckle and the slurry line they stood in.
  icon(
    'slurry_waders',
    pair(
      'M6.5 3.5H10.5V18H2.5V16.25C2.5 15 3.25 14.25 4.5 14L6.5 13.25Z' +
        'M7.75 3.5V2.5H9.25V3.5M2.5 16.75H10.5M6.5 11C7.5 10.25 8.5 11.75 10.5 11',
    ),
  ),
];

// Lanyard: a strap meeting a clip, a portrait card with a punched slot. The face of the card differs.
const LANYARD =
  'M5 2L11.25 9M19 2L12.75 9M11 9H13V10.5H11ZM12 10.5V11.5M7.5 11.5H16.5V20.5H7.5ZM10.5 13H13.5';
const LANYARDS: IconData[] = [
  // Visitor Pass: a header band and a big chevron V.
  icon('visitor_pass', `${LANYARD}M7.5 14.5H16.5M9.5 15.75L12 19.25L14.5 15.75`),
  // Press Credentials: a solid photo, name lines and a barcode.
  icon(
    'press_credentials',
    `${LANYARD}M13 14.5H15M13 16H15M9 18.75V19.25M10 18.75V19.25M11.5 18.75V19.25M12.5 18.75V19.25M14 18.75V19.25M15 18.75V19.25`,
    { accent: { d: rect(9, 14, 3, 3.5) } },
  ),
  // Unpaid Intern Badge: an empty photo frame struck through and a coffee ring.
  icon('unpaid_intern', `${LANYARD}${rect(12.5, 13.75, 3, 3.25)}M12.5 17L15.5 13.75M9 14.5H11`, {
    circles: [{ cx: 9.25, cy: 18.25, r: 2.25 }],
  }),
];

/* ---------- gems (plan view in a hex) ---------- */

const HEX = 'M2 12L7 3.34H17L22 12L17 20.66H7Z';
// Cue cores hold a pointy-top core inside the flat-top outline; lenses hold a round lens.
const CORE = 'M12 5.5L17.63 8.75V15.25L12 18.5L6.37 15.25V8.75Z';
const LENS = { cx: 12, cy: 12, r: 6 };
const GEMS_ICONS: IconData[] = [
  // Sodium Overdrive: a burning core with four rays.
  icon(
    'lens_sodium_overdrive',
    `${HEX}M14.47 9.53L15.18 8.82M9.53 9.53L8.82 8.82M9.53 14.47L8.82 15.18M14.47 14.47L15.18 15.18`,
    {
      circles: [LENS, { cx: 12, cy: 12, r: 2.75 }],
      accent: { cx: 12, cy: 12, r: 1.25 },
    },
  ),
  // Chromatic Shearing: three offset images of one ring.
  icon('lens_chromatic_shearing', HEX, {
    circles: [LENS, { cx: 10.25, cy: 12, r: 2.5 }, { cx: 12, cy: 12, r: 2.5 }, { cx: 13.75, cy: 12, r: 2.5 }],
  }),
  // Industrial Cyan: speed lines through the glass.
  icon('lens_industrial_cyan', `${HEX}M9.5 9.5H16.5M7 12H17M9.5 14.5H16.5`, { circles: [LENS] }),
  // Monochrome Bleach: a core half black, half white.
  icon('lens_monochrome_bleach', `${HEX}M12 8V16`, {
    circles: [LENS, { cx: 12, cy: 12, r: 4 }],
    accent: { d: 'M12 8A4 4 0 0 0 12 16Z' },
  }),
  // Missed Mark: an actor's T-mark with the hit landing beside it.
  icon('cue_missed_mark', `${HEX}${CORE}M9.5 10.5H14.5M12 10.5V14.5`, {
    accent: { d: rect(13.75, 13.25, 1.5, 1.5) },
  }),
  // Budget Cut: three falling bars.
  icon('cue_budget_cut', `${HEX}${CORE}${rect(8.75, 9, 1.5, 6)}${rect(11.25, 11, 1.5, 4)}`, {
    accent: { d: rect(13.75, 13, 1.5, 2) },
  }),
  // Second Take: a clapperboard with a tally of two.
  icon(
    'cue_second_take',
    `${HEX}${CORE}${rect(8.5, 11, 7, 4.5)}M8.5 11V9.5L15.25 8V9.5L8.5 11M10.5 10.5L11.25 9M13 10L13.75 8.5M11 12.5V14M13 12.5V14`,
  ),
  // Cut to Black: the void tile it leaves.
  icon('cue_cut_to_black', `${HEX}${CORE}`, {
    accent: { d: 'M12 9L14.6 10.5V13.5L12 15L9.4 13.5V10.5Z' },
  }),
];

/* ---------- the prop brick ---------- */

const BRICK: IconData = icon(
  PROP_BRICK_BASE,
  `${rect(3, 9, 15, 7.5)}M3 11H18M18 9L19.5 6M19 2.5H22V5.5L20.5 6.5L19 5.5Z`,
  {
    circles: [
      { cx: 6.75, cy: 13.75, r: 1.25 },
      { cx: 10.5, cy: 13.75, r: 1.25 },
      { cx: 14.25, cy: 13.75, r: 1.25 },
    ],
  },
);

/* ---------- empty-slot placeholders (dashed, no accent, no mark) ---------- */

const placeholder = (slot: ItemSlot, d: string): IconData => ({
  key: `slot:${slot}`,
  d,
  circles: [],
  accent: null,
  dashed: true,
  body: d,
});
const SLOT_ICONS: Record<ItemSlot, IconData> = {
  weapon: placeholder(
    'weapon',
    turn('M-9 -1.25L3.5 -1.25L3.5 -2.75L9 -2.75L9 2.75L3.5 2.75L3.5 1.25L-9 1.25Z'),
  ),
  head: placeholder('head', 'M4.5 15.5C4.5 7 8 4 12 4C16 4 19.5 7 19.5 15.5ZM3 15.5H21'),
  chest: placeholder('chest', 'M9 3.5L4.5 5V20H19.5V5L15 3.5C14 6 10 6 9 3.5Z'),
  gloves: placeholder('gloves', 'M8 20V11L5 8.5L6 7L8.5 9V5C8.5 3 15.5 3 15.5 5V20Z'),
  boots: placeholder('boots', 'M6.5 5H10.5V18H2.5V15.5L6.5 14ZM17.5 5H13.5V18H21.5V15.5L17.5 14Z'),
  lanyard: placeholder('lanyard', 'M6 2.5L11.5 11M18 2.5L12.5 11M7.5 11H16.5V20.5H7.5Z'),
};

/* ---------- table and lookup ---------- */

const TABLE: ReadonlyMap<string, IconData> = new Map(
  [...WEAPONS, ...HEAD, ...CHEST, ...GLOVES, ...BOOTS, ...LANYARDS, ...GEMS_ICONS, BRICK].map((i) => [
    i.key,
    i,
  ]),
);

/** Icon data for a base; an unknown base falls back to its weapon class, slot or gem kind. */
export function iconData(base: string, kind: ItemKind, weaponClass: WeaponClass | null): IconData {
  const own = TABLE.get(base);
  if (own) return own;
  if (kind === 'weapon') {
    const first = weaponClass ? BASES.find((b) => b.weaponClass === weaponClass) : undefined;
    return (first && TABLE.get(first.id)) || SLOT_ICONS.weapon;
  }
  if (kind === 'lens' || kind === 'cue') {
    const first = GEMS.find((g) => g.kind === kind);
    return (first && TABLE.get(first.id)) || BRICK;
  }
  if (kind === 'prop') return BRICK;
  const first = BASES.find((b) => b.kind === kind);
  return (first && TABLE.get(first.id)) || SLOT_ICONS[kind];
}

export function slotIconData(slot: ItemSlot): IconData {
  return SLOT_ICONS[slot];
}

/** Every icon of the set with a display name, in review order (for the review sheet and tests). */
export const ICON_SET: readonly { name: string; data: IconData }[] = [
  ...BASES.map((b) => ({ name: b.name, data: TABLE.get(b.id) as IconData })),
  ...GEMS.map((g) => ({ name: g.name, data: TABLE.get(g.id) as IconData })),
  { name: 'Prop Brick', data: BRICK },
  ...ITEM_SLOTS.map((s) => ({ name: `${STR.slots[s]} (empty)`, data: SLOT_ICONS[s] })),
].filter((e) => e.data !== undefined);

/* ---------- DOM ---------- */

const STROKE = { 'vector-effect': 'non-scaling-stroke' } as const;

/** Build one icon as an SVG element: decorative, not focusable, drawn in currentColor. */
export function buildIcon(data: IconData, sizePx: number): SVGElement {
  const root = svg('svg', {
    viewBox: '0 0 24 24',
    width: sizePx,
    height: sizePx,
    class: data.dashed ? 'item-icon item-icon-empty' : 'item-icon',
    'data-icon': data.key,
    'aria-hidden': 'true',
    focusable: 'false',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.25,
    'stroke-linecap': 'square',
    'stroke-linejoin': 'miter',
  });
  const d = sizePx < MARK_MIN_PX ? data.body : data.d;
  root.append(svg('path', { d, ...STROKE, 'stroke-dasharray': data.dashed ? '1.5 2' : null }));
  for (const c of data.circles) root.append(svg('circle', { cx: c.cx, cy: c.cy, r: c.r, ...STROKE }));
  const a = data.accent;
  if (a) {
    const fill = { fill: 'currentColor', stroke: 'none', class: 'item-icon-accent' };
    root.append(
      'd' in a ? svg('path', { d: a.d, ...fill }) : svg('circle', { cx: a.cx, cy: a.cy, r: a.r, ...fill }),
    );
  }
  return root;
}

/** The icon of an item, coloured by its tier (through the --icon-tier custom property). */
export function itemIcon(item: Item, sizePx: number): SVGElement {
  const el = buildIcon(iconData(item.base, item.kind, item.weaponClass), sizePx);
  (el as SVGElement & ElementCSSInlineStyle).style.setProperty(
    '--icon-tier',
    cssColor(TIER_COLORS[item.tier]),
  );
  return el;
}

/** The dashed placeholder of an empty equipment slot. */
export function slotIcon(slot: ItemSlot, sizePx: number): SVGElement {
  return buildIcon(SLOT_ICONS[slot], sizePx);
}
