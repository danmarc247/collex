/** Input and result of the combat profile. */

import type { WeaponClass } from '../../../../../sim/items';
import type {
  AilmentId,
  AilmentState,
  AilmentsSnapshot,
  ResistStatKey,
} from '../../../../../sim/systems/ailments';
import type { SkillLoadoutState } from '../../../../../sim/systems/skills';
import type {
  PassiveSkillsState,
  PassiveUnlockInput,
  PassiveUnlockSource,
  SurvivalPassiveId,
} from '../../../../../sim/systems/survivalPassives';
import type { CharacterInfo } from '../chassis';
import type { Waterfall } from '../damageWaterfall';
import type { Equipped } from '../equipping';
import type { RadarValues } from '../radarValues';
import type { CombatStatsInput, GrantedSkillPreviewTuple } from '../skillTypes';

export interface CombatProfileInput {
  readonly equipped?: Equipped;
  /** Optional stat sheet override (defaults to `sheet(equipped)`). */
  readonly stats?: CombatStatsInput;
  readonly character?: Partial<CharacterInfo>;
  /** Active kill streak for streak attack-speed bonus (default 0). */
  readonly streak?: number;
  /** Current HP (defaults to computed `hpMax`). */
  readonly hp?: number;
  /** Optional `hpMax` override (defaults to `maxHpFor(level, retention)`). */
  readonly hpMax?: number;
  /** Current energy (defaults to computed `energyMax`). */
  readonly energy?: number;
  /** Optional `energyMax` override (defaults to `PLAYER.baseEnergy + caffeine`). */
  readonly energyMax?: number;
  /** Optional explicit resistance overrides in percentage points. */
  readonly resistances?: Partial<Record<AilmentId, number>>;
  /** Read-only active ailments snapshot or state. */
  readonly ailments?: AilmentsSnapshot | AilmentState | null;
  /** Read-only survival passives state. */
  readonly passives?: PassiveSkillsState | null;
  /** Optional Rig Frame modules used for passive unlock resolution when `passives` is omitted. */
  readonly rigModules?: PassiveUnlockInput['rigModules'];
  /** Optional explicit passive unlocks used when `passives` is omitted. */
  readonly explicitPassives?: readonly SurvivalPassiveId[];
  /** Optional initial passive unlock map used when `passives` is omitted. */
  readonly unlockedPassives?: Partial<Record<SurvivalPassiveId, boolean | readonly PassiveUnlockSource[]>>;
  /** When true and `stats` is omitted, merges `PASSIVE_DEFS[id].staticStats` for unlocked passives. */
  readonly includePassiveStaticStats?: boolean;
  /** Optional live 1-2-3-4 skill loadout state from simulation. */
  readonly skillLoadout?: SkillLoadoutState | null;
  /** Optional weapon base damage override (defaults to `weaponBaseDamage(equipped.weapon)`). */
  readonly weaponBaseDamage?: number;
}

export type CombatFormulaKey =
  | 'dps'
  | 'expectedHit'
  | 'baseHit'
  | 'critChance'
  | 'critMult'
  | 'attackSpeed'
  | 'ehp'
  | 'hpMax'
  | 'armorMitigation'
  | 'shield'
  | 'energyMax'
  | 'resistBurn'
  | 'resistPoison'
  | 'resistShock'
  | 'moveSpeed'
  | 'dodgeDistance'
  | 'dodgeCooldown';

export interface CombatFormulaEntry {
  readonly key: CombatFormulaKey;
  readonly label: string;
  readonly equation: string;
  readonly expanded: string;
  readonly valueText: string;
}

export interface CombatOffenseSummary {
  readonly dps: number;
  readonly comboDps: number;
  readonly expectedHit: number;
  readonly baseHit: number;
  readonly weaponBase: number;
  readonly damagePct: number;
  readonly critChance: number;
  readonly critChancePct: number;
  readonly critMult: number;
  readonly attackSpeedPct: number;
  readonly streakAttackSpeedPct: number;
  readonly effectiveAttackSpeedPct: number;
  readonly attackSpeedScalePct: number;
  readonly attacksPerSec: number;
  readonly comboCycleSteps: number;
  readonly comboHits: readonly [number, number, number];
  readonly avgComboMult: number;
  readonly staggerPct: number;
  readonly leechPct: number;
  readonly waterfall: Waterfall;
  readonly formulas: {
    readonly dps: string;
    readonly expectedHit: string;
    readonly baseHit: string;
    readonly critChance: string;
    readonly critMult: string;
    readonly attackSpeed: string;
  };
}

export interface ResistanceSummary {
  readonly id: AilmentId;
  readonly label: string;
  readonly statKey: ResistStatKey;
  readonly rawPct: number;
  readonly effectivePct: number;
  readonly buildupMult: number;
  readonly capPct: number;
  readonly formula: string;
}

