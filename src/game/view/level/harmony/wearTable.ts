/**
 * How each place is worn: one row per tileset, never one overlay for all (design of `grit-and-line`). A Zone
 * leaves a kind of wear out by giving it 0. White Zones carry pencil lines and grey scuffs and never rust.
 * The colours stay near those of the Zone; tests/browser/surfaceWear.browser.test.ts compares all Zones in pairs.
 */
import type { TilesetId } from '../tilesets';

/** Amounts run from 0 (none) to 1 (much). Colours are sRGB. */
export interface FloorWear {
  /** Pieces broken out along the joints of the slabs, and what shows in the holes. */
  readonly chips: number;
  readonly chipColor: number;
  /** Dried liquid with a hard rim. */
  readonly stains: number;
  readonly stainColor: number;
  /** Rust that creeps out of the joints. */
  readonly rust: number;
  /** Ways between the gates: rubbed down to `pathColor` and smoother than the rest. */
  readonly path: number;
  readonly pathColor: number;
  /** Dirt at the foot of the walls. */
  readonly dirt: number;
  readonly dirtColor: number;
  /** Strokes of soles and crates. */
  readonly scuffs: number;
  readonly scuffColor: number;
  /** Setting-out lines in pencil. */
  readonly pencil: number;
}

export interface WallWear {
  /** Height of the seam the run marks start from, in metres, and how far they reach down. */
  readonly seam: number;
  readonly reach: number;
  readonly runs: number;
  readonly runColor: number;
  /** Part of the run marks that is rust. */
  readonly rust: number;
  /** Pieces broken off the edges of the panels. */
  readonly chips: number;
  readonly chipColor: number;
  /** Damp or dirt that climbs from the floor. */
  readonly damp: number;
  readonly dampColor: number;
  /** Strokes at the height of hips and crates. */
  readonly scuffs: number;
  readonly scuffColor: number;
  readonly pencil: number;
}

/** How the scan of a floor is drawn so that it holds up at the nearest camera. */
export interface FloorDetail {
  /** The second layer shows the same scan this many times smaller. */
  readonly finer: number;
  /** Strength of the second layer. */
  readonly grain: number;
  /** How far blotches wider than a hand are evened out. */
  readonly calm: number;
  /** Every slab shows a part of the scan of its own. Not for scans whose drawing runs on across the slabs. */
  readonly cut: boolean;
}

export interface SurfaceWear {
  readonly detail: FloorDetail;
  readonly floor: FloorWear;
  readonly wall: WallWear;
}

export const RUST = 0x35211a;

const floor = (o: Partial<FloorWear>): FloorWear => ({
  chips: 0,
  chipColor: 0x08090a,
  stains: 0,
  stainColor: 0x0b0c0e,
  rust: 0,
  path: 0,
  pathColor: 0x5b5e63,
  dirt: 0,
  dirtColor: 0x0c0c0d,
  scuffs: 0,
  scuffColor: 0x0a0a0b,
  pencil: 0,
  ...o,
});
const wall = (o: Partial<WallWear>): WallWear => ({
  seam: 1.68,
  reach: 1.1,
  runs: 0,
  runColor: 0x0b0c0e,
  rust: 0,
  chips: 0,
  chipColor: 0x4a4d52,
  damp: 0,
  dampColor: 0x0a0b0c,
  scuffs: 0,
  scuffColor: 0x0a0a0b,
  pencil: 0,
  ...o,
});
const detail = (finer: number, grain: number, calm = 0, cut = true): FloorDetail => ({
  finer,
  grain,
  calm,
  cut,
});

