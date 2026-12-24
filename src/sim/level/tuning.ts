import type { SceneId } from '../actions';
import type { EnemyKind, LevelLight, PropKind, Zone } from './schema';
import { Surface } from './schema';

/** All tuning numbers of the level generators live here. */

export type SurfaceId = (typeof Surface)[keyof typeof Surface];
export type SectorTheme = 'tenement' | 'foundry' | 'stacks';
type LightKind = LevelLight['kind'];
type Flicker = LevelLight['flicker'];

export const PLACE_NAMES: Record<SceneId, string> = {
  hub: 'OUTPOST-04',
  tenement: 'TENEMENT ROW',
  foundry: 'FOUNDRY VAULTS',
  stacks: 'THE STACKS',
  reference: 'REFERENCE',
};

/** The Zones of Sectors I and II. */
export const EARLY_ZONE_NAMES = Object.freeze({
  corroded_noir: 'CORRODED NOIR',
  subdeck_media: 'SUB-DECK MEDIA',
  cyanotype_vault: 'CYANOTYPE VAULT',
  sodium_lightbox: 'SODIUM LIGHTBOX',
  ferrofluid_forge: 'FERROFLUID FORGE',
  amber_dew: 'AMBER DEW',
});

/** Sector III gallery zones run in the foundry scene but carry their own names. */
export const GALLERY_ZONE_NAMES = Object.freeze({
  bloom_gallery: 'BLOOM GALLERY',
  triptych_monolith: 'TRIPTYCH MONOLITH',
  polarized_prism: 'POLARIZED PRISM',
});

/** Sectors IV and V use the Foundry scene. The finale uses the Stacks scene. */
export const LATE_ZONE_NAMES = Object.freeze({
  white_void: 'WHITE VOID',
  schematic_vellum: 'SCHEMATIC VELLUM',
  frost_monolith: 'FROST MONOLITH',
  splintered_web: 'SPLINTERED WEB',
  astrolabe_abyss: 'ASTROLABE ABYSS',
  synaptic_cortex: 'SYNAPTIC CORTEX',
  wet_room_finale: 'SUB-LEVEL 00 // CONDENSER PLENUM',
});

/** GAME.md palette, as light colours. */
export const PALETTE = {
  sodium: 0xffb347,
  cyan: 0x18e0d0,
  magenta: 0xff2e88,
  crimson: 0xd1123f,
  ultraviolet: 0x7a3cff,
  coldWhite: 0xcfe8ff,
} as const;
export type PaletteName = keyof typeof PALETTE;

/** Which props block movement and which break when hit. */
export const PROP_RULES: Record<PropKind, { solid: boolean; breakable: boolean }> = {
  crate: { solid: true, breakable: true },
  barrel: { solid: true, breakable: false },
  barrel_red: { solid: true, breakable: true },
  dumpster: { solid: true, breakable: false },
  vending: { solid: true, breakable: false },
  telescreen: { solid: true, breakable: true },
  pipe: { solid: true, breakable: false },
  cable_spool: { solid: false, breakable: true },
  plywood_flat: { solid: true, breakable: true },
  scaffold: { solid: true, breakable: false },
  locker: { solid: true, breakable: true },
  table: { solid: true, breakable: true },
  chair: { solid: false, breakable: true },
  office_chair: { solid: false, breakable: true },
  floodlight_stand: { solid: true, breakable: true },
  camera_post: { solid: true, breakable: true },
  rubble: { solid: false, breakable: false },
  ac_unit: { solid: true, breakable: false },
  terminal: { solid: true, breakable: true },
  cart: { solid: true, breakable: true },
  booth: { solid: true, breakable: false },
};

