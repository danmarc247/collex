/**
 * Shared zero-dependency world vocabulary constants and plain structural types.
 *
 * Imported by both `src/sim` and `src/engine` (and `src/game`). Must never import from
 * `src/sim`, `src/engine`, `src/game`, `three`, `zod`, or the DOM.
 */

/** Floor surface per cell: drives material, footstep sound and ambience. */
export const Surface = {
  NONE: 0,
  ASPHALT: 1,
  CONCRETE: 2,
  GRATE: 3,
  LINOLEUM: 4,
  FLOODED: 5,
  PLYWOOD: 6,
} as const;
export type SurfaceId = (typeof Surface)[keyof typeof Surface];

export const THEMES = ['reference', 'hub', 'tenement', 'foundry', 'stacks'] as const;
export type Theme = (typeof THEMES)[number];

/** Scenes the simulation can hold. 'stacks' holds the finale and the Debug previews of Sectors III to V. */
export type SceneId = Theme;

/** Themes a generated sector can have. */
export type SectorTheme = 'tenement' | 'foundry' | 'stacks';

/** Ambience zone of a room. The audio engine blends layers by zone. */
export const ZONES = [
  'street',
  'alley',
  'tenement',
  'foundry',
  'vault',
  'flooded',
  'breakroom',
  'shaft',
] as const;
export type Zone = (typeof ZONES)[number];

export const LIGHT_KINDS = ['tube', 'sign', 'flood', 'crt', 'sodium', 'barrel_fire', 'emergency'] as const;
export type LightKind = (typeof LIGHT_KINDS)[number];

/** How a light misbehaves. The renderer and the audio engine share this value. */
export const FLICKERS = ['steady', 'buzz', 'dying', 'strobe', 'pulse'] as const;
export type Flicker = (typeof FLICKERS)[number];

export interface LevelLight {
  kind: LightKind;
  x: number;
  y: number;
  z: number;
  /** 0xRRGGBB. */
  color: number;
  intensity: number;
  radius: number;
  flicker: Flicker;
  /** Rotation about y in quarter turns, for tubes and signs. */
  rot: number;
}

export const ENEMY_KINDS = ['standin', 'drone', 'enforcer', 'heretic', 'runner', 'understudy'] as const;
export type EnemyKind = (typeof ENEMY_KINDS)[number];

export const STATION_KINDS = [
  'merchant',
  'gaffer',
  'supervisor',
  'vending',
  'proptable',
  'dubbing',
  'gate',
  'exit',
] as const;
export type StationKind = (typeof STATION_KINDS)[number];

export const ITEM_SLOTS = ['weapon', 'head', 'chest', 'gloves', 'boots', 'lanyard'] as const;
export type ItemSlot = (typeof ITEM_SLOTS)[number];

/** What an item is. 'lens' and 'cue' go into Rig Frame sockets; 'prop' is the worthless brick. */
export type ItemKind = ItemSlot | 'lens' | 'cue' | 'prop';

export const WEAPON_CLASSES = ['halberd', 'baton', 'shotgun', 'rifle', 'proptool'] as const;
export type WeaponClass = (typeof WEAPON_CLASSES)[number];

/** 1 Issue, 2 Field-Modified, 3 Contraband, 4 Experimental Prototype, 5 Socketed Rig Frame, 6 Unredacted Paradox. */
export type Tier = 1 | 2 | 3 | 4 | 5 | 6;

/** Paint colours left on the floor. The id is also stored in the paint grid. */
export const Paint = {
  NONE: 0,
  CYAN: 1,
  CRIMSON: 2,
  OCHRE: 3,
  AMBER: 4,
  WHITE: 5,
  FOAM: 6,
  VOID: 7,
} as const;
export type PaintId = (typeof Paint)[keyof typeof Paint];

export type TensionBand =
  'recon' | 'escalating' | 'compressed' | 'boss_telegraph' | 'boss_climax' | 'extraction_relief';

export type BossPhase = 1 | 2 | 3;

/** Minimal structural level payload emitted on `gameBus` (`level:built`). */
export interface LevelBuiltPayload {
  readonly v: number;
  readonly theme: Theme;
  readonly seed: number;
  readonly depth: number;
  readonly w: number;
  readonly h: number;
}

/** Moments of the finale. The simulation decides when, the story decides what is said. */
export const FINALE_CUES = [
  'address',
  'sovereign_rises',
  'sovereign_after_death',
  'sovereign_again',
  'sovereign_floor_rings',
  'sovereign_folds_room',
  'sovereign_player_hurt',
  'sovereign_player_still',
  'sovereign_core',
  'sovereign_down',
  'last_words',
  'last_words_sovereign',
] as const;
export type FinaleCue = (typeof FINALE_CUES)[number];

/** Audio/visual beats emitted during the finale's Silence phase (steps 0, 240, 360, 480). */
export const SILENCE_BEATS = ['chimes_stutter', 'radio_ping', 'emitter_off', 'water_still'] as const;
export type SilenceBeat = (typeof SILENCE_BEATS)[number];
