import { describe, expect, test } from 'vitest';
import { compileStory } from '../../../scripts/story-build.mjs';
import {
  getNextUnreadBeat,
  getOperatorBeaconStates,
  getPostStoryBeatForNpc,
  HUB_OPERATOR_IDS,
  type HubDialogueProgress,
  isNpcPurelyFunctional,
  OPERATOR_TO_ACTIVITY,
  OUTPOST2_NPC_IDS,
  POST_STORY_BEATS,
  resolveOperatorInteraction,
} from '../../../src/sim/npc/hubInteractionRouter';
import {
  createHubNpcSim,
  HUB_NPC_CONSTANTS,
  snapshotHubNpcs,
  stepHubNpcs,
  syncHubNpcPostFinaleMode,
} from '../../../src/sim/npc/hubNpcs';

function makeProgress(overrides: Partial<HubDialogueProgress> = {}): HubDialogueProgress {
  return {
    seenBeatIds: [],
    clearedZones: [],
    deaths: 0,
    ...overrides,
  };
}

const PEOPLE = ['pell', 'sunil', 'odalys', 'teddy', 'ludo', 'philippa'];
const STATIONS = ['merchant', 'vending', 'proptable', 'dubbing', 'gate', 'supervisor'];

describe('closing scenes in every outpost', () => {
  test.each([
    [1, 'marguerite'],
    [2, 'solis'],
    [3, 'marguerite'],
    [4, 'solis'],
  ])('hub depth %i: each station plays the scene of the person who works there', (hubDepth, bench) => {
    const knotAt = (station: string) => {
      const res = resolveOperatorInteraction(station, makeProgress({ hubDepth, ending: 'audit' }));
      return res.mode === 'dialogue' ? res.beat.inkKnot : null;
    };
    const known = compileStory().json;
    const expected = PEOPLE.map((person) => `post_story_hub${hubDepth + 1}_${person}`);
    expect(STATIONS.map(knotAt)).toEqual(expected);
    expect(knotAt('gaffer')).toBe(`post_story_hub${hubDepth + 1}_${bench}`);
    for (const knot of [...expected, knotAt('gaffer')]) expect(known).toContain(`"${knot}"`);
  });
});

