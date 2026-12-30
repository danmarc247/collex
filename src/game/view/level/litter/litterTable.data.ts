/**
 * What lies about in each Zone, and why. A row per tileset, never one mixture for all.
 *
 * Three kinds at most: each is one draw call, and the shade under all of them is the fourth. The colours are
 * the paints of `scripts/blender/litter.py`: body, inside or cut edge, small mark. All stay well below the
 * luminance and under half the chroma of the drop colours, on white floors as well: there litter reads as dark on light.
 */
import type { TilesetId } from '../tilesets';

/** How a part comes to lie where it lies. The numbers weigh the parts of a Zone against each other. */
interface PartHabit {
  /** Swept together in a corner. */
  readonly heap: number;
  /** Dropped by a machine or a cart that was moved. */
  readonly trail: number;
  /** Round: rolls until the foot of a wall stops it. */
  readonly roll: number;
  /** Light or forgotten: lies singly, mostly beside a wall. */
  readonly drift: number;
}

const flat: PartHabit = { heap: 1, trail: 0.2, roll: 0, drift: 1 };
const chips: PartHabit = { heap: 1.4, trail: 0.5, roll: 0, drift: 0.6 };
const heavy: PartHabit = { heap: 0.5, trail: 1.4, roll: 0.2, drift: 0.3 };
const round: PartHabit = { heap: 0.5, trail: 0.7, roll: 1.4, drift: 0.25 };

export const PART_HABITS = {
  cable_end: heavy,
  tile_shard: chips,
  cup: { heap: 0.8, trail: 0.1, roll: 0.8, drift: 0.5 },
  plug: heavy,
  punched_tape: flat,
  lamp_glass: chips,
  rolled_plan: { heap: 0.3, trail: 0, roll: 1, drift: 0.3 },
  paper_scrap: flat,
  clip: heavy,
  lamp_base: round,
  gel_strip: flat,
  slag_chip: { heap: 1.3, trail: 1.2, roll: 0, drift: 0.5 },
  bolt: heavy,
  swarf: { heap: 1.4, trail: 1, roll: 0, drift: 0.4 },
  resin_bead: round,
  husk: flat,
  vial: round,
  petal: flat,
  stem: { heap: 1.2, trail: 0.6, roll: 0, drift: 0.5 },
  ticket: flat,
  stone_chip: chips,
  dowel: round,
  crystal: chips,
  lens_cap: round,
  foil: flat,
  chalk: round,
  tape_curl: flat,
  pencil_shaving: { heap: 1.5, trail: 0.2, roll: 0, drift: 0.9 },
  pencil_stub: round,
  frost_chip: chips,
  gasket: { heap: 0.4, trail: 0.8, roll: 0.8, drift: 0.3 },
  wire_snip: { heap: 1.2, trail: 1, roll: 0, drift: 0.6 },
  insulator: chips,
  clamp: heavy,
  cog: heavy,
  ball: { heap: 0.2, trail: 0.5, roll: 2, drift: 0.1 },
  electrode: flat,
} as const satisfies Record<string, PartHabit>;

export type LitterPart = keyof typeof PART_HABITS;
export type PartPaint = readonly [body: number, inside: number, mark: number];

export interface LitterRow {
  /** 1 is a street nobody sweeps. Kept places have less. */
  readonly amount: number;
  readonly parts: Readonly<Partial<Record<LitterPart, PartPaint>>>;
}

export type ZoneTileset = Exclude<TilesetId, 'projection_sanctuary' | `hub_${string}`>;