export interface CombatSurvivalSummary {
  readonly hp: number;
  readonly hpMax: number;
  readonly ehp: number;
  readonly effectiveEhp: number;
  readonly armor: number;
  readonly baseArmor: number;
  readonly bonusArmor: number;
  readonly armorMitigation: number;
  readonly armorMitigationPct: number;
  readonly passiveDrPct: number;
  readonly capacitorShield: number;
  readonly capacitorShieldMax: number;
  readonly overShield: number;
  readonly overShieldMax: number;
  readonly totalShield: number;
  readonly totalShieldMax: number;
  readonly energy: number;
  readonly energyMax: number;
  readonly energyRegenPerSec: number;
  readonly resistances: Record<AilmentId, ResistanceSummary>;
  readonly formulas: {
    readonly ehp: string;
    readonly hpMax: string;
    readonly armor: string;
    readonly shield: string;
    readonly energyMax: string;
    readonly resistBurn: string;
    readonly resistPoison: string;
    readonly resistShock: string;
  };
}

export interface CombatMobilitySummary {
  readonly moveSpeedMps: number;
  readonly baseMoveSpeedMps: number;
  readonly moveSpeedPct: number;
  readonly moveSpeedBonusPct: number;
  readonly moveSpeedScalePct: number;
  readonly dodgeDistanceM: number;
  readonly baseDodgeDistanceM: number;
  readonly dodgeDistancePct: number;
  readonly dodgeCooldownSteps: number;
  readonly dodgeCooldownSec: number;
  readonly dodgeRecoverySteps: number;
  readonly dodgeRecoverySec: number;
  readonly cooldownPct: number;
  readonly dodgeIframesSteps: number;
  readonly dodgeIframesSec: number;
  readonly dodgeEnergyCost: number;
  readonly formulas: {
    readonly moveSpeed: string;
    readonly dodgeDistance: string;
    readonly dodgeCooldown: string;
  };
}

export interface SurvivalPassiveSummary {
  readonly id: SurvivalPassiveId;
  readonly code: string;
  readonly name: string;
  readonly unlockLevel: number | null;
  readonly unlocked: boolean;
  readonly active: boolean;
  readonly sources: readonly PassiveUnlockSource[];
  readonly cooldownSteps: number;
  readonly cooldownSec: number;
  readonly statusText: string;
  readonly effectSummary: string;
}

export interface CombatPassivesSummary {
  readonly items: readonly SurvivalPassiveSummary[];
  readonly unlocked: readonly SurvivalPassiveSummary[];
  readonly active: readonly SurvivalPassiveSummary[];
  readonly unlockedCount: number;
  readonly activeCount: number;
  readonly summaryText: string;
}

export interface AilmentMasteryEntry {
  readonly id: AilmentId;
  readonly label: string;
  readonly active: boolean;
  readonly stacks: number;
  readonly maxStacks: number;
  readonly buildup: number;
  readonly threshold: number;
  readonly buildupPct: number;
  readonly remainingSteps: number;
  readonly remainingSec: number;
  readonly immunitySteps: number;
  readonly immunitySec: number;
  readonly resistPct: number;
  readonly resistBuildupMult: number;
  readonly thermalGroundingMult: number;
  readonly buildupMult: number;
  readonly dotMult: number;
  readonly formula: string;
}

export interface AilmentSynergySummary {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

export interface AilmentMasterySummary {
  readonly ailments: Record<AilmentId, AilmentMasteryEntry>;
  readonly activeCount: number;
  readonly dominantAilment: AilmentId | null;
  readonly incomingDamageMult: number;
  readonly healMult: number;
  readonly thermalGroundingActive: boolean;
  readonly thermalBuildupMult: number;
  readonly thermalDotMult: number;
  readonly splatterPct: number;
  readonly staggerPct: number;
  readonly cyanPaintSynergy: {
    readonly shockBuildupMult: number;
    readonly burnDecayMult: number;
  };
  readonly synergies: readonly AilmentSynergySummary[];
  readonly formula: string;
}

export interface CombatProfileViewModel {
  readonly character: {
    readonly level: number;
    readonly xp: number;
    readonly xpNext: number;
    readonly weaponClass: WeaponClass;
    readonly weaponClassName: string;
    readonly hasWeapon: boolean;
  };
  readonly stats: CombatStatsInput;
  readonly offense: CombatOffenseSummary;
  readonly survival: CombatSurvivalSummary;
  readonly mobility: CombatMobilitySummary;
  readonly survivalPassives: CombatPassivesSummary;
  readonly ailmentMastery: AilmentMasterySummary;
  readonly grantedSkills: GrantedSkillPreviewTuple;
  readonly formulas: Record<CombatFormulaKey, CombatFormulaEntry>;
  readonly radar: {
    readonly base: RadarValues;
    readonly build: RadarValues;
  };
}