/** Light recipes: kind, colours it may take, height, radius, intensity ranges. */
export interface LightRecipe {
  kind: LightKind;
  colors: readonly PaletteName[];
  y: readonly [number, number];
  radius: readonly [number, number];
  intensity: readonly [number, number];
}
export const LIGHT_RECIPES: Record<LightKind, LightRecipe> = {
  tube: {
    kind: 'tube',
    colors: ['coldWhite', 'coldWhite', 'cyan'],
    y: [2.6, 3.2],
    radius: [5, 8],
    intensity: [5, 9],
  },
  sign: {
    kind: 'sign',
    colors: ['magenta', 'cyan', 'ultraviolet', 'crimson', 'magenta'],
    y: [2.2, 3.0],
    radius: [5, 7],
    intensity: [4, 8],
  },
  flood: {
    kind: 'flood',
    colors: ['coldWhite', 'sodium'],
    y: [3.0, 3.5],
    radius: [8, 10],
    intensity: [10, 14],
  },
  crt: {
    kind: 'crt',
    colors: ['cyan', 'coldWhite', 'ultraviolet'],
    y: [2.2, 2.6],
    radius: [5, 6],
    intensity: [4, 6],
  },
  sodium: { kind: 'sodium', colors: ['sodium'], y: [3.0, 3.5], radius: [7, 10], intensity: [9, 14] },
  barrel_fire: { kind: 'barrel_fire', colors: ['sodium'], y: [2.2, 2.5], radius: [5, 7], intensity: [6, 10] },
  emergency: { kind: 'emergency', colors: ['crimson'], y: [2.4, 3.0], radius: [5, 8], intensity: [5, 9] },
};

/** About a third of the lights misbehave. */
export const FLICKER_WEIGHTS: readonly (readonly [Flicker, number])[] = [
  ['steady', 52],
  ['pulse', 14],
  ['buzz', 22],
  ['dying', 9],
  ['strobe', 3],
];

export const MAX_LIGHTS = 420;
/** Spawn cap per sector (480 until Build 134; see placementTuning.ts for the step-time measurement). */
export const MAX_SPAWNS = 600;
/** Build 136 sector side lengths (cells) before `bigger-sectors` scaling. */
export const BUILD_136_SECTOR_SIZE: Record<SectorTheme, number> = {
  tenement: 136,
  foundry: 148,
  stacks: 128,
};
/** Build 136 recorded baseline enemies per 100 floor cells (mean over seeds 1..10 at depth 1). */
export const BUILD_136_DENSITY_PER_100: Record<SectorTheme, number> = {
  tenement: 2.64,
  foundry: 2.6,
  stacks: 2.6,
};
/** Corridor light spacing in cells. */
export const CORRIDOR_LIGHT_STEP = 11;
/** No spawn closer than this to the start point (metres). */
export const SPAWN_CLEAR_RADIUS = 8;
export const MAX_ATTEMPTS = 20;

export interface RoomStyle {
  name: string;
  zone: Zone;
  surface: SurfaceId;
  /** Second surface, sprinkled by noise (0 = none). */
  patch: SurfaceId;
  patchAmount: number;
  weight: number;
  /** Prop kinds for clutter along the walls. */
  clutter: readonly PropKind[];
  /** Light kinds used in rooms of this style. */
  lights: readonly LightKind[];
  /** Fraction of wall-side cells that get clutter. */
  density: number;
}

export interface SectorParams {
  size: number;
  /** BSP: leaves are split while bigger than maxLeaf, never below minLeaf. */
  minLeaf: number;
  maxLeaf: number;
  minRoom: number;
  corridorWidth: readonly [number, number];
  corridorSurface: SurfaceId;
  corridorZone: Zone;
  corridorLights: readonly LightKind[];
  /** Chance to add a loop link between nearby rooms. */
  loopChance: number;
  loopReach: number;
  styles: readonly RoomStyle[];
  spawnTotal: readonly [number, number];
  packSize: readonly [number, number];
  enemies: readonly (readonly [EnemyKind, number])[];
  /** Escort kinds for elite or boss rooms. */
  escorts: readonly EnemyKind[];
  cameraPosts: readonly [number, number];
}

