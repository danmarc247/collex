/**
 * Pure deterministic progressive Field Guide unlock evaluator.
 * Zero Three.js, zero DOM, zero wall-clock reads, zero randomness.
 */

export const GUIDE_ARTICLE_IDS = [
  'controls-and-ui',
  'combat',
  'items-and-rarities',
  'outpost-services',
  'zones-and-clearance',
  'augmentations',
  'chassis-profiles',
  'enemy-affixes-and-scaling',
] as const;

export type GuideArticleId = (typeof GUIDE_ARTICLE_IDS)[number];

export interface GuideSignals {
  readonly onboardingStage: 0 | 1 | 2 | 3;
  readonly prologueStep?: string;
  readonly prologueCompleted?: boolean;
  readonly sampleItemSeen?: boolean;
  readonly scene: string;
  readonly level: number;
  readonly kills: number;
  readonly sectorsCleared: number;
  readonly itemCount: number;
  readonly hasSkills: boolean;
  readonly hasActiveAilment: boolean;
  readonly hasBoss: boolean;
  readonly hasSectorClearance: boolean;
  readonly shiftIntroBeat?: string;
}

export interface GuideProgressOptions {
  readonly testMode?: boolean;
}

export interface GuideProgressResult {
  readonly unlockedIds: readonly GuideArticleId[];
  readonly newlyUnlockedIds: readonly GuideArticleId[];
}

const COMBAT_PROLOGUE_STEPS: ReadonlySet<string> = new Set([
  'dash',
  'combat',
  'pickup_and_equip',
  'enter_hub',
  'complete',
]);

function isTriggered(id: GuideArticleId, signals: GuideSignals): boolean {
  switch (id) {
    case 'controls-and-ui':
      return true;
    case 'combat':
      return (
        (signals.prologueStep !== undefined && COMBAT_PROLOGUE_STEPS.has(signals.prologueStep)) ||
        signals.kills > 0 ||
        signals.onboardingStage >= 1
      );
    case 'items-and-rarities':
      return Boolean(signals.sampleItemSeen) || signals.itemCount > 0 || signals.onboardingStage >= 1;
    case 'outpost-services':
      return (signals.scene === 'hub' && signals.onboardingStage >= 1) || Boolean(signals.prologueCompleted);
    case 'zones-and-clearance':
      return (
        (signals.scene !== 'hub' && signals.onboardingStage >= 1) ||
        signals.hasSectorClearance ||
        signals.shiftIntroBeat === 'gate_deploy'
      );
    case 'augmentations':
      return signals.hasSkills || signals.level >= 2 || signals.onboardingStage >= 2;
    case 'chassis-profiles':
      return signals.onboardingStage >= 2 || signals.sectorsCleared >= 1 || signals.level >= 3;
    case 'enemy-affixes-and-scaling':
      return (
        signals.hasActiveAilment ||
        signals.hasBoss ||
        signals.onboardingStage >= 2 ||
        signals.sectorsCleared >= 1 ||
        signals.level >= 3
      );
  }
}

export function evaluateGuideProgress(
  signals: GuideSignals,
  previouslyUnlocked: ReadonlySet<string>,
  opts?: GuideProgressOptions,
): GuideProgressResult {
  if (opts?.testMode === true) {
    return {
      unlockedIds: [...GUIDE_ARTICLE_IDS],
      newlyUnlockedIds: [],
    };
  }

  const unlockedIds: GuideArticleId[] = [];
  const newlyUnlockedIds: GuideArticleId[] = [];

  for (const id of GUIDE_ARTICLE_IDS) {
    const hadBefore = previouslyUnlocked.has(id);
    if (hadBefore || isTriggered(id, signals)) {
      unlockedIds.push(id);
      if (!hadBefore) {
        newlyUnlockedIds.push(id);
      }
    }
  }

  return { unlockedIds, newlyUnlockedIds };
}
