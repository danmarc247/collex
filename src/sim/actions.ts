import type { ItemSlot, Tier, WeaponClass } from './items/types';
import type { EnemyKind, StationKind } from './level/schema';

/**
 * Debug & Sandbox Console requests. Ordinary commands: queued by the game layer and applied
 * inside step() (`src/sim/debugSandbox.ts`), so a recorded command list replays exactly.
 */
export type DebugCommand =
  | { type: 'spawn_enemy'; kind: EnemyKind; elite?: boolean; count?: number; radius?: number }
  | { type: 'clear_enemies' }
  | { type: 'spawn_item'; tier: Tier; weaponClass?: WeaponClass; equip?: boolean }
  | { type: 'grant_currencies'; scrip?: number; tape?: number; redactions?: number; stims?: number }
  | { type: 'level_up'; levels?: number }
  | { type: 'meters'; complianceDelta?: number; frictionDelta?: number; reset?: boolean }
  | { type: 'full_heal' }
  | { type: 'open_exit' }
  | { type: 'paint_burst'; count?: number }
  | { type: 'deploy_scene'; scene: 'tenement' | 'foundry' | 'stacks' };

/** Debug: while on, the player cannot die and health and energy refill every step. */
export type GodModeCommand = { type: 'god_mode'; on: boolean };

/** UI-originated, deterministic requests. Queued by the game layer, consumed by step() in order. */
export type Command =
  | DebugCommand
  | GodModeCommand
  | { type: 'equip'; itemId: number }
  | { type: 'unequip'; slot: ItemSlot }
  | { type: 'drop'; itemId: number }
  | { type: 'useStim' }
  /** Vendor stock index at the given station. */
  | { type: 'buy'; station: StationKind; index: number }
  | { type: 'sell'; itemId: number }
  /** Vending machine pull. */
  | { type: 'gamble' }
  /** Prop Table: scrap an item into Tape & Bolts. */
  | { type: 'scrap'; itemId: number }
  /** Prop Table: raise calibration by one. */
  | { type: 'calibrate'; itemId: number }
  /** Dubbing Booth: reroll one affix. */
  | { type: 'reroll'; itemId: number; affixIndex: number }
  /** Put a lens gem or cue core (an inventory item) into a Rig Frame socket. */
  | { type: 'socket'; frameId: number; gemId: number }
  /** Leave through the gate or the sector exit. */
  | { type: 'travel'; to: SceneId; depth?: number }
  | { type: 'respawn' };

/** Scenes the simulation can hold. 'stacks' is the endless dungeon; depth counts floors. */
export type SceneId = 'reference' | 'hub' | 'tenement' | 'foundry' | 'stacks';

/** Device-independent input for one simulation step. Systems read actions, never raw keys. */
export interface Actions {
  /** Movement intent in world space on the ground plane, each axis in -1..1 (x east, z south). */
  moveX: number;
  moveZ: number;
  /** World point the player aims at (mouse on the ground plane). */
  aimX: number;
  aimZ: number;
  /** Held: primary attack. */
  attack: boolean;
  /** Pressed this step: dodge roll toward the move intent (or facing). */
  dodge: boolean;
  /** Pressed this step: interact with the nearest station, drop or exit. */
  interact: boolean;
  /** Optional click-to-move goal; null means none. Cleared by the sim on arrival or on WASD input. */
  moveTo: { x: number; z: number } | null;
  /** Consumed (emptied) by step(). */
  commands: Command[];
}

export function noActions(): Actions {
  return {
    moveX: 0,
    moveZ: 0,
    aimX: 0,
    aimZ: 0,
    attack: false,
    dodge: false,
    interact: false,
    moveTo: null,
    commands: [],
  };
}
