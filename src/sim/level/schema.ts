import { z } from 'zod';
import { SUPPORT_ROLES } from '../../shared/supportRoles';
import {
  ENEMY_KINDS,
  FLICKERS,
  LIGHT_KINDS,
  STATION_KINDS,
  Surface,
  THEMES,
  ZONES,
} from '../../shared/worldVocab';

export type { EnemyKind, LevelLight, StationKind, Theme, Zone } from '../../shared/worldVocab';
export { ENEMY_KINDS, FLICKERS, LIGHT_KINDS, STATION_KINDS, Surface, THEMES, ZONES };

/**
 * A level is data. The game loads levels only through this schema (level-generation skill).
 * Grid: w x h cells of 1 m. Cell (cx, cy) covers world x in [cx, cx+1), z in [cy, cy+1).
 * World +x is east, +z is south, y is up. Index = cy * w + cx.
 */
export const GENERATOR_VERSION = 2;

export const Tile = { VOID: 0, FLOOR: 1, WALL: 2 } as const;

export const ThemeSchema = z.enum(THEMES);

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
export const ZoneSchema = z.enum(ZONES);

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
export const PropSchema = z
  .object({
    kind: z.enum(PROP_KINDS),
    x: z.number(),
    z: z.number(),
    /** Rotation about y in quarter turns (0..3). */
    rot: z.number().int().min(0).max(3),
    /** Optional sixteenth turns in radians for loose litter. */
    yaw: z
      .number()
      .min(0)
      .lt(2 * Math.PI)
      .optional(),
    /** Solid props block movement and navigation for their cell. */
    solid: z.boolean(),
    /** Breakable props can be destroyed by attacks (drops scrip; camera posts raise Friction). */
    breakable: z.boolean(),
  })
  .refine(
    ({ kind, solid, yaw }) => {
      if (yaw === undefined) return true;
      const steps = (yaw * 8) / Math.PI;
      return (
        !solid &&
        ['rubble', 'cable_spool', 'chair', 'office_chair'].includes(kind) &&
        Math.round(steps) < 16 &&
        Math.abs(steps - Math.round(steps)) < 1e-10
      );
    },
    { path: ['yaw'], message: 'Only non-solid litter may rotate in sixteenth turns' },
  );
export type Prop = z.infer<typeof PropSchema>;
export type PropKind = Prop['kind'];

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

export const EnemyKindSchema = z.enum(ENEMY_KINDS);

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
  /** Helps its pack in this way (enemies/supportRoles.ts). */
  support: z.enum(SUPPORT_ROLES).optional(),
  /** Elite only because of a replay contract: it is paid like the ordinary enemy it replaced. */
  contractElite: z.boolean().optional(),
});
export type Spawn = z.infer<typeof SpawnSchema>;

export const StationKindSchema = z.enum(STATION_KINDS);
export const StationSchema = z.object({
  kind: StationKindSchema,
  x: z.number(),
  z: z.number(),
  rot: z.number().int().min(0).max(3),
});
export type Station = z.infer<typeof StationSchema>;

const Point = z.object({ x: z.number(), z: z.number() });

/**
 * A locked store or a rigged offer beside the way (`pointsOfInterest.ts`), or the side room of a replay:
 * a breach, a defence or a salvage (`placement/sideRoom.ts`).
 */
export const PointOfInterestSchema = z.object({
  kind: z.enum(['store', 'offer', 'breach', 'defence', 'salvage']),
  x: z.number(),
  z: z.number(),
  room: z.number().int(),
  /** Its place in `props`. */
  prop: z.number().int().min(0),
  /** The guards of a store or breach, the ambush of an offer, or the last pack beside a side room. */
  pack: z.number().int(),
});
export type PointOfInterest = z.infer<typeof PointOfInterestSchema>;

const boundedIntArray = (max: number, label: string) =>
  z.custom<number[]>(
    (val): val is number[] => {
      if (!Array.isArray(val)) return false;
      for (let i = 0; i < val.length; i++) {
        const x = val[i];
        if (typeof x !== 'number' || (x | 0) !== x || x < 0 || x > max) return false;
      }
      return true;
    },
    { message: `Expected integer array with values in 0..${max} for ${label}` },
  );

export const LevelSchema = z.object({
  v: z.literal([1, GENERATOR_VERSION]),
  theme: ThemeSchema,
  seed: z.number().int(),
  /** Which hub it is, or the floor of a Zone; 0 elsewhere. */
  depth: z.number().int().min(0),
  w: z.number().int().min(8).max(320),
  h: z.number().int().min(8).max(320),
  /** Tile per cell, length w*h. */
  tiles: boundedIntArray(2, 'tiles'),
  /** Surface per cell, length w*h. */
  surface: boundedIntArray(6, 'surface'),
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
  /** Optional tileset override stamped on Sector 2+ zone deployments. */
  tilesetId: z.string().optional(),
  /** Optional campaign zone id stamped on zone deployments. */
  zoneId: z.string().optional(),
  /** Zone scenery that blocks movement (world metres). Unlike props it has no model of its own here. */
  obstacles: z.array(z.object({ x: z.number(), z: z.number(), radius: z.number().positive() })).optional(),
  point: PointOfInterestSchema.optional(),
});
export type Level = z.infer<typeof LevelSchema>;

export const cellIndex = (level: { w: number }, cx: number, cy: number) => cy * level.w + cx;