const TENEMENT_STYLES: RoomStyle[] = [
  {
    name: 'block',
    zone: 'tenement',
    surface: Surface.CONCRETE,
    patch: Surface.LINOLEUM,
    patchAmount: 0.45,
    weight: 4,
    clutter: ['crate', 'barrel', 'table', 'chair', 'locker', 'rubble', 'ac_unit', 'cart', 'cable_spool'],
    lights: ['tube', 'tube', 'crt', 'emergency', 'sign'],
    density: 0.32,
  },
  {
    name: 'court',
    zone: 'alley',
    surface: Surface.ASPHALT,
    patch: Surface.FLOODED,
    patchAmount: 0.18,
    weight: 2,
    clutter: ['dumpster', 'barrel', 'crate', 'rubble', 'cart', 'ac_unit', 'cable_spool'],
    lights: ['sodium', 'barrel_fire', 'sign'],
    density: 0.28,
  },
  {
    name: 'plaza',
    zone: 'street',
    surface: Surface.ASPHALT,
    patch: Surface.FLOODED,
    patchAmount: 0.22,
    weight: 2,
    clutter: ['dumpster', 'barrel', 'rubble', 'scaffold', 'crate', 'cart'],
    lights: ['sodium', 'sign', 'flood', 'sign'],
    density: 0.22,
  },
];

const FOUNDRY_STYLES: RoomStyle[] = [
  {
    name: 'hall',
    zone: 'foundry',
    surface: Surface.GRATE,
    patch: Surface.CONCRETE,
    patchAmount: 0.4,
    weight: 4,
    clutter: ['pipe', 'barrel', 'crate', 'scaffold', 'cable_spool', 'cart', 'terminal', 'rubble'],
    lights: ['flood', 'sodium', 'emergency', 'tube'],
    density: 0.3,
  },
  {
    name: 'vault',
    zone: 'vault',
    surface: Surface.CONCRETE,
    patch: Surface.GRATE,
    patchAmount: 0.2,
    weight: 2,
    clutter: ['crate', 'locker', 'terminal', 'pipe', 'cart', 'barrel'],
    lights: ['tube', 'emergency', 'crt'],
    density: 0.34,
  },
  {
    name: 'flooded',
    zone: 'flooded',
    surface: Surface.FLOODED,
    patch: Surface.GRATE,
    patchAmount: 0.3,
    weight: 1.5,
    clutter: ['pipe', 'barrel', 'rubble', 'crate', 'cable_spool'],
    lights: ['sodium', 'emergency', 'barrel_fire'],
    density: 0.22,
  },
];

const STACKS_STYLES: RoomStyle[] = [
  { ...(TENEMENT_STYLES[0] as RoomStyle), zone: 'tenement', weight: 1.5 },
  { ...(FOUNDRY_STYLES[0] as RoomStyle), weight: 1.5 },
  { ...(FOUNDRY_STYLES[1] as RoomStyle), weight: 2 },
  { ...(FOUNDRY_STYLES[2] as RoomStyle), weight: 1.5 },
  {
    name: 'shaft',
    zone: 'shaft',
    surface: Surface.CONCRETE,
    patch: Surface.GRATE,
    patchAmount: 0.35,
    weight: 2.5,
    clutter: ['crate', 'barrel', 'scaffold', 'pipe', 'rubble', 'cable_spool', 'terminal'],
    lights: ['emergency', 'tube', 'sign', 'crt', 'flood'],
    density: 0.28,
  },
];

