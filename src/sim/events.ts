import type { SceneId } from './actions';
import type { Item, Tier } from './items/types';
import type { EnemyKind, StationKind } from './level/schema';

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

/**
 * One-shot facts emitted by step() for rendering, audio and HUD feedback.
 * Cosmetic consumers only: nothing reads events back into the simulation.
 * Entity ids are koota entity numbers.
 */
export type SimEvent =
  | { type: 'level'; scene: SceneId; depth: number }
  | {
      type: 'swing';
      entity: number;
      weapon: string;
      x: number;
      z: number;
      angle: number;
      arc: number;
      range: number;
    }
  | { type: 'shot'; entity: number; weapon: string; x: number; z: number; angle: number }
  | {
      type: 'telegraph';
      entity: number;
      kind: EnemyKind;
      x: number;
      z: number;
      angle: number;
      arc: number;
      range: number;
      steps: number;
    }
  | {
      type: 'hit';
      target: number;
      x: number;
      z: number;
      amount: number;
      crit: boolean;
      player: boolean;
      killed: boolean;
    }
  | { type: 'death'; entity: number; kind: EnemyKind; x: number; z: number; elite: boolean }
  | { type: 'playerDeath'; x: number; z: number }
  | { type: 'dodge'; x: number; z: number; angle: number }
  | { type: 'step'; x: number; z: number; surface: number; wet: boolean }
  | { type: 'splat'; x: number; z: number; radius: number; paint: PaintId; angle: number; streak: number }
  | { type: 'foam'; x: number; z: number }
  | { type: 'wake'; pack: number; x: number; z: number; count: number }
  | {
      type: 'drop';
      entity: number;
      x: number;
      z: number;
      tier: Tier | 0;
      what: 'item' | 'scrip' | 'stim' | 'tape' | 'redaction';
    }
  | {
      type: 'pickup';
      what: 'item' | 'scrip' | 'stim' | 'tape' | 'redaction';
      amount: number;
      item: Item | null;
      x: number;
      z: number;
    }
  | { type: 'propBreak'; kind: string; x: number; z: number }
  | { type: 'explosion'; x: number; z: number; radius: number }
  | { type: 'static'; x: number; z: number; radius: number }
  | { type: 'stim' }
  /** Second Take: a stand-in returned where a trash enemy fell. */
  | { type: 'standInSpawn'; entity: number; kind: EnemyKind; x: number; z: number }
  /** Second Take: a stand-in was touched and burst into paint. */
  | { type: 'standInBurst'; entity: number; kind: EnemyKind; x: number; z: number; radius: number }
  /** Prop Table cleared the floor paint; consumers drop their paint layer. */
  | { type: 'paintStripped'; cells: number }
  | { type: 'equip'; item: Item }
  | {
      type: 'vendor';
      station: StationKind;
      action:
        | 'buy'
        | 'sell'
        | 'gamble'
        | 'scrap'
        | 'calibrate'
        | 'reroll'
        | 'socket'
        | 'stripPaint'
        | 'resocket'
        | 'denied';
      item: Item | null;
    }
  | { type: 'compliance'; delta: number; reason: string }
  | { type: 'friction'; delta: number; reason: string }
  | { type: 'bark'; speaker: string; line: string }
  | { type: 'exitOpen'; x: number; z: number }
  /**
   * Hangar-00: the player made no attack for the whole quiet stretch; emitted once per visit;
   * the game answers with the Collapse sequence. `tick` is the step it fired on.
   */
  | { type: 'collapse'; x: number; z: number; tick: number };

export type SimEventType = SimEvent['type'];
