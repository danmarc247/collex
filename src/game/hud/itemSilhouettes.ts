import './itemIcons.css';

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
export function turn(d: string, k = 1): string {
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
export const rect = (x: number, y: number, w: number, hgt: number): string =>
  `M${x} ${y}H${x + w}V${y + hgt}H${x}Z`;
/** Mirror a gear path about x = 12 (absolute M, L, H, V, C, Z only). */
export function mirror(d: string): string {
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
export const MARK_MIN_PX = 40;

export const icon = (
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
export function weapon(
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

// Sonic Hammers share the pole: butt ferrule, shaft, grip sleeve. The head differs.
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

// Scoped Rifles: skeletal stock, camera body with prism hump, grip. The lens differs.
const RIFLE =
  'M-10.5 -0.75L-6 -1.25L-6 1.5L-10.5 3.25ZM-9.25 1.25L-7.25 0.5' +
  box(-6, -2.25, -1.5, 1.5) +
  'M-5 -2.25L-4.25 -3.5L-3 -3.5L-2.25 -2.25M-5 1.5L-5.75 4.5L-4 4.5L-3.25 1.5';

// Prop-Tools share a stand-pole handle. The rigged head differs.
const HANDLE = (end: number) =>
  `${box(-10, -1, -9, 1)}M-9 -0.75L${end} -0.75M-9 0.75L${end} 0.75${box(-7, -1.25, -4.5, 1.25)}`;

export const WEAPONS: IconData[] = [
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
  // Stun Baton: a battery taped to the shaft, splayed bare wires at the tip.
  weapon(
    'taped_shocker',
    `${GRIP}${BATON_SHAFT(6.5)}${box(6.5, -1, 7.25, 1)}M7.25 -0.5L8.5 -1.5M7.25 0.5L8.5 1.5` +
      `${box(0, -2.75, 4.5, -0.75)}${box(4.5, -2.25, 5.25, -1.25)}M1.25 -3.5L1.25 1.25M3.25 -3.5L3.25 1.25`,
    { scale: BATON_SCALE },
  ),
  // Cable Baton: a coil-wrapped club with a cable tail that hangs to a plug.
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
  // Slurry Shotgun: a canister on top with its fill level, and a flared nozzle.
  weapon(
    'slurry_shotgun',
    `${SHOTGUN}${box(-4, -5.75, 1, -1.75)}${box(-3, -6.5, 0, -5.75)}M8.5 -1.5L10 -2.25L10 0.75L8.5 0`,
    { accent: box(-3.25, -3.5, 0.25, -2.5) },
  ),
  // Scoped Rifle: a lens barrel with a raised focus ring and a flared hood; glass at the hood.
  weapon(
    'telephoto_rifle',
    `${RIFLE}${box(-1.5, -1.75, 6, 1.75)}${box(0, -2.25, 2.5, 2.25)}M6 -1.75L8.75 -2.75L8.75 2.75L6 1.75`,
    { accent: box(6, -1.75, 6.75, 1.75) },
  ),
  // Sniper Rifle: a stepped super-telephoto over the full diagonal with a tripod collar foot.
  weapon(
    'longlens_rifle',
    `${RIFLE}${box(-1.5, -1.5, 3.5, 1.5)}${box(3.5, -2.25, 10, 2.25)}M5.5 -2.25L5.5 2.25` +
      'M1 1.5L1 3.25L0 3.25L0 4L3.5 4L3.5 3.25L2.5 3.25L2.5 1.5',
    { accent: box(9.25, -2.25, 10, 2.25) },
  ),
  // Floodlight: a fresnel lamp head with vent fins and barn doors; one drip falls.
  weapon(
    'leaky_floodlight',
    `${HANDLE(-1)}${box(-1, -3, 5.5, 3)}M0.5 -3.75L0.5 -3M2 -3.75L2 -3M3.5 -3.75L3.5 -3` +
      'M5.5 -3L8 -4.75M5.5 3L8 4.75M6.5 -1.75L6.5 1.75',
    { grid: 'M15.5 14.25V16', gridAccent: 'M15.5 17L16.25 18.25L15.5 19.25L14.75 18.25Z' },
  ),
  // Megaphone: a horn on a pistol grip, its battery box rigged on top.
  weapon(
    'rigged_megaphone',
    `${HANDLE(-3)}${box(-3, -1.5, 1, 1.5)}M1 -1.5L7.5 -4.25L7.5 4.25L1 1.5M5.5 -3.4L5.5 3.4` +
      'M-2.25 1.5L-3 4.5L-1.5 4.5L-0.75 1.5',
    { accent: box(-2.5, -3, 0.25, -1.5) },
  ),
];
