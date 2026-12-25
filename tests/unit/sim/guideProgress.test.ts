import { describe, expect, it } from 'vitest';
import {
  evaluateGuideProgress,
  GUIDE_ARTICLE_IDS,
  type GuideArticleId,
  type GuideSignals,
} from '../../../src/sim/systems';

const BASE_SIGNALS: GuideSignals = {
  onboardingStage: 0,
  scene: 'prologue',
  level: 1,
  kills: 0,
  sectorsCleared: 0,
  itemCount: 0,
  hasSkills: false,
  hasActiveAilment: false,
  hasBoss: false,
  hasSectorClearance: false,
};

function signals(overrides: Partial<GuideSignals> = {}): GuideSignals {
  return { ...BASE_SIGNALS, ...overrides };
}

describe('Progressive Field Guide Unlock Engine (src/sim/systems/guideProgress.ts)', () => {
  // Scenario: Field Guide unlocks entries progressively from deterministic gameplay signals
  it('unlocks entries progressively from stage 0 through stage 3 with deterministic signals', () => {
    // Stage 0 fresh boot: only controls-and-ui is unlocked
    const stage0 = evaluateGuideProgress(signals(), new Set());
    expect(stage0.unlockedIds).toEqual(['controls-and-ui']);
    expect(stage0.newlyUnlockedIds).toEqual(['controls-and-ui']);

    // Re-evaluating with same state produces no newlyUnlockedIds
    const stage0Repeat = evaluateGuideProgress(signals(), new Set(stage0.unlockedIds));
    expect(stage0Repeat.unlockedIds).toEqual(['controls-and-ui']);
    expect(stage0Repeat.newlyUnlockedIds).toEqual([]);

    // Prologue dash/combat unlocks combat
    const prologueCombat = evaluateGuideProgress(
      signals({ prologueStep: 'dash' }),
      new Set(stage0.unlockedIds),
    );
    expect(prologueCombat.unlockedIds).toEqual(['controls-and-ui', 'combat']);
    expect(prologueCombat.newlyUnlockedIds).toEqual(['combat']);

    // Seeing a sample item unlocks items-and-rarities
    const prologueLoot = evaluateGuideProgress(
      signals({ prologueStep: 'pickup_and_equip', sampleItemSeen: true }),
      new Set(prologueCombat.unlockedIds),
    );
    expect(prologueLoot.unlockedIds).toEqual(['controls-and-ui', 'combat', 'items-and-rarities']);
    expect(prologueLoot.newlyUnlockedIds).toEqual(['items-and-rarities']);

    // Stage 1 in hub unlocks outpost-services
    const stage1Hub = evaluateGuideProgress(
      signals({ onboardingStage: 1, scene: 'hub', prologueCompleted: true }),
      new Set(prologueLoot.unlockedIds),
    );
    expect(stage1Hub.unlockedIds).toEqual([
      'controls-and-ui',
      'combat',
      'items-and-rarities',
      'outpost-services',
    ]);
    expect(stage1Hub.newlyUnlockedIds).toEqual(['outpost-services']);

    // Stage 1 deploying outside hub unlocks zones-and-clearance
    const stage1Field = evaluateGuideProgress(
      signals({ onboardingStage: 1, scene: 'scrap_yard', hasSectorClearance: true }),
      new Set(stage1Hub.unlockedIds),
    );
    expect(stage1Field.unlockedIds).toEqual([
      'controls-and-ui',
      'combat',
      'items-and-rarities',
      'outpost-services',
      'zones-and-clearance',
    ]);
    expect(stage1Field.newlyUnlockedIds).toEqual(['zones-and-clearance']);

    // Stage 2 unlocks augmentations, chassis-profiles, and enemy-affixes-and-scaling
    const stage2 = evaluateGuideProgress(
      signals({ onboardingStage: 2, scene: 'scrap_yard', level: 3, sectorsCleared: 1, hasSkills: true }),
      new Set(stage1Field.unlockedIds),
    );
    expect(stage2.unlockedIds).toEqual([...GUIDE_ARTICLE_IDS]);
    expect(stage2.newlyUnlockedIds).toEqual([
      'augmentations',
      'chassis-profiles',
      'enemy-affixes-and-scaling',
    ]);

    // Stage 3 retains all articles with zero new unlocks
    const stage3 = evaluateGuideProgress(
      signals({ onboardingStage: 3, scene: 'hub', level: 8, sectorsCleared: 4, hasSkills: true }),
      new Set(stage2.unlockedIds),
    );
    expect(stage3.unlockedIds).toEqual([...GUIDE_ARTICLE_IDS]);
    expect(stage3.newlyUnlockedIds).toEqual([]);
  });

  it('evaluates every individual article trigger accurately', () => {
    const unlockedFor = (overrides: Partial<GuideSignals>) =>
      evaluateGuideProgress(signals(overrides), new Set()).unlockedIds;

    // combat triggers
    expect(unlockedFor({ prologueStep: 'move' })).not.toContain('combat');
    for (const step of ['dash', 'combat', 'pickup_and_equip', 'enter_hub', 'complete']) {
      expect(unlockedFor({ prologueStep: step })).toContain('combat');
    }
    expect(unlockedFor({ kills: 1 })).toContain('combat');
    expect(unlockedFor({ onboardingStage: 1 })).toContain('combat');

    // items-and-rarities triggers
    expect(unlockedFor({ sampleItemSeen: true })).toContain('items-and-rarities');
    expect(unlockedFor({ itemCount: 1 })).toContain('items-and-rarities');
    expect(unlockedFor({ onboardingStage: 1 })).toContain('items-and-rarities');

    // outpost-services triggers
    expect(unlockedFor({ scene: 'hub', onboardingStage: 0 })).not.toContain('outpost-services');
    expect(unlockedFor({ scene: 'hub', onboardingStage: 1 })).toContain('outpost-services');
    expect(unlockedFor({ scene: 'prologue', prologueCompleted: true })).toContain('outpost-services');

    // zones-and-clearance triggers
    expect(unlockedFor({ scene: 'hub', onboardingStage: 1 })).not.toContain('zones-and-clearance');
    expect(unlockedFor({ scene: 'scrap_yard', onboardingStage: 1 })).toContain('zones-and-clearance');
    expect(unlockedFor({ scene: 'hub', hasSectorClearance: true })).toContain('zones-and-clearance');
    expect(unlockedFor({ scene: 'hub', shiftIntroBeat: 'gate_deploy' })).toContain('zones-and-clearance');

    // augmentations triggers
    expect(unlockedFor({ hasSkills: true })).toContain('augmentations');
    expect(unlockedFor({ level: 2 })).toContain('augmentations');
    expect(unlockedFor({ onboardingStage: 2 })).toContain('augmentations');

    // chassis-profiles triggers
    expect(unlockedFor({ onboardingStage: 2 })).toContain('chassis-profiles');
    expect(unlockedFor({ sectorsCleared: 1 })).toContain('chassis-profiles');
    expect(unlockedFor({ level: 3 })).toContain('chassis-profiles');

    // enemy-affixes-and-scaling triggers
    expect(unlockedFor({ hasActiveAilment: true })).toContain('enemy-affixes-and-scaling');
    expect(unlockedFor({ hasBoss: true })).toContain('enemy-affixes-and-scaling');
    expect(unlockedFor({ onboardingStage: 2 })).toContain('enemy-affixes-and-scaling');
    expect(unlockedFor({ sectorsCleared: 1 })).toContain('enemy-affixes-and-scaling');
    expect(unlockedFor({ level: 3 })).toContain('enemy-affixes-and-scaling');
  });

  it('retains previously unlocked articles monotonically and filters unknown IDs', () => {
    const prior = new Set<string>(['enemy-affixes-and-scaling', 'unknown-legacy-id', 'outpost-services']);
    const result = evaluateGuideProgress(signals({ kills: 1 }), prior);

    // Order always follows GUIDE_ARTICLE_IDS, unknown IDs are dropped, prior IDs are retained
    expect(result.unlockedIds).toEqual<readonly GuideArticleId[]>([
      'controls-and-ui',
      'combat',
      'outpost-services',
      'enemy-affixes-and-scaling',
    ]);
    // Only newly unlocked articles appear in newlyUnlockedIds, in GUIDE_ARTICLE_IDS order
    expect(result.newlyUnlockedIds).toEqual<readonly GuideArticleId[]>(['controls-and-ui', 'combat']);
  });

  it('silently unlocks all articles in testMode with empty newlyUnlockedIds', () => {
    const result = evaluateGuideProgress(signals(), new Set(), { testMode: true });
    expect(result.unlockedIds).toEqual([...GUIDE_ARTICLE_IDS]);
    expect(result.newlyUnlockedIds).toEqual([]);
  });

  it('is pure and deterministic across repeated evaluations', () => {
    const input = signals({ onboardingStage: 1, scene: 'scrap_yard', level: 2, hasBoss: true });
    const prior = new Set<string>(['controls-and-ui', 'combat']);
    const first = evaluateGuideProgress(input, prior);
    const second = evaluateGuideProgress(input, prior);
    expect(second).toEqual(first);
  });
});
