/**
 * Enemy placement tuning: every number the placement rules use (`placement.ts`), with a comment
 * each, so the owner can turn density up step by step. Spec: `openspec/changes/archive/2026-12-23-enemy-placement`.
 *
 * Step time: with every enemy of a 480-spawn Stacks floor awake one sim step took about 1.0 ms
 * mean (2.0 ms p95) on the owner's machine (Build 134), against a 4 ms budget; the 600 cap below
 * keeps a full floor near 1.3 ms. Raise `MAX_SPAWNS` (tuning.ts) only after measuring again.
 */
import type { SectorTheme } from './tuning';

// ---------------------------------------------------------------- density curve

/** Density step of a sector: tenement 0, foundry 1, Stacks floor d -> floor(d / STACKS_FLOORS_PER_STEP). */
export const STACKS_FLOORS_PER_STEP = 2;

/**
 * Owner decision, 21 Dec 2026: a campaign floor holds this many enemies in total, bosses and elites
 * included. Campaign only: the Stacks (endless play) keep their own, much higher numbers below.
 */
export const CAMPAIGN_FLOOR_ENEMIES: readonly [number, number] = [150, 200];

/**
 * Spawn target range (lo, hi) on step 0 per theme. Tenement and foundry are the campaign scenes and
 * never leave their own step; packs stop at the last one that fits, so a floor can end a few below
 * its target and the lower bounds stay clear of CAMPAIGN_FLOOR_ENEMIES[0].
 */
export const DENSITY_BASE: Record<SectorTheme, readonly [number, number]> = {
  /** Campaign Sector I. */
  tenement: [165, 185],
  /** Campaign Sectors II to V; 2 below the limit for a zone boss that enters later. */
  foundry: [180, 198],
  /** The Stacks floor 0 and 1; grows by DENSITY_PER_STEP every 2 floors. */
  stacks: [240, 300],
};

/**
 * Whether packs are added after the first pass until the floor reaches its area target
 * (`areaSpawnTarget`). Off for the campaign scenes: their total is the range above, whatever the map size.
 */
export const AREA_TOP_UP: Record<SectorTheme, boolean> = { tenement: false, foundry: false, stacks: true };

/** Spawns added to both bounds per Stacks density step (every 2 floors). */
export const DENSITY_PER_STEP = 50;

/** The Stacks lower bound never exceeds this (the upper bound is capped by MAX_SPAWNS = 600). */
export const DENSITY_LO_CAP = 590;

/** Fixed density step of each theme; Stacks computes its own from depth. */
export const THEME_STEP: Record<SectorTheme, number> = { tenement: 0, foundry: 1, stacks: 0 };

// ---------------------------------------------------------------- pressure along the route

/**
 * Progress bands: a room's progress is the walk distance of its centre from the start divided by
 * that of the exit. `from` is the band start, `weight` multiplies the room's area when picking a
 * room for the next pack, `extra` members go to every pack placed there.
 */
export const PROGRESS_BANDS: readonly { from: number; weight: number; extra: number }[] = [
  /** First quarter: the player warms up. */
  { from: 0, weight: 0.6, extra: 0 },
  { from: 0.25, weight: 1.0, extra: 0 },
  /** Second half: denser and bigger packs. */
  { from: 0.5, weight: 1.3, extra: 1 },
  /** Last quarter, toward the elite room and the exit. */
  { from: 0.75, weight: 1.6, extra: 2 },
];

/** Rooms below this progress are the opening: no pack there exceeds the theme's base pack maximum (growing-sectors). */
export const OPENING_PROGRESS = 0.25;

/** Extra members per pack from depth: one per this many density steps ... */
export const DEPTH_EXTRA_EVERY = 2;
/** ... up to this many. */
export const DEPTH_EXTRA_MAX = 4;

// ---------------------------------------------------------------- safety and spacing

/** No spawn within this many metres of the start (wake range is 9 m, so nothing wakes at once). */
export const SAFE_RADIUS = 12;
/** No spawn within this many metres of the start that has a clear line of sight to it. */
export const VIEW_RANGE = 20;
/** Members of different packs keep at least this many cells (hex steps) apart. */
export const PACK_HALO = 2;
/** A pack of up to 12 fits within this many hex steps of its seed (37 cells), larger ones in the next. */
export const PACK_RADIUS_SMALL = 3;
export const PACK_RADIUS_LARGE = 4;
/** Elites stand with 3 escorts within this many hex steps (about 2.2 m; rally range is 4 m). */
export const ESCORT_RADIUS = 2;
/** Seed cells of any two packs are at least this many metres apart (anchor marks excepted). */
export const PACK_SEED_GAP = 8;
/** Pack slots per generated room: below 70 cells 1, below 140 cells 2, else 3. */
export const ROOM_SLOTS: readonly { minArea: number; slots: number }[] = [
  { minArea: 140, slots: 3 },
  { minArea: 70, slots: 2 },
  { minArea: 0, slots: 1 },
];

