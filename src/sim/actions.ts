import type { ItemSlot } from './items/types';
import type { StationKind } from './level/schema';

/** UI-originated, deterministic requests. Queued by the game layer, consumed by step() in order. */
export type Command =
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
  /** Prop Table: clear all floor paint of the current level for tape. */
  | { type: 'stripPaint' }
  /** Prop Table: reroll the gems socketed in a Rig Frame for tape. */
  | { type: 'resocket'; frameId: number }
  /** Dubbing Booth: reroll one affix. */
  | { type: 'reroll'; itemId: number; affixIndex: number }
  /** Put a lens gem or cue core (an inventory item) into a Rig Frame socket. */
  | { type: 'socket'; frameId: number; gemId: number }
  /** Leave through the gate or the sector exit. */
  | { type: 'travel'; to: SceneId; depth?: number }
  | { type: 'respawn' };

/**
 * Scenes the simulation can hold. 'stacks' is the endless dungeon; depth counts floors.
 * 'hangar' is Hangar-00, the hand-built finale stage (Act IV).
 */
export type SceneId = 'reference' | 'hub' | 'tenement' | 'foundry' | 'stacks' | 'hangar';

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
