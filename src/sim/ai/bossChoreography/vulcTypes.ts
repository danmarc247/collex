import type { Item } from '../../items';
import type {
  SECTOR1_BOSS_ID,
  SECTOR1_BOSS_NAME,
  SECTOR1_BOSS_OUTPOST_DEBRIEF,
  Sector1BossCombatPhase,
  Sector1BossPatternId,
  Sector1BossPhase,
  Sector1BossStatus,
} from './vulcPatterns';

export interface Sector1HazardZone {
  readonly id: number;
  readonly kind: 'molten_floor';
  readonly x: number;
  readonly z: number;
  readonly radiusMeters: number;
  readonly damagePerStep: number;
  remainingSteps: number;
  readonly maxSteps: number;
  active: boolean;
}

export interface Sector1BossAddUnit {
  readonly id: number;
  readonly kind: 'slag_add';
  hp: number;
  readonly maxHp: number;
  readonly x: number;
  readonly z: number;
  alive: boolean;
}

export interface Sector1BossTelegraph {
  readonly attackIndex: number;
  readonly pattern: Sector1BossPatternId;
  readonly phase: Sector1BossCombatPhase;
  readonly callout: string;
  readonly originX: number;
  readonly originZ: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly angle: number;
  readonly rangeMeters: number;
  readonly arcRad: number;
  readonly widthMeters: number;
  readonly windupSteps: number;
  readonly activeSteps: number;
  readonly recoverySteps: number;
  readonly cooldownSteps: number;
  readonly damage: number;
  readonly isHeavySlam: boolean;
}

export interface Sector1BossRewardPayload {
  readonly item: Item;
  readonly tier3GearDropped: boolean;
  readonly scrip: number;
  readonly tape: number;
  readonly redactions: number;
  readonly sector1Cleared: boolean;
  readonly exitGateUnlocked: boolean;
  readonly debriefTarget: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF;
}

export type Sector1BossEvent =
  | {
      readonly type: 'bossIntro';
      readonly tick: number;
      readonly bossId: typeof SECTOR1_BOSS_ID;
      readonly bossName: typeof SECTOR1_BOSS_NAME;
      readonly introSteps: number;
    }
  | {
      readonly type: 'bossPhaseChange';
      readonly tick: number;
      readonly phase: Sector1BossCombatPhase;
      readonly fromPhase: Sector1BossPhase;
      readonly hp: number;
      readonly maxHp: number;
    }
  | {
      readonly type: 'bossTelegraphStart';
      readonly tick: number;
      readonly telegraph: Sector1BossTelegraph;
    }
  | {
      readonly type: 'bossAttackActive';
      readonly tick: number;
      readonly telegraph: Sector1BossTelegraph;
    }
  | {
      readonly type: 'bossHazardSpawn';
      readonly tick: number;
      readonly zones: readonly Sector1HazardZone[];
    }
  | {
      readonly type: 'bossAddWaveSpawn';
      readonly tick: number;
      readonly adds: readonly Sector1BossAddUnit[];
    }
  | {
      readonly type: 'bossStaggerBreak';
      readonly tick: number;
      readonly durationSteps: number;
      readonly vulnerabilityMultiplier: number;
    }
  | {
      readonly type: 'bossStaggerRecover';
      readonly tick: number;
    }
  | {
      readonly type: 'bossDefeated';
      readonly tick: number;
      readonly bossId: typeof SECTOR1_BOSS_ID;
      readonly reward: Sector1BossRewardPayload;
    }
  | {
      readonly type: 'triggerDebrief';
      readonly tick: number;
      readonly outpostId: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF;
      readonly sector: 1;
    };

export interface Sector1BossEncounterConfig {
  readonly seed?: number;
  readonly thresholdX?: number;
  readonly bossX?: number;
  readonly bossZ?: number;
  readonly arenaRadius?: number;
  readonly maxHp?: number;
  readonly initialHp?: number;
  readonly initialActive?: boolean;
  readonly initialPhase?: Sector1BossPhase;
  readonly initialStaggerGauge?: number;
}

export interface Sector1BossEncounterState {
  readonly seed: number;
  readonly thresholdX: number;
  readonly bossX: number;
  readonly bossZ: number;
  readonly arenaRadius: number;
  tick: number;
  active: boolean;
  defeated: boolean;
  gateLocked: boolean;
  hp: number;
  readonly maxHp: number;
  phase: Sector1BossPhase;
  status: Sector1BossStatus;
  statusStep: number;
  remainingIntroSteps: number;
  cooldownRemaining: number;
  staggerGauge: number;
  staggered: boolean;
  remainingStaggerSteps: number;
  vulnerabilityMultiplier: number;
  enraged: boolean;
  attackCount: number;
  patternCursor: number;
  nextHazardId: number;
  nextAddId: number;
  phase2Triggered: boolean;
  phase3Triggered: boolean;
  hazardZonesActive: boolean;
  hazardZones: Sector1HazardZone[];
  adds: Sector1BossAddUnit[];
  currentTelegraph: Sector1BossTelegraph | null;
  tier3GearDropped: boolean;
  droppedItems: Item[];
  currencies: { scrip: number; tape: number; redactions: number };
  sector1Cleared: boolean;
  exitGateUnlocked: boolean;
  debriefTriggered: boolean;
  debriefOutpost: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF | null;
  events: Sector1BossEvent[];
}

export interface Sector1BossStepInput {
  readonly playerX: number;
  readonly playerZ: number;
  readonly incomingDamage?: number;
  readonly parrySlam?: boolean;
  readonly dodgeHeavySlam?: boolean;
  readonly extraStagger?: number;
}

export interface Sector1BossSnapshot {
  readonly seed: number;
  readonly tick: number;
  readonly boss: {
    readonly id: typeof SECTOR1_BOSS_ID;
    readonly name: typeof SECTOR1_BOSS_NAME;
    readonly active: boolean;
    readonly defeated: boolean;
    readonly gateLocked: boolean;
    readonly hp: number;
    readonly maxHp: number;
    readonly phase: Sector1BossPhase;
    readonly status: Sector1BossStatus;
    readonly remainingIntroSteps: number;
    readonly staggerGauge: number;
    readonly staggered: boolean;
    readonly remainingStaggerSteps: number;
    readonly vulnerabilityMultiplier: number;
    readonly enraged: boolean;
    readonly hazardZonesActive: boolean;
    readonly hazardZones: readonly Sector1HazardZone[];
    readonly currentTelegraph: Sector1BossTelegraph | null;
  };
  readonly enemies: {
    readonly count: number;
    readonly addsCount: number;
    readonly adds: readonly Sector1BossAddUnit[];
  };
  readonly inventory: {
    readonly tier3GearDropped: boolean;
    readonly scrip: number;
    readonly tape: number;
    readonly redactions: number;
    readonly items: readonly Item[];
  };
  readonly sector1: {
    readonly cleared: boolean;
    readonly exitGateUnlocked: boolean;
    readonly debriefTriggered: boolean;
    readonly debriefOutpost: typeof SECTOR1_BOSS_OUTPOST_DEBRIEF | null;
  };
}