// ---------------------------------------------------------------- sites

/** Enemies set aside per route room when a campaign floor checks whether its total covers the whole route. */
export const ROUTE_PACK_BUDGET = 10;
/** Corridor blockers: base count plus one per this many density steps, at most CORRIDOR_MAX. */
export const CORRIDOR_BASE = 2;
export const CORRIDOR_PER_STEPS = 2;
export const CORRIDOR_MAX = 5;
/** Corridors only past this share of the route, so the first stretch stays calm. */
export const CORRIDOR_MIN_PROGRESS = 0.3;
/** A corridor segment needs this many free cells to take a firing line. */
export const CORRIDOR_MIN_CELLS = 8;
/** Exit watch pack: members (lo, hi), and their minimum distance from the exit point in metres. */
export const EXIT_WATCH: { size: readonly [number, number]; clear: number } = { size: [4, 6], clear: 4 };
/** Dead ends: chance of an ambush; otherwise a heavy post guards the side room. */
export const DEAD_END_AMBUSH = 0.5;
/** One in every max(ELITE_EVERY_MIN, ELITE_EVERY_BASE - floor(step / 2)) room packs is an elite guard. */
export const ELITE_EVERY_BASE = 4;
export const ELITE_EVERY_MIN = 2;
/** Elite or boss room: escorts for the foundry boss, and leaders/escorts for an elite room. */
export const BOSS_ESCORTS: readonly [number, number] = [3, 4];
export const ELITE_ROOM_LEADERS: readonly [number, number] = [1, 2];
export const ELITE_ROOM_ESCORTS: readonly [number, number] = [4, 8];
/** Anchor rooms: at most this many spawn marks are used. */
export const ANCHOR_MAX_MARKS = 9;

// ---------------------------------------------------------------- templates

/** Pack roles. Species are drawn from the sector's ecology roster by role. */
export type PackRole = 'front' | 'ranged' | 'runner' | 'heavy' | 'swarm' | 'elite';

export type TemplateId =
  'squad' | 'skirmish' | 'firing_line' | 'heavy_post' | 'swarm' | 'elite_guard' | 'ambush';

/** A template: member count range per role, in order; extra members go to the first role. */
export const TEMPLATES: Record<TemplateId, readonly (readonly [PackRole, number, number])[]> = {
  /** Front line with ranged support and a runner or two. */
  squad: [
    ['front', 3, 5],
    ['ranged', 2, 3],
    ['runner', 1, 2],
  ],
  /** Runners with enough allies around them to flank (flank needs 3 allies within 4 m). */
  skirmish: [
    ['runner', 3, 5],
    ['front', 2, 2],
    ['ranged', 1, 2],
  ],
  /** Ranged line behind a short front: kites, holds corridors. */
  firing_line: [
    ['ranged', 3, 5],
    ['front', 2, 3],
  ],
  /** A heavy body with a guard: treasure rooms and side rooms. */
  heavy_post: [
    ['heavy', 1, 1],
    ['front', 2, 3],
    ['ranged', 1, 2],
  ],
  /** One swarm species; size from the species' range, capped by SWARM_CAP. */
  swarm: [['swarm', 0, 0]],
  /** An elite with escorts that rally around it. */
  elite_guard: [
    ['elite', 1, 1],
    ['front', 2, 4],
    ['ranged', 1, 2],
    ['runner', 1, 2],
    ['heavy', 0, 1],
  ],
  /** Dead-end ambush: runners with a front and a shooter. */
  ambush: [
    ['runner', 3, 5],
    ['front', 2, 3],
    ['ranged', 1, 1],
  ],
};

/** Weights for ordinary room packs; `perStep` is added per density step. Elite guards come by cadence. */
export const ROOM_TEMPLATE_WEIGHTS: readonly { id: TemplateId; weight: number; perStep: number }[] = [
  { id: 'squad', weight: 4, perStep: 0 },
  { id: 'skirmish', weight: 2, perStep: 0 },
  { id: 'firing_line', weight: 1.5, perStep: 0 },
  { id: 'heavy_post', weight: 1.5, perStep: 0.2 },
  /** Swarms grow more common deeper: they reward area weapons. */
  { id: 'swarm', weight: 2, perStep: 0.5 },
];

/** Swarm pack cap: SWARM_CAP_BASE on steps 0 and 1, then +SWARM_CAP_PER_STEP per step, at most SWARM_CAP_MAX. */
export const SWARM_CAP_BASE = 16;
export const SWARM_CAP_PER_STEP = 2;
export const SWARM_CAP_MAX = 30;
