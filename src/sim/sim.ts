import type { NavGrid } from './nav';

export type { NavGrid } from './nav';

import type { World } from 'koota';
import type { SceneId } from './actions';
import type { SimEvent } from './events';
import type { InventoryState } from './items';
import type { Level } from './level';
import type { FieldEncountersSim } from './npc/fieldEncounters';
import type { ShiftIntroState } from './npc/shiftIntro';
import type { ProvingBayState } from './systems/provingBay';

/** Fixed simulation step in seconds. */
export const STEP = 1 / 60;

export type PaintDecaySteps = 0 | 3600 | 18000;
export interface SimOptions {
  paintDecaySteps?: PaintDecaySteps;
  seed: number;
  /** Scene to start in. Default 'hub'. */
  scene?: SceneId;
  depth?: number;
  /** Restores owned things and run counters from a save. */
  save?: SaveData;
}

/** What a save holds besides seed and tick. Plain JSON. */
export interface SaveData {
  v: 2;
  seed: number;
  inventory: InventoryState;
  run: {
    kills: number;
    deaths: number;
    sectorsCleared: number;
    /** Only in saves from before 24 Dec 2026: the deepest floor of the removed endless Stacks. */
    bestDepth?: number;
    /** Furthest outpost reached (0 to 4). Missing in saves from before 21 Dec 2026. */
    outpost?: number;
    compliance: number;
    friction: number;
    fellFor: number;
    /** Character level 1 to 99 and XP towards the next level. */
    level: number;
    xp: number;
  };
}

/**
 * The whole simulation. `world` holds all game state; `level` is the static map of the current
 * scene; `events` holds what happened in the last step (cleared at the start of every step).
 */
export interface Sim {
  /** Active duration is fixed until enterLevel applies the next selection. */
  paintDecaySteps?: PaintDecaySteps;
  nextPaintDecaySteps?: PaintDecaySteps;
  /** Live story progress shared by operator beacons and the map. */
  seenBeatIds?: ReadonlySet<string>;
  /** The reached ending, empty while the story runs. Set by the story module of the game. */
  storyEnding?: () => string;
  /** True only in the step where interact went down. */
  interactPressed?: boolean;
  world: World;
  level: Level;
  nav: NavGrid;
  events: SimEvent[];
  provingBay?: ProvingBayState | null;
  fieldEncounters?: FieldEncountersSim | null;
  shiftIntro?: ShiftIntroState;
}

export interface SimSummary {
  npcs?: {
    id: string;
    x: number;
    z: number;
    yaw: number;
    state: string;
    callsign: string;
    awareness: number;
    cursor: number;
    order: number;
    braced: boolean;
  }[];
  seed: number;
  tick: number;
  scene: SceneId;
  depth: number;
  flow: string;
  /** FNV-1a hash of the level JSON, hex. */
  levelHash: string;
  player: { x: number; z: number; hp: number; state: string; energy: number } | null;
  enemies: number;
  awake: number;
  drops: number;
  projectiles: number;
  kills: number;
  compliance: number;
  friction: number;
  scrip: number;
  items: number;
  weapon: string | null;
  paintCells: number;
  /** Items since the last one of the best rarity the player's level allows. */
  pity: { misses: number; chaseTier: number };
  /** Sector bosses whose one-time reward is paid. */
  bossMilestones: string[];
}
