/** Mode, target and state of the bot, options and result of a zone run. */

export type AutoplayMode = 'EXPLORE' | 'COMBAT' | 'LOOT' | 'BACKTRACK' | 'EXTRACT';

export interface Pursuit {
  id: number;
  previous?: number;
  reversals: number;
  originX: number;
  originZ: number;
  ticks: number;
  committed: boolean;
}

export interface AutoplayTarget {
  x: number;
  z: number;
  label: string;
  cell?: number;
  pursuit?: Pursuit;
}

export interface DropApproach {
  bestDistance: number;
  shortestPath: number;
  stalled: number;
}

export interface AutoplayBotState {
  campaign?: boolean;
  appraisals?: Map<number, boolean>;
  /** Pursuit time is counted per drop so alternating targets cannot hide a loop. */
  dropApproaches: Map<number, DropApproach>;
  bagCheck?: { size: number; level: number; tick: number };
  mode: AutoplayMode;
  visitedCells: Set<number>;
  blacklistedCells: Set<number>;
  stallTicks: number;
  lastPos: { x: number; z: number } | null;
  target: AutoplayTarget | null;
  /** Consecutive volleys at one target without a hit. */
  missedShots?: { target: string; count: number };
  /** Steps out of reach of a near, awake enemy since the last hit. Above `PATIENCE_TICKS` the bot presses the attack. */
  ticksWithoutHit: number;
  kills: number;
  pickups: number;
  /** Internal deterministic navigation & bookkeeping state. */
  backtrackTicks: number;
  cachedPath: number[];
  /** `cachedPath` leads through a pool because no way goes round it. */
  crossing: boolean;
  cachedGoalCell: number;
  repathCooldown: number;
  interactToggle: boolean;
  gateSteps?: number;
  lastObservedTick: number;
  lastLevelKey: string;
}

export interface RunAutoplayZoneOptions {
  advance?: (actions: import('../world/actions').Actions) => void;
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
