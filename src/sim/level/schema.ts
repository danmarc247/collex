import { z } from 'zod';

/**
 * A level is data. The game loads levels only through this schema (level-generation skill).
 * Grid: w x h cells of 1 m. Cell (cx, cy) covers world x in [cx, cx+1), z in [cy, cy+1).
 * World +x is east, +z is south, y is up. Index = cy * w + cx.
 */
export const GENERATOR_VERSION = 1;

export const Tile = { VOID: 0, FLOOR: 1, WALL: 2 } as const;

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

export const THEMES = ['reference', 'hub', 'tenement', 'foundry', 'stacks'] as const;
export const ThemeSchema = z.enum(THEMES);
export type Theme = z.infer<typeof ThemeSchema>;

export const ROOM_KINDS = [
  'start',
  'corridor',
  'combat',
  'elite',
  'boss',
  'exit',
  'vendor',
  'anchor',
] as const;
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
export const ZoneSchema = z.enum(ZONES);
export type Zone = z.infer<typeof ZoneSchema>;

export const RoomSchema = z.object({
  id: z.number().int(),
  x: z.number().int(),
  y: z.number().int(),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  kind: z.enum(ROOM_KINDS),
  zone: ZoneSchema,
  /** True for hand-set rooms stamped from a template; false for generated ones. */
  anchor: z.boolean(),
});
export type Room = z.infer<typeof RoomSchema>;

export const PROP_KINDS = [
  'crate',
  'barrel',
  'barrel_red',
  'dumpster',
  'vending',
  'telescreen',
  'pipe',
  'cable_spool',
  'plywood_flat',
  'scaffold',
  'locker',
  'table',
  'chair',
  'office_chair',
  'floodlight_stand',
  'camera_post',
  'rubble',
  'ac_unit',
  'terminal',
  'cart',
  'booth',
] as const;
export const PropSchema = z.object({
  kind: z.enum(PROP_KINDS),
  x: z.number(),
  z: z.number(),
  /** Rotation about y in quarter turns (0..3). */
  rot: z.number().int().min(0).max(3),
  /** Solid props block movement and navigation for their cell. */
  solid: z.boolean(),
  /** Breakable props can be destroyed by attacks (drops scrip; camera posts raise Friction). */
  breakable: z.boolean(),
});
export type Prop = z.infer<typeof PropSchema>;
export type PropKind = Prop['kind'];

export const LIGHT_KINDS = ['tube', 'sign', 'flood', 'crt', 'sodium', 'barrel_fire', 'emergency'] as const;
/** How a light misbehaves. The renderer and the audio engine share this value. */
export const FLICKERS = ['steady', 'buzz', 'dying', 'strobe', 'pulse'] as const;
export const LightSchema = z.object({
  kind: z.enum(LIGHT_KINDS),
  x: z.number(),
  y: z.number(),
  z: z.number(),
  /** 0xRRGGBB. */
  color: z.number().int().min(0).max(0xffffff),
  intensity: z.number().positive(),
  radius: z.number().positive(),
  flicker: z.enum(FLICKERS),
  /** Rotation about y in quarter turns, for tubes and signs. */
  rot: z.number().int().min(0).max(3),
});
export type LevelLight = z.infer<typeof LightSchema>;

export const ENEMY_KINDS = ['standin', 'drone', 'enforcer', 'heretic', 'runner', 'understudy'] as const;
export const EnemyKindSchema = z.enum(ENEMY_KINDS);
export type EnemyKind = z.infer<typeof EnemyKindSchema>;

export const SpawnSchema = z.object({
  kind: EnemyKindSchema,
  x: z.number(),
  z: z.number(),
  /** Enemies of one pack wake together. */
  pack: z.number().int(),
  room: z.number().int(),
  elite: z.boolean(),
  /** Ecology species id from the sector's tileset roster (enemies/ecology.ts); kind is its base kind. */
  species: z.string().optional(),
});
export type Spawn = z.infer<typeof SpawnSchema>;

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
export const StationKindSchema = z.enum(STATION_KINDS);
export type StationKind = z.infer<typeof StationKindSchema>;
export const StationSchema = z.object({
  kind: StationKindSchema,
  x: z.number(),
  z: z.number(),
  rot: z.number().int().min(0).max(3),
});
export type Station = z.infer<typeof StationSchema>;

const Point = z.object({ x: z.number(), z: z.number() });

export const LevelSchema = z.object({
  v: z.literal(GENERATOR_VERSION),
  theme: ThemeSchema,
  seed: z.number().int(),
  /** Floor number in the endless dungeon; 0 elsewhere. */
  depth: z.number().int().min(0),
  w: z.number().int().min(8).max(320),
  h: z.number().int().min(8).max(320),
  /** Tile per cell, length w*h. */
  tiles: z.array(z.number().int().min(0).max(2)),
  /** Surface per cell, length w*h. */
  surface: z.array(z.number().int().min(0).max(6)),
  rooms: z.array(RoomSchema),
  /** Undirected room connections as pairs of room ids. */
  links: z.array(z.tuple([z.number().int(), z.number().int()])),
  props: z.array(PropSchema),
  lights: z.array(LightSchema),
  spawns: z.array(SpawnSchema),
  stations: z.array(StationSchema),
  start: Point,
  /** Where the sector ends (an 'exit' station stands here). Hub and reference: equal to start. */
  exit: Point,
});
export type Level = z.infer<typeof LevelSchema>;

export const cellIndex = (level: { w: number }, cx: number, cy: number) => cy * level.w + cx;