export const SECTOR_PARAMS: Record<SectorTheme, SectorParams> = {
  tenement: {
    /** growing-sectors: the first sector is the smallest (1.25 x Build 136). */
    size: 170,
    minLeaf: 12,
    maxLeaf: 22,
    minRoom: 7,
    corridorWidth: [2, 4],
    corridorSurface: Surface.ASPHALT,
    corridorZone: 'alley',
    corridorLights: ['sodium', 'sign', 'sodium', 'emergency'],
    loopChance: 0.45,
    loopReach: 24,
    styles: TENEMENT_STYLES,
    spawnTotal: [520, 600],
    packSize: [6, 12],
    enemies: [
      ['standin', 10],
      ['runner', 6],
      ['drone', 3],
      ['enforcer', 1.6],
    ],
    escorts: ['enforcer', 'runner', 'standin'],
    cameraPosts: [2, 5],
  },
  foundry: {
    /** growing-sectors: 190 would already reach the spawn cap (measured target 602), so 180 (about 540). */
    size: 180,
    minLeaf: 14,
    maxLeaf: 26,
    minRoom: 8,
    corridorWidth: [3, 4],
    corridorSurface: Surface.GRATE,
    corridorZone: 'foundry',
    corridorLights: ['tube', 'emergency', 'sodium'],
    loopChance: 0.38,
    loopReach: 28,
    styles: FOUNDRY_STYLES,
    spawnTotal: [560, 600],
    packSize: [7, 14],
    enemies: [
      ['enforcer', 6],
      ['heretic', 5],
      ['drone', 4],
      ['standin', 5],
    ],
    escorts: ['enforcer', 'heretic'],
    cameraPosts: [2, 5],
  },
  stacks: {
    /** growing-sectors: Stacks floor 0; every deeper floor uses STACKS_SCALING.cappedSize. */
    size: 186,
    minLeaf: 12,
    maxLeaf: 22,
    minRoom: 7,
    corridorWidth: [2, 4],
    corridorSurface: Surface.CONCRETE,
    corridorZone: 'shaft',
    corridorLights: ['emergency', 'tube', 'sign', 'crt'],
    loopChance: 0.4,
    loopReach: 24,
    styles: STACKS_STYLES,
    spawnTotal: [450, 560],
    packSize: [6, 12],
    enemies: [
      ['standin', 6],
      ['runner', 5],
      ['drone', 4],
      ['enforcer', 3],
      ['heretic', 3],
    ],
    escorts: ['enforcer', 'heretic', 'runner'],
    cameraPosts: [2, 5],
  },
};

/** Stacks growth per depth. */
export const STACKS_SCALING = {
  /**
   * Side of every Stacks floor from 1 on (growing-sectors): the side at which the Stacks spawn
   * target reaches MAX_SPAWNS. Derived from 40 seeds (19 Dec 2026): median floor share about 0.63,
   * so 186 gives a target of about 571 and 196 about 628 (capped at 600). From this floor on the
   * total stays at the cap and pressure rises through pack size and elites only.
   */
  cappedSize: 196,
  spawnsPerDepth: 24,
  /** Pack size bounds grow by one every this many floors. */
  packStepDepth: 2,
  maxPack: 16,
  /** From this depth on the staging shows: plywood floors, scaffolds, flats. */
  stagingDepth: 4,
  plywoodPerDepth: 0.06,
  maxPlywood: 0.5,
} as const;

/**
 * Cave interiors (`labyrinth.ts`): chance per sector that some plain combat chambers get a
 * cellular-automata rock interior and the share of eligible chambers that get one. The automaton is
 * rot-js (BSD-3-Clause, true six-neighbour hex rule, `rot` settings).
 */
export const LABYRINTH = {
  sectorChance: { tenement: 0.3, foundry: 0.4, stacks: 0.35 } as Record<SectorTheme, number>,
  /** From this stacks depth on, every floor rolls the higher chance below. */
  deepStacksDepth: 3,
  deepStacksChance: 0.55,
  roomChance: 0.7,
  minRoomSide: 9,
  /** Cells within this hex distance of the chamber centre always stay floor. */
  keepRadius: 1,
  /**
   * rot-js hex automaton: rock is alive; `born` / `survive` count rock among the six hex
   * neighbours. The mask's outer ring is sealed as rock; `connect` joins open pockets.
   */
  rot: { fill: 0.45, born: [5, 6], survive: [4, 5, 6], iterations: 2, connect: true },
} as const;