export const LITTER: Readonly<Record<ZoneTileset, LitterRow>> = {
  // I. A wet street: stripped cable, facade tile, cups of the night shift.
  corroded_noir: {
    amount: 1,
    parts: {
      cable_end: [0x34373b, 0x5c6065, 0x696d72],
      tile_shard: [0x62666b, 0x44494f, 0x44494f],
      cup: [0x6c6f73, 0x603d45, 0x3f4247],
    },
  },
  // A media deck: pulled plugs, tape that ran out, burst tubes.
  subdeck_media: {
    amount: 0.95,
    parts: {
      plug: [0x455460, 0x2d343b, 0x746f59],
      punched_tape: [0x746f5c, 0x3f3e3a, 0x3f3e3a],
      lamp_glass: [0x5f717d, 0x4d5e6a, 0x6a6f74],
    },
  },
  // An archive: plans that rolled off a table, torn corners, clips.
  cyanotype_vault: {
    amount: 0.75,
    parts: {
      rolled_plan: [0x435c80, 0x65707b, 0x76644c],
      paper_scrap: [0x49658b, 0x63707d, 0x63707d],
      clip: [0x3c4653, 0x4f5d6d, 0x65707d],
    },
  },
  // II. Lamps are changed here: bases with a jag of glass, filter strips, broken tubes.
  sodium_lightbox: {
    amount: 0.85,
    parts: {
      lamp_base: [0x796d58, 0x6b706e, 0x35322e],
      gel_strip: [0x866133, 0x47413b, 0x47413b],
      tile_shard: [0x736e65, 0x515956, 0x515956],
    },
  },
  // A forge: slag, curls from the lathe, bolts that did not hold.
  ferrofluid_forge: {
    amount: 1.1,
    parts: {
      slag_chip: [0x433b39, 0x704c3b, 0x704c3b],
      swarf: [0x6a6f76, 0x72584a, 0x72584a],
      bolt: [0x605e5e, 0x745647, 0x6b6f73],
    },
  },
  // A resin press: beads that set where they fell, husks, sample vials. Old resin clouds to grey: the floor is full of gold bubbles.
  amber_dew: {
    amount: 0.8,
    parts: {
      resin_bead: [0x72706c, 0x5c5a57, 0x5c5a57],
      husk: [0x6f6d69, 0x4a4642, 0x4a4642],
      vial: [0x625b49, 0x74664a, 0x342e28],
    },
  },
  // III. After the visitors: petals, cut stems, ticket stubs.
  bloom_gallery: {
    amount: 0.65,
    parts: {
      petal: [0x6d5f89, 0x49415e, 0x49415e],
      stem: [0x4d5e5c, 0x687168, 0x576c65],
      ticket: [0x6f6d7d, 0x4d5279, 0x4d5279],
    },
  },
  // Stone was set and pictures were hung: chips and wall plugs.
  triptych_monolith: {
    amount: 0.5,
    parts: {
      stone_chip: [0x5e5f65, 0x6d6e75, 0x6d6e75],
      dowel: [0x6d6e72, 0x46464c, 0x5e4f79],
    },
  },
  // An optics bench: splinters, caps, foil from the packing.
  polarized_prism: {
    amount: 0.65,
    parts: {
      crystal: [0x7a414f, 0x496a70, 0x496a70],
      lens_cap: [0x3d3438, 0x56484d, 0x7a5861],
      foil: [0x766c71, 0x5e4f56, 0x5e4f56],
    },
  },
  // IV. White rooms hold only what somebody drew with.
  white_void: {
    amount: 0.5,
    parts: {
      chalk: [0x706d77, 0x6a5564, 0x6a5564],
      tape_curl: [0x736e66, 0x605965, 0x605965],
    },
  },
  schematic_vellum: {
    amount: 0.7,
    parts: {
      pencil_shaving: [0x7a6d5c, 0x6a3a3e, 0x6a3a3e],
      pencil_stub: [0x70383e, 0x7a6d5c, 0x45474c],
      rolled_plan: [0x6e6f6b, 0x6a7074, 0x40687d],
    },
  },
  // Pipes were opened in the cold: ice, seals, bolts.
  frost_monolith: {
    amount: 0.75,
    parts: {
      frost_chip: [0x63707d, 0x596a7c, 0x596a7c],
      gasket: [0x454a52, 0x5b626e, 0x5b626e],
      bolt: [0x67707b, 0x575f6a, 0x796c4b],
    },
  },
  // V. Lines under tension have let go: wire, porcelain, clamps.
  splintered_web: {
    amount: 0.85,
    parts: {
      wire_snip: [0x697075, 0x45494d, 0x6b6f73],
      insulator: [0x606469, 0x6b6f75, 0x6b6f75],
      clamp: [0x565b60, 0x41454a, 0x6a6f75],
    },
  },
  // An orrery that lost its teeth: cogs, bearings, chart tape.
  astrolabe_abyss: {
    amount: 0.65,
    parts: {
      cog: [0x746245, 0x4d473a, 0x63707f],
      ball: [0x627082, 0x65707c, 0x65707c],
      punched_tape: [0x607085, 0x333c4c, 0x333c4c],
    },
  },
  // A clinic: electrode pads, vials, cut leads.
  synaptic_cortex: {
    amount: 0.8,
    parts: {
      electrode: [0x746860, 0x4c4541, 0x407076],
      vial: [0x666560, 0x756a59, 0x3d6e74],
      wire_snip: [0x725e45, 0x476664, 0x796d59],
    },
  },
  // The last hall: tile from the ceiling, seals from the pipes, cups of the crew.
  wet_room_finale: {
    amount: 0.55,
    parts: {
      tile_shard: [0x6c6f74, 0x4c4d53, 0x4c4d53],
      gasket: [0x35363b, 0x484a4f, 0x484a4f],
      cup: [0x6e6f72, 0x623b43, 0x3c3d42],
    },
  },
};

/** The litter of a tileset; outposts are swept and have none. */
export const litterRow = (tileset: TilesetId): LitterRow | undefined =>
  (LITTER as Partial<Record<TilesetId, LitterRow>>)[tileset];

export const partsOf = (row: LitterRow): [LitterPart, PartPaint][] =>
  Object.entries(row.parts) as [LitterPart, PartPaint][];
