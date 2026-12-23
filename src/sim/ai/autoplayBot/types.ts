/** Mode, target and state of the bot, options and result of a zone run. */

export type AutoplayMode = 'EXPLORE' | 'COMBAT' | 'LOOT' | 'BACKTRACK' | 'EXTRACT';

export interface AutoplayTarget {
  x: number;
  z: number;
  label: string;
  cell?: number;
  pursuit?: { id: number; previous?: number; reversals: number };
}

export interface AutoplayBotState {
  mode: AutoplayMode;
  visitedCells: Set<number>;
  blacklistedCells: Set<number>;
  stallTicks: number;
  lastPos: { x: number; z: number } | null;
  target: AutoplayTarget | null;
  kills: number;
  pickups: number;
  /** Internal deterministic navigation & bookkeeping state. */
  backtrackTicks: number;
  cachedPath: number[];
  cachedGoalCell: number;
  repathCooldown: number;
  interactToggle: boolean;
  lastObservedTick: number;
  lastLevelKey: string;
}

export interface RunAutoplayZoneOptions {
  maxSteps?: number;
  botState?: AutoplayBotState;
}

export interface RunAutoplayZoneResult {
  cleared: boolean;
  steps: number;
  kills: number;
  pickups: number;
  finalMode: AutoplayMode;
  summaryHash: string;
}
