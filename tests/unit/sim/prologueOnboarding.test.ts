import { describe, expect, it } from 'vitest';
import {
  advancePrologue,
  createPrologueState,
  getPrologueHudPrompt,
  isZone1UnlockedByPrologue,
  PROLOGUE_CORRIDOR_SPEC,
  PROLOGUE_STEPS,
  type PrologueEvent,
} from '../../../src/sim/systems/prologueOnboarding';

const BANNED_NON_SCIFI_OR_FILM_TERMS =
  /\b(magic|spell|mana|sword|shield|knight|dragon|dungeon|potion|rune|quest|wizard|movie|film|director|greenroom|gaffer|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

describe('Prologue Onboarding Tutorial Zone (src/sim/systems/prologueOnboarding.ts)', () => {
  it('defines a minimal 28x14 corridor spec with 3 trivial Lv 1 spawns and 1 Common T1 0-affix drop', () => {
    expect(PROLOGUE_CORRIDOR_SPEC.widthHexes).toBe(28);
    expect(PROLOGUE_CORRIDOR_SPEC.heightHexes).toBe(14);
    expect(PROLOGUE_CORRIDOR_SPEC.moveThresholdMeters).toBe(4);
    expect(PROLOGUE_CORRIDOR_SPEC.dashRequiredCount).toBe(1);
    expect(PROLOGUE_CORRIDOR_SPEC.targetDurationSeconds).toBe(90);

    expect(PROLOGUE_CORRIDOR_SPEC.hostileSpawns).toHaveLength(3);
    for (const spawn of PROLOGUE_CORRIDOR_SPEC.hostileSpawns) {
      expect(spawn.level).toBe(1);
      expect(spawn.affixCount).toBe(0);
      expect(spawn.maxHp).toBeLessThanOrEqual(25);
      expect(spawn.hexX).toBeGreaterThanOrEqual(0);
      expect(spawn.hexX).toBeLessThan(28);
      expect(spawn.hexZ).toBeGreaterThanOrEqual(0);
      expect(spawn.hexZ).toBeLessThan(14);
    }

    expect(PROLOGUE_CORRIDOR_SPEC.guaranteedDrop.tier).toBe(1);
    expect(PROLOGUE_CORRIDOR_SPEC.guaranteedDrop.rarity).toBe('Common');
    expect(PROLOGUE_CORRIDOR_SPEC.guaranteedDrop.affixCount).toBe(0);
    expect(PROLOGUE_CORRIDOR_SPEC.guaranteedDrop.level).toBe(1);

    expect(PROLOGUE_CORRIDOR_SPEC.outpostGate.targetHubId).toBe('projection_sanctuary');
    expect(PROLOGUE_CORRIDOR_SPEC.outpostGate.targetHubLabel).toBe('Outpost-04');
  });

  it('progresses linearly through all 4 beats, enter_hub, and complete', () => {
    let state = createPrologueState();
    expect(state.step).toBe('move');
    expect(state.outpostGateOpen).toBe(false);
    expect(state.prologueCompleted).toBe(false);
    expect(isZone1UnlockedByPrologue(state)).toBe(false);

    // Partial move stays in 'move'
    state = advancePrologue(state, { type: 'move', distanceMeters: 2.5 });
    expect(state.step).toBe('move');
    expect(state.distanceMovedMeters).toBe(2.5);

    // Reaching 4.0 m advances to 'dash'
    state = advancePrologue(state, { type: 'move', distanceMeters: 4.0 });
    expect(state.step).toBe('dash');
    expect(state.distanceMovedMeters).toBe(4.0);

    // 1 dodge/dash advances to 'combat'
    state = advancePrologue(state, { type: 'dash' });
    expect(state.step).toBe('combat');
    expect(state.dashesTriggered).toBe(1);

    // Defeat 3 trivial hostiles -> spawns guaranteed Common item and enters 'pickup_and_equip'
    state = advancePrologue(state, { type: 'defeat_hostile' });
    expect(state.step).toBe('combat');
    expect(state.hostilesDefeated).toBe(1);
    expect(state.sampleItemSpawned).toBe(false);

    state = advancePrologue(state, { type: 'defeat_hostile' });
    expect(state.step).toBe('combat');
    expect(state.hostilesDefeated).toBe(2);
    expect(state.sampleItemSpawned).toBe(false);

    state = advancePrologue(state, { type: 'defeat_hostile' });
    expect(state.step).toBe('pickup_and_equip');
    expect(state.hostilesDefeated).toBe(3);
    expect(state.sampleItemSpawned).toBe(true);
    expect(state.outpostGateOpen).toBe(false);

    // Pick up Common item, then equip it -> opens Outpost-04 Entry Gate ('enter_hub')
    state = advancePrologue(state, { type: 'pickup_item' });
    expect(state.step).toBe('pickup_and_equip');
    expect(state.sampleItemPickedUp).toBe(true);
    expect(state.outpostGateOpen).toBe(false);

    state = advancePrologue(state, { type: 'equip_item' });
    expect(state.step).toBe('enter_hub');
    expect(state.sampleItemEquipped).toBe(true);
    expect(state.outpostGateOpen).toBe(true);
    expect(state.prologueCompleted).toBe(false);

    // Enter Outpost-04 Hub -> sets prologueCompleted = true, Zone 1 still gated on firstHubBriefingComplete
    state = advancePrologue(state, { type: 'enter_hub' });
    expect(state.step).toBe('complete');
    expect(state.prologueCompleted).toBe(true);
    expect(state.firstHubBriefingComplete).toBe(false);
    expect(isZone1UnlockedByPrologue(state)).toBe(false);

    // Complete first hub briefing -> unlocks Sector 1 Zone 1 (corroded_noir)
    state = advancePrologue(state, { type: 'complete_hub_briefing' });
    expect(state.firstHubBriefingComplete).toBe(true);
    expect(isZone1UnlockedByPrologue(state)).toBe(true);
  });

  it('treats out-of-order, negative, and duplicate events as strict zero-alloc no-ops', () => {
    const initial = createPrologueState();
    const outOfOrder: readonly PrologueEvent[] = [
      { type: 'dash' },
      { type: 'defeat_hostile' },
      { type: 'pickup_item' },
      { type: 'equip_item' },
      { type: 'enter_hub' },
      { type: 'complete_hub_briefing' },
      { type: 'move', distanceMeters: -1 },
      { type: 'move', distanceMeters: Number.NaN },
    ];

    for (const ev of outOfOrder) {
      expect(advancePrologue(initial, ev)).toBe(initial);
    }

    // Cannot equip before pickup in 'pickup_and_equip'
    let atCombatDone = advancePrologue(initial, { type: 'move', distanceMeters: 4 });
    atCombatDone = advancePrologue(atCombatDone, { type: 'dash' });
    atCombatDone = advancePrologue(atCombatDone, { type: 'defeat_hostile', count: 3 });
    expect(atCombatDone.step).toBe('pickup_and_equip');
    expect(advancePrologue(atCombatDone, { type: 'equip_item' })).toBe(atCombatDone);

    // Duplicate pickup or post-complete events are no-ops
    const picked = advancePrologue(atCombatDone, { type: 'pickup_item' });
    expect(advancePrologue(picked, { type: 'pickup_item' })).toBe(picked);

    const equipped = advancePrologue(picked, { type: 'equip_item' });
    const entered = advancePrologue(equipped, { type: 'enter_hub' });
    const unlocked = advancePrologue(entered, { type: 'complete_hub_briefing' });
    expect(advancePrologue(unlocked, { type: 'complete_hub_briefing' })).toBe(unlocked);
    expect(advancePrologue(unlocked, { type: 'enter_hub' })).toBe(unlocked);
  });

  it('provides 1-line hard sci-fi k04-internal HUD prompts with zero fantasy/film terms and zero allocations', () => {
    const states = [
      createPrologueState(),
      advancePrologue(createPrologueState(), { type: 'move', distanceMeters: 4 }),
      advancePrologue(advancePrologue(createPrologueState(), { type: 'move', distanceMeters: 4 }), {
        type: 'dash',
      }),
      advancePrologue(
        advancePrologue(advancePrologue(createPrologueState(), { type: 'move', distanceMeters: 4 }), {
          type: 'dash',
        }),
        { type: 'defeat_hostile', count: 3 },
      ),
    ];

    for (const step of PROLOGUE_STEPS) {
      const prompt = getPrologueHudPrompt({ ...createPrologueState(), step });
      expect(prompt.speaker).toBe('k04-internal');
      expect(prompt.line.length).toBeGreaterThan(10);
      expect(prompt.line).not.toContain('\n');
      expect(prompt.line).not.toMatch(BANNED_NON_SCIFI_OR_FILM_TERMS);
      expect(prompt.objective).not.toMatch(BANNED_NON_SCIFI_OR_FILM_TERMS);
      expect(getPrologueHudPrompt({ ...createPrologueState(), step })).toBe(prompt);
    }

    expect(getPrologueHudPrompt(states[0] ?? createPrologueState()).gateOpen).toBe(false);
    expect(
      getPrologueHudPrompt(createPrologueState({ skipPrologue: true, firstHubBriefingComplete: true }))
        .gateOpen,
    ).toBe(true);
  });

  it('supports skipPrologue option for test hooks and returning saves', () => {
    const skipped = createPrologueState({ skipPrologue: true });
    expect(skipped.step).toBe('complete');
    expect(skipped.prologueCompleted).toBe(true);
    expect(skipped.firstHubBriefingComplete).toBe(true);
    expect(isZone1UnlockedByPrologue(skipped)).toBe(true);

    const skippedPending = createPrologueState({
      skipPrologue: true,
      firstHubBriefingComplete: false,
    });
    expect(skippedPending.step).toBe('complete');
    expect(skippedPending.prologueCompleted).toBe(true);
    expect(isZone1UnlockedByPrologue(skippedPending)).toBe(false);
  });
});