export const SURFACE_WEAR: Readonly<Record<TilesetId, SurfaceWear>> = {
  // Sector I. The Outpost is swept and only trodden; Corroded Noir is cold concrete with a few spots of rust; Tenement Row is oily; the Vault loses its chalk.
  projection_sanctuary: {
    detail: detail(2.3, 0.7),
    floor: floor({ path: 0.5, pathColor: 0x2c3138, scuffs: 0.45, scuffColor: 0x4a5058, dirt: 0.5 }),
    wall: wall({ runs: 0.35, chips: 0.2, damp: 0.4, scuffs: 0.3 }),
  },
  corroded_noir: {
    detail: detail(2.9, 3, 0.8),
    floor: floor({
      chips: 0.85,
      stains: 0.55,
      rust: 0.22,
      path: 0.55,
      pathColor: 0x4b5057,
      dirt: 0.75,
      scuffs: 0.5,
      scuffColor: 0x5a5f66,
    }),
    wall: wall({ runs: 0.8, rust: 0.3, chips: 0.7, damp: 0.6, scuffs: 0.35 }),
  },
  subdeck_media: {
    detail: detail(2.6, 2.7, 0.3),
    floor: floor({
      chips: 0.6,
      chipColor: 0x0c0e11,
      stains: 0.85,
      stainColor: 0x07090c,
      path: 0.6,
      pathColor: 0x3f474f,
      dirt: 0.6,
      scuffs: 0.75,
      scuffColor: 0x090a0c,
    }),
    wall: wall({
      seam: 1.85,
      reach: 1,
      runs: 0.6,
      runColor: 0x46525c,
      chips: 0.45,
      chipColor: 0x46505a,
      damp: 0.8,
      scuffs: 0.6,
    }),
  },
  cyanotype_vault: {
    detail: detail(2.4, 0.6, 0, false),
    floor: floor({
      chips: 0.45,
      chipColor: 0x0a1a38,
      stains: 0.4,
      stainColor: 0x07142c,
      path: 0.4,
      pathColor: 0x24406c,
      dirt: 0.4,
      dirtColor: 0x060e1e,
      scuffs: 0.35,
      scuffColor: 0x7f93ad,
    }),
    wall: wall({
      seam: 2.36,
      reach: 1.6,
      runs: 0.6,
      runColor: 0x5a7296,
      chips: 0.35,
      chipColor: 0x4d6690,
      damp: 0.45,
      dampColor: 0x050d1c,
    }),
  },
  // Sector II: heat and iron. Verdigris in the lightbox, scale in the forge, sticky drops in the resin.
  hub_foundry: {
    detail: detail(2, 0.35),
    floor: floor({ rust: 0.4, path: 0.55, pathColor: 0x4d4034, dirt: 0.6, dirtColor: 0x0f0b08, scuffs: 0.4 }),
    wall: wall({ runs: 0.5, rust: 0.6, chips: 0.35, damp: 0.5 }),
  },
  sodium_lightbox: {
    detail: detail(2.6, 0.75),
    floor: floor({
      chips: 0.75,
      chipColor: 0x1b1814,
      stains: 0.5,
      stainColor: 0x241c12,
      path: 0.5,
      pathColor: 0x67625a,
      dirt: 0.55,
      dirtColor: 0x17120c,
      scuffs: 0.3,
    }),
    wall: wall({ seam: 2.05, reach: 1.5, runs: 0.75, runColor: 0x35564e, chips: 0.45, damp: 0.4 }),
  },
  ferrofluid_forge: {
    detail: detail(2.2, 2.1, 0.6),
    floor: floor({
      chips: 0.5,
      chipColor: 0x120b08,
      stains: 0.35,
      stainColor: 0x140c08,
      rust: 0.75,
      path: 0.7,
      pathColor: 0x5f4a3d,
      dirt: 0.5,
      dirtColor: 0x120a06,
      scuffs: 0.45,
      scuffColor: 0x8a7668,
    }),
    wall: wall({ seam: 2.3, reach: 2, runs: 0.7, rust: 1, chips: 0.25, damp: 0.35, scuffs: 0.5 }),
  },
  amber_dew: {
    detail: detail(2.2, 0.45),
    floor: floor({
      stains: 0.3,
      stainColor: 0x120a04,
      path: 0.45,
      pathColor: 0x2a1a0c,
      dirt: 0.5,
      dirtColor: 0x0c0703,
    }),
    wall: wall({ seam: 2.6, reach: 2.3, runs: 0.55, runColor: 0x4a2c0c, damp: 0.5, dampColor: 0x0c0703 }),
  },
  // Sector III: polished rooms. Feet leave more than time does.
  hub_gallery: {
    detail: detail(2.3, 0.3),
    floor: floor({ path: 0.35, pathColor: 0x2a2632, scuffs: 0.55, scuffColor: 0x3d384a, dirt: 0.3 }),
    wall: wall({ damp: 0.25, scuffs: 0.45, scuffColor: 0x3a3546 }),
  },
  bloom_gallery: {
    detail: detail(2, 1),
    floor: floor({
      chips: 0.25,
      stains: 0.55,
      stainColor: 0x0a0910,
      path: 0.3,
      pathColor: 0x29253a,
      scuffs: 0.5,
      scuffColor: 0x47415c,
      dirt: 0.35,
    }),
    wall: wall({ seam: 2.4, reach: 1.2, runs: 0.35, runColor: 0x0b0910, damp: 0.35, scuffs: 0.3 }),
  },
  triptych_monolith: {
    detail: detail(2.4, 0.9),
    floor: floor({
      chips: 0.45,
      path: 0.45,
      pathColor: 0x34343c,
      scuffs: 0.65,
      scuffColor: 0x55555f,
      dirt: 0.35,
    }),
    wall: wall({
      seam: 2.5,
      reach: 0.9,
      runs: 0.3,
      chips: 0.3,
      chipColor: 0x3c3c43,
      scuffs: 0.5,
      scuffColor: 0x4c4c55,
    }),
  },
  polarized_prism: {
    detail: detail(2.1, 0.35),
    floor: floor({
      chips: 0.35,
      chipColor: 0x0c0204,
      scuffs: 0.5,
      scuffColor: 0x7a3542,
      dirt: 0.4,
      dirtColor: 0x0c0305,
    }),
    wall: wall({
      chips: 0.3,
      chipColor: 0x6d2a36,
      scuffs: 0.35,
      scuffColor: 0x5e2530,
      damp: 0.3,
      dampColor: 0x0a0204,
    }),
  },
  // Sector IV: paper, plaster, frost. Pencil and grey soles, no rust.
  hub_bleach: {
    detail: detail(3.2, 0.3, 0, false),
    floor: floor({
      path: 0.3,
      pathColor: 0xc9c9cd,
      scuffs: 0.45,
      scuffColor: 0x8b8c92,
      pencil: 0.5,
      dirt: 0.2,
      dirtColor: 0xa4a5aa,
    }),
    wall: wall({ scuffs: 0.4, scuffColor: 0x86878d, pencil: 0.55, damp: 0.15, dampColor: 0xa0a1a7 }),
  },
  white_void: {
    detail: detail(2.2, 0.8),
    floor: floor({
      chips: 0.4,
      chipColor: 0x86828e,
      path: 0.4,
      pathColor: 0xc4c2ca,
      scuffs: 0.95,
      scuffColor: 0x5a5662,
      pencil: 0.6,
      dirt: 0.3,
      dirtColor: 0x9c98a3,
    }),
    wall: wall({
      seam: 2.2,
      reach: 1,
      runs: 0.25,
      runColor: 0xa29da8,
      chips: 0.3,
      chipColor: 0x9d99a4,
      scuffs: 0.65,
      scuffColor: 0x7a7682,
      pencil: 0.4,
      damp: 0.25,
      dampColor: 0x9a96a1,
    }),
  },
  schematic_vellum: {
    detail: detail(3.4, 0.3, 0, false),
    floor: floor({
      path: 0.25,
      pathColor: 0xd2d0c8,
      scuffs: 0.55,
      scuffColor: 0x6e6d69,
      pencil: 0.9,
      dirt: 0.15,
      dirtColor: 0xb0aea5,
    }),
    wall: wall({ scuffs: 0.3, scuffColor: 0x8a8984, pencil: 0.9 }),
  },
  frost_monolith: {
    detail: detail(2.4, 0.6),
    floor: floor({
      chips: 0.55,
      chipColor: 0x7d8796,
      stains: 0.3,
      stainColor: 0xa6b1c0,
      path: 0.45,
      pathColor: 0xb2bcc9,
      scuffs: 0.4,
      scuffColor: 0x66707e,
      pencil: 0.2,
      dirt: 0.25,
      dirtColor: 0x8b96a5,
    }),
    wall: wall({
      seam: 2.7,
      reach: 1.8,
      runs: 0.45,
      runColor: 0x8d9bae,
      chips: 0.35,
      chipColor: 0x7d8898,
      scuffs: 0.3,
      scuffColor: 0x6c7686,
      pencil: 0.2,
    }),
  },
  // Sector V: things that break. Lime below the seams, ash on the floor.
  hub_collapse: {
    detail: detail(2.4, 0.9),
    floor: floor({
      chips: 0.7,
      stains: 0.4,
      path: 0.5,
      pathColor: 0x33353a,
      dirt: 0.7,
      scuffs: 0.35,
      scuffColor: 0x4d4f55,
    }),
    wall: wall({ runs: 0.5, runColor: 0x44464b, rust: 0.25, chips: 0.6, damp: 0.55 }),
  },
  splintered_web: {
    detail: detail(2.8, 1.5),
    floor: floor({
      chips: 1,
      chipColor: 0x040405,
      stains: 0.45,
      path: 0.35,
      pathColor: 0x34373c,
      dirt: 0.6,
      dirtColor: 0x3a3c40,
      scuffs: 0.4,
      scuffColor: 0x565a60,
    }),
    wall: wall({ seam: 1.15, reach: 0.9, runs: 0.55, runColor: 0x4b4e53, chips: 0.9, damp: 0.4 }),
  },
  astrolabe_abyss: {
    detail: detail(2.4, 1.4),
    floor: floor({
      chips: 0.3,
      chipColor: 0x05070b,
      stains: 0.4,
      stainColor: 0x070a10,
      path: 0.65,
      pathColor: 0x35404f,
      scuffs: 0.85,
      scuffColor: 0x506078,
      dirt: 0.4,
      dirtColor: 0x06080c,
    }),
    wall: wall({
      seam: 1.15,
      reach: 1.1,
      runs: 0.35,
      runColor: 0x070a10,
      scuffs: 0.7,
      scuffColor: 0x4a586c,
      damp: 0.3,
    }),
  },
  synaptic_cortex: {
    detail: detail(1.6, 1),
    floor: floor({
      chips: 0.35,
      stains: 0.7,
      stainColor: 0x0b080a,
      path: 0.6,
      pathColor: 0x35302f,
      dirt: 0.55,
      dirtColor: 0x0f0b09,
      scuffs: 0.45,
      scuffColor: 0x4c423a,
    }),
    wall: wall({
      seam: 1.95,
      reach: 1.7,
      runs: 0.65,
      runColor: 0x2c2118,
      damp: 0.6,
      dampColor: 0x0c0908,
      scuffs: 0.3,
    }),
  },
  wet_room_finale: {
    detail: detail(2.4, 0.9),
    floor: floor({
      chips: 0.35,
      stains: 0.6,
      stainColor: 0x08090b,
      path: 0.3,
      pathColor: 0x2b2d32,
      dirt: 0.4,
      scuffs: 0.25,
    }),
    wall: wall({ seam: 2.4, reach: 2.2, runs: 0.7, runColor: 0x3c3f44, damp: 0.7 }),
  },
};
