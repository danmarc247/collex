/**
 * The eleven bosses that share a body with a main boss. They stand, walk and strike with the weight of that body; each has
 * one habit of its own in place of that of the body. Keyed by Zone, or by the name of the boss where a Zone has two.
 */
import type { Character } from './characters';
import { add, poseOf } from './pose';

export type Smaller = Pick<Character, 'habit'> &
  Partial<Pick<Character, 'rest' | 'shifts' | 'tread' | 'follows'>>;

const TAU = Math.PI * 2;
const fract = (x: number) => x - Math.floor(x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
/** Up between `a` and `b`, down between `c` and `d`: shares of a round. */
const held = (x: number, a: number, b: number, c: number, d: number) =>
  smooth(clamp01((x - a) / (b - a))) * (1 - smooth(clamp01((x - c) / (d - c))));
/** A quick knock at `at`, gone after `long`. */
const knock = (x: number, at: number, long: number) =>
  x < at || x > at + long ? 0 : Math.sin(((x - at) / long) * Math.PI);
/** How much of a habit is left while it walks. */
const much = (calm: number, least: number) => least + (1 - least) * calm;

const SMALLER = {
  // Stamps: the slab goes up, comes down twice, and it looks at what it has stamped.
  subdeck_media: {
    shifts: 3.3,
    habit(p, t, calm, coil) {
      const x = fract(t / 4.6);
      const k = much(calm, 0.2);
      const up = held(x, 0.1, 0.34, 0.36, 0.4) + 0.6 * held(x, 0.44, 0.54, 0.55, 0.59);
      const lands = knock(x, 0.4, 0.05) + 0.7 * knock(x, 0.59, 0.05);
      add(p, 'rightP', -58 * k * up);
      add(p, 'rightElbow', -34 * k * up);
      add(p, 'chestP', k * (-7 * up + 9 * lands));
      add(p, 'sink', 0.05 * k * lands);
      add(p, 'headP', 14 * k * held(x, 0.6, 0.68, 0.86, 0.96));
      add(p, 'chestR', 6 * coil);
    },
  },
  // Measures: it draws a straight line through the room at one speed, stops, and draws the next.
  cyanotype_vault: {
    rest: poseOf({
      sink: 0.01,
      hipsP: 1,
      spineP: 1,
      chestP: 2,
      headP: 4,
      leftP: -34,
      leftElbow: 10,
      rightP: 8,
    }),
    shifts: 5,
    habit(p, t, calm, coil) {
      const round = t / 3.4;
      const side = Math.floor(round) % 2 ? -1 : 1;
      const drawn = side * (2 * clamp01(fract(round) / 0.72) - 1);
      const k = much(calm, 0.15);
      add(p, 'chestY', 21 * k * drawn);
      add(p, 'spineY', 9 * k * drawn);
      add(p, 'headY', -17 * k * drawn);
      add(p, 'leftRise', 12 * k * (1 - Math.abs(drawn)));
      add(p, 'chestP', -6 * coil);
    },
  },
  // Rules against you: one slow no, and the whole weight sits down on it.
  sodium_lightbox: {
    shifts: 4.4,
    habit(p, t, calm, coil) {
      const x = fract(t / 5.4);
      const k = much(calm, 0.25);
      const no = x < 0.45 ? Math.sin((x / 0.45) * TAU) * Math.sin((x / 0.45) * Math.PI) : 0;
      const sits = held(x, 0.45, 0.53, 0.8, 0.98);
      add(p, 'headY', 36 * k * no);
      add(p, 'chestY', 11 * k * no);
      add(p, 'headR', 10 * k * no);
      add(p, 'sink', 0.075 * k * sits);
      add(p, 'headP', 16 * k * sits);
      add(p, 'leftRise', 10 * k * sits);
      add(p, 'rightRise', 10 * k * sits);
      add(p, 'headP', 8 * coil);
    },
  },
  // Rusted in: it turns until the joint binds, strains, and breaks loose.
  ferrofluid_forge: {
    shifts: 2.9,
    habit(p, t, calm, coil) {
      const round = t / 2.7;
      const side = Math.floor(round) % 2 ? -1 : 1;
      const x = fract(round);
      const binds = x < 0.7 ? 0.35 * smooth(clamp01(x / 0.2)) : 0.35 + 0.65 * clamp01((x - 0.7) / 0.05);
      const strains = x > 0.3 && x < 0.7 ? Math.sin(x * 190) * ((x - 0.3) / 0.4) : 0;
      const at = side * (2 * binds - 1);
      const k = much(calm, 0.3);
      add(p, 'chestY', k * (19 * at + 1.3 * strains));
      add(p, 'spineR', -8 * k * at);
      add(p, 'headY', -15 * k * at);
      add(p, 'leftElbow', k * (-12 * at + 5 * strains));
      add(p, 'rightElbow', k * (12 * at + 5 * strains));
      add(p, 'chestY', 6 * coil * strains);
    },
  },
  // Pours: it runs down to one side, sets there, and is drawn up again.
  amber_manifold: {
    follows: [3.2, 4],
    habit(p, t, calm, coil) {
      const round = t / 6.2;
      const side = Math.floor(round) % 2 ? -1 : 1;
      const x = fract(round);
      const k = much(calm, 0.35);
      const run = (late: number) => side * held(x, late, 0.42 + late, 0.66 + late / 2, 0.94);
      add(p, 'sink', 0.12 * k * Math.abs(run(0)));
      add(p, 'aside', -0.09 * k * run(0));
      add(p, 'hipsR', 8 * k * run(0));
      add(p, 'spineR', 11 * k * run(0.05));
      add(p, 'chestR', 10 * k * run(0.1));
      add(p, 'headR', 16 * k * run(0.16));
      add(p, side > 0 ? 'rightRise' : 'leftRise', -18 * k * Math.abs(run(0.12)));
      add(p, 'headP', 8 * coil);
    },
  },
  // Regulates: two shoulders like two valves, one opens while the other shuts.
  bloom_gallery: {
    shifts: 3,
    habit(p, t, calm, coil) {
      const x = fract(t / 2.2);
      const left = held(x, 0, 0.12, 0.5, 0.62);
      const k = much(calm, 0.4);
      add(p, 'leftRise', 20 * k * left);
      add(p, 'rightRise', 20 * k * (1 - left));
      add(p, 'chestR', 5 * k * (1 - 2 * left));
      add(p, 'leftElbow', -26 * k * left);
      add(p, 'rightElbow', -26 * k * (1 - left));
      add(p, 'headP', 5 * k * (knock(x, 0.12, 0.08) + knock(x, 0.62, 0.08)));
      add(p, 'headP', -6 * coil);
    },
  },
  // Drills: at ease, to attention, eyes left, eyes front.
  polarized_prism: {
    shifts: 6,
    follows: [14, 30],
    habit(p, t, calm, coil) {
      const x = fract(t / 5);
      const k = much(calm, 0.2);
      const stands = held(x, 0.2, 0.225, 0.8, 0.86);
      const looks = held(x, 0.42, 0.445, 0.64, 0.665);
      add(p, 'sink', k * (0.07 - 0.08 * stands));
      add(p, 'spineP', -7 * k * stands);
      add(p, 'chestP', k * (6 - 16 * stands));
      add(p, 'headP', k * (8 - 12 * stands));
      add(p, 'headY', 42 * k * looks);
      add(p, 'chestY', 9 * k * looks);
      add(p, 'leftRise', 9 * k * (1 - stands));
      add(p, 'rightRise', 9 * k * (1 - stands));
      add(p, 'chestP', -5 * coil);
    },
  },
  // Grows: one limb after the other is lifted by itself, and droops.
  white_void: {
    shifts: 4.2,
    follows: [4.5, 6],
    habit(p, t, calm, coil) {
      const k = much(calm, 0.4) * (1 + 0.6 * coil);
      const lobe = (every: number, at: number) => {
        const x = fract(t / every + at);
        return held(x, 0, 0.62, 0.68, 0.94);
      };
      add(p, 'leftRise', 40 * k * lobe(5.3, 0));
      add(p, 'leftElbow', -30 * k * lobe(5.3, 0.93));
      add(p, 'rightRise', 32 * k * lobe(6.7, 0.4));
      add(p, 'rightElbow', -30 * k * lobe(6.7, 0.33));
      add(p, 'headR', 17 * k * (lobe(4.1, 0.2) - 0.4));
      add(p, 'spineR', -7 * k * (lobe(4.1, 0.2) - 0.4));
    },
  },
  // Draws circles: the pelvis goes round one point like the leg of a pair of compasses, the needle arm stays.
  schematic_vellum: {
    habit(p, t, calm, coil) {
      const a = (t / 3.8) * TAU;
      const k = much(calm, 0.25);
      add(p, 'aside', 0.085 * k * Math.cos(a));
      add(p, 'ahead', 0.075 * k * Math.sin(a));
      add(p, 'hipsR', -6 * k * Math.cos(a));
      add(p, 'hipsP', 6 * k * Math.sin(a));
      add(p, 'chestR', 8 * k * Math.cos(a));
      add(p, 'chestP', -8 * k * Math.sin(a));
      add(p, 'rightP', -26 * k - 8 * k * Math.sin(a));
      add(p, 'rightElbow', 12 * k);
      add(p, 'chestY', -6 * coil);
    },
  },
  // Mends: bent over its own hands it pulls a thread through, three times, and holds it up to look.
  splintered_web: {
    shifts: 2.4,
    habit(p, t, calm, coil) {
      const x = fract(t / 4.8);
      const k = much(calm, 0.3);
      const pull = [0.08, 0.26, 0.44].reduce((s, at) => s + held(x, at, at + 0.03, at + 0.07, at + 0.15), 0);
      const shows = held(x, 0.64, 0.7, 0.86, 0.97);
      add(p, 'leftP', -24 * k - 16 * k * shows);
      add(p, 'leftElbow', -34 * k);
      add(p, 'rightP', k * (-20 + 30 * pull));
      add(p, 'rightRise', k * 30 * pull);
      add(p, 'rightElbow', -44 * k * pull);
      add(p, 'chestY', -11 * k * pull);
      add(p, 'headP', k * (12 - 24 * shows));
      add(p, 'headR', 15 * k * shows);
      add(p, 'rightRise', 14 * coil);
    },
  },
  // Thinks it backwards: a slow move, then the same move in reverse in no time, and again.
  synaptic_cortex: {
    shifts: 3.7,
    follows: [6, 9],
    habit(p, t, calm, coil) {
      const x = fract(t / 3);
      const at = x < 0.76 ? smooth(x / 0.76) : 1 - clamp01((x - 0.76) / 0.045);
      // The way back sticks once.
      const skips = x > 0.84 && x < 0.9 ? 0.4 : 0;
      const k = much(calm, 0.35);
      const way = at + skips - 0.4;
      add(p, 'spineY', -13 * k * way);
      add(p, 'chestY', -17 * k * way);
      add(p, 'headY', 24 * k * way);
      add(p, 'chestP', 9 * k * way);
      add(p, 'leftP', -36 * k * way);
      add(p, 'rightElbow', -28 * k * way);
      add(p, 'aside', 0.06 * k * way);
      add(p, 'headR', 10 * coil * (at - 0.5));
    },
  },
} satisfies Readonly<Record<string, Smaller>>;

export type SmallerBoss = keyof typeof SMALLER;
export const SMALLER_BOSSES = Object.keys(SMALLER) as readonly SmallerBoss[];

/** Sector II names its bosses, because its last Zone has two. */
const NAMED: Readonly<Record<string, SmallerBoss | null>> = {
  cobalt_leviathan: null,
  monolith_arbiter: 'sodium_lightbox',
  copper_oxide_king: 'ferrofluid_forge',
  copper_oxide_prime: 'ferrofluid_forge',
  amber_hydra: 'amber_manifold',
  amber_manifold: 'amber_manifold',
};

/** The habit of the boss of a Zone, or null for a main boss. `name`: its own name, where it has one. */
export function smallerOf(name: string | undefined, zone: string): Smaller | null {
  const own = NAMED[name ?? ''];
  if (own === null) return null;
  return (SMALLER as Readonly<Record<string, Smaller>>)[own ?? zone] ?? null;
}

/** `main` with the ways of a smaller boss. */
export const smallerCharacter = (main: Character, own: Smaller): Character => ({ ...main, ...own });