describe('Post-Finale NPC Mode: post-story conversation -> purely functional (zero-lore)', () => {
  test('pre-finale (no ending yet) preserves existing Outpost-04 triad behavior and allowRevisitDialogue: true', () => {
    const initial = makeProgress({ ending: '' });
    const merchantFirst = resolveOperatorInteraction('merchant', initial);
    expect(merchantFirst).toEqual({
      mode: 'dialogue',
      operatorId: 'merchant',
      beat: expect.objectContaining({ id: 'merchant_arrival', inkKnot: 'hub_pell_arrival' }),
      fallbackActivity: 'shop_merchant',
    });

    const exhaustedPreFinale = makeProgress({
      ending: '',
      seenBeatIds: [
        'merchant_arrival',
        'gaffer_rig_calibration',
        'supervisor_sector01_briefing',
        'post_story_merchant',
      ],
    });

    for (const operatorId of HUB_OPERATOR_IDS) {
      expect(isNpcPurelyFunctional(operatorId, exhaustedPreFinale)).toBe(false);
      expect(getNextUnreadBeat(operatorId, exhaustedPreFinale)).toBeNull();
      expect(resolveOperatorInteraction(operatorId, exhaustedPreFinale)).toEqual({
        mode: 'activity',
        operatorId,
        activity: OPERATOR_TO_ACTIVITY[operatorId],
        allowRevisitDialogue: true,
      });
    }
  });

  test('post-finale with unseen post-story beat routes Outpost-04 triad to deterministic post-story dialogue beats', () => {
    const postFinale = makeProgress({
      ending: 'quiet',
      seenBeatIds: [],
      clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
      deaths: 2,
    });

    for (const operatorId of HUB_OPERATOR_IDS) {
      const expectedBeatId = `post_story_${operatorId}`;
      expect(POST_STORY_BEATS[operatorId]?.id).toBe(expectedBeatId);
      expect(POST_STORY_BEATS[operatorId]?.inkKnot).toBe(expectedBeatId);
      expect(isNpcPurelyFunctional(operatorId, postFinale)).toBe(false);

      const nextBeat = getNextUnreadBeat(operatorId, postFinale);
      expect(nextBeat).toEqual(
        expect.objectContaining({
          id: expectedBeatId,
          inkKnot: expectedBeatId,
          operatorId,
          isPostStory: true,
        }),
      );

      const resolution = resolveOperatorInteraction(operatorId, postFinale);
      expect(resolution.mode).toBe('dialogue');
      if (resolution.mode === 'dialogue') {
        expect(resolution.operatorId).toBe(operatorId);
        expect(resolution.beat.id).toBe(expectedBeatId);
        expect(resolution.beat.inkKnot).toBe(expectedBeatId);
        expect(resolution.beatId).toBe(expectedBeatId);
        expect(resolution.knot).toBe(expectedBeatId);
        expect(resolution.isPostStory).toBe(true);
        expect(resolution.fallbackActivity).toBe(OPERATOR_TO_ACTIVITY[operatorId]);
      }
    }

    expect(getOperatorBeaconStates(postFinale)).toEqual({
      merchant: { hasUnread: true, unreadCount: 1, nextBeatId: 'post_story_merchant' },
      gaffer: { hasUnread: true, unreadCount: 1, nextBeatId: 'post_story_gaffer' },
      supervisor: { hasUnread: true, unreadCount: 1, nextBeatId: 'post_story_supervisor' },
    });
  });

  test('post-finale with unseen post-story beat routes Outpost II cast and generic hub NPCs to deterministic post-story dialogue beats', () => {
    const postFinale = makeProgress({ ending: 'quiet', seenBeatIds: [] });

    for (const npcId of OUTPOST2_NPC_IDS) {
      const expectedBeatId = `post_story_${npcId}`;
      expect(POST_STORY_BEATS[npcId]?.id).toBe(expectedBeatId);
      expect(isNpcPurelyFunctional(npcId, postFinale)).toBe(false);

      const resolution = resolveOperatorInteraction(npcId, postFinale);
      expect(resolution.mode).toBe('dialogue');
      if (resolution.mode === 'dialogue') {
        expect(resolution.operatorId).toBe(npcId);
        expect(resolution.beat.id).toBe(expectedBeatId);
        expect(resolution.beat.inkKnot).toBe(expectedBeatId);
        expect(resolution.beatId).toBe(expectedBeatId);
        expect(resolution.knot).toBe(expectedBeatId);
        expect(resolution.isPostStory).toBe(true);
      }
    }

    // Generic fallback for any hub NPC ID not pre-registered
    const customBeat = getPostStoryBeatForNpc('outpost3_archivist');
    expect(customBeat.id).toBe('post_story_outpost3_archivist');
    expect(customBeat.inkKnot).toBe('post_story_outpost3_archivist');

    const customRes = resolveOperatorInteraction('outpost3_archivist', postFinale);
    expect(customRes.mode).toBe('dialogue');
    if (customRes.mode === 'dialogue') {
      expect(customRes.beatId).toBe('post_story_outpost3_archivist');
      expect(customRes.knot).toBe('post_story_outpost3_archivist');
      expect(customRes.isPostStory).toBe(true);
      expect(customRes.fallbackActivity).toBe('station_service');
    }
  });

  test('post-finale after post-story beat is seen switches NPC to purely functional mode (zero lore, allowRevisitDialogue: false)', () => {
    // Exhaust merchant and hub2_marguerite only, leaving gaffer & supervisor unseen to verify per-NPC granularity.
    const partialExhausted = makeProgress({
      ending: 'quiet',
      seenBeatIds: new Set(['post_story_merchant', 'post_story_hub2_marguerite', 'post_story_armor_smith']),
      clearedZones: [],
      deaths: 0,
    });

    expect(isNpcPurelyFunctional('merchant', partialExhausted)).toBe(true);
    expect(isNpcPurelyFunctional('hub2_marguerite', partialExhausted)).toBe(true);
    expect(isNpcPurelyFunctional('armor_smith', partialExhausted)).toBe(true);
    expect(isNpcPurelyFunctional('gaffer', partialExhausted)).toBe(false);
    expect(isNpcPurelyFunctional('supervisor', partialExhausted)).toBe(false);
    expect(isNpcPurelyFunctional('hub2_odalys', partialExhausted)).toBe(false);

    // Exhausted Outpost-04 merchant -> purely functional activity mode, zero lore
    expect(getNextUnreadBeat('merchant', partialExhausted)).toBeNull();
    expect(resolveOperatorInteraction('merchant', partialExhausted)).toEqual({
      mode: 'activity',
      operatorId: 'merchant',
      activity: 'shop_merchant',
      allowRevisitDialogue: false,
      purelyFunctional: true,
      beatId: null,
      knot: null,
    });

    // Exhausted Outpost II NPCs -> purely functional activity mode, zero lore
    expect(getNextUnreadBeat('hub2_marguerite', partialExhausted)).toBeNull();
    expect(resolveOperatorInteraction('hub2_marguerite', partialExhausted)).toEqual({
      mode: 'activity',
      operatorId: 'hub2_marguerite',
      activity: 'bench_calibration',
      allowRevisitDialogue: false,
      purelyFunctional: true,
      beatId: null,
      knot: null,
    });

    expect(resolveOperatorInteraction('armor_smith', partialExhausted)).toEqual({
      mode: 'activity',
      operatorId: 'armor_smith',
      activity: 'armor_repair',
      allowRevisitDialogue: false,
      purelyFunctional: true,
      beatId: null,
      knot: null,
    });

    // Beacons: merchant extinguished, gaffer & supervisor still showing their post-story beats
    expect(getOperatorBeaconStates(partialExhausted)).toEqual({
      merchant: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      gaffer: { hasUnread: true, unreadCount: 1, nextBeatId: 'post_story_gaffer' },
      supervisor: { hasUnread: true, unreadCount: 1, nextBeatId: 'post_story_supervisor' },
    });

    // Exhaust all remaining triad NPCs -> all beacons extinguished and all purely functional
    const allTriadExhausted = makeProgress({
      ending: 'quiet',
      seenBeatIds: ['post_story_merchant', 'post_story_gaffer', 'post_story_supervisor'],
    });

    for (const operatorId of HUB_OPERATOR_IDS) {
      expect(isNpcPurelyFunctional(operatorId, allTriadExhausted)).toBe(true);
      expect(getNextUnreadBeat(operatorId, allTriadExhausted)).toBeNull();
      expect(resolveOperatorInteraction(operatorId, allTriadExhausted)).toEqual({
        mode: 'activity',
        operatorId,
        activity: OPERATOR_TO_ACTIVITY[operatorId],
        allowRevisitDialogue: false,
        purelyFunctional: true,
        beatId: null,
        knot: null,
      });
    }

    expect(getOperatorBeaconStates(allTriadExhausted)).toEqual({
      merchant: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      gaffer: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      supervisor: { hasUnread: false, unreadCount: 0, nextBeatId: null },
    });
  });

  test('syncHubNpcPostFinaleMode suppresses ambient lore barks for purely functional operators while keeping proximity states active', () => {
    const sim = createHubNpcSim(23, {
      quartermaster: { x: 0, z: 0, consoleYaw: 0 },
      optics_tech: { x: 40, z: 40, consoleYaw: 0 },
      telemetry_archivist: { x: -40, z: -40, consoleYaw: 0 },
    });

    syncHubNpcPostFinaleMode(sim, {
      ending: 'quiet',
      seenBeatIds: ['post_story_quartermaster'],
    });

    // Step 10 seconds with player within greet range of quartermaster:
    // quartermaster must stay in greet_ready with zero ambient barks, while optics_tech still barks.
    for (let i = 0; i < 600; i++) {
      stepHubNpcs(sim, 0, 1.5, HUB_NPC_CONSTANTS.fixedStepS);
    }

    const snap = snapshotHubNpcs(sim);
    const qm = snap.operators.find((op) => op.id === 'quartermaster');
    const opt = snap.operators.find((op) => op.id === 'optics_tech');

    expect(qm?.purelyFunctional).toBe(true);
    expect(qm?.barkCount).toBe(0);
    expect(qm?.lastBark).toBe('');
    expect(qm?.state).toBe('greet_ready');

    expect(opt?.purelyFunctional).toBe(false);
    expect(opt?.barkCount).toBeGreaterThanOrEqual(1);
  });
});
