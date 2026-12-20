import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  ACT1_OPERATOR_BEATS,
  getNextUnreadBeat,
  getOperatorBeaconStates,
  HUB_OPERATOR_IDS,
  type HubDialogueProgress,
  type HubOperatorId,
  OPERATOR_TO_ACTIVITY,
  resolveOperatorInteraction,
} from '../../../src/sim/npc/hubInteractionRouter';

function makeProgress(overrides: Partial<HubDialogueProgress> = {}): HubDialogueProgress {
  return {
    seenBeatIds: [],
    clearedZones: [],
    deaths: 0,
    ...overrides,
  };
}

describe('Hub NPC Interaction Router (Outpost-04 Act I)', () => {
  test('maps every Hub operator to their dedicated station activity', () => {
    expect(OPERATOR_TO_ACTIVITY).toEqual({
      merchant: 'shop_merchant',
      gaffer: 'bench_calibration',
      supervisor: 'board_bounties',
    });
  });

  test('ACT1_OPERATOR_BEATS defines all 15 expected reactive beats with unique ids', () => {
    expect(ACT1_OPERATOR_BEATS).toHaveLength(15);

    const ids = ACT1_OPERATOR_BEATS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);

    const byOp = new Map<HubOperatorId, number>();
    for (const beat of ACT1_OPERATOR_BEATS) {
      byOp.set(beat.operatorId, (byOp.get(beat.operatorId) ?? 0) + 1);
      expect(beat.inkKnot.trim().length).toBeGreaterThan(0);
    }

    expect(byOp.get('merchant')).toBe(5);
    expect(byOp.get('gaffer')).toBe(5);
    expect(byOp.get('supervisor')).toBe(5);
  });

  test('every beat.inkKnot in ACT1_OPERATOR_BEATS exists as a knot in story/act1.ink', () => {
    const act1Path = join(import.meta.dirname, '../../../story/act1.ink');
    const act1Source = readFileSync(act1Path, 'utf8');
    const declaredKnots = new Set<string>();
    for (const match of act1Source.matchAll(/^===\s+([A-Za-z0-9_]+)(?:\s+===)?\s*$/gm)) {
      if (match[1]) declaredKnots.add(match[1]);
    }

    for (const beat of ACT1_OPERATOR_BEATS) {
      expect(declaredKnots.has(beat.inkKnot), `Missing knot === ${beat.inkKnot} === in story/act1.ink`).toBe(
        true,
      );
    }
  });

  test('initial arrival returns each operator initial beat and lights all three beacons', () => {
    const progress = makeProgress();

    const merchantBeat = getNextUnreadBeat('merchant', progress);
    const gafferBeat = getNextUnreadBeat('gaffer', progress);
    const supervisorBeat = getNextUnreadBeat('supervisor', progress);

    expect(merchantBeat?.id).toBe('merchant_arrival');
    expect(merchantBeat?.inkKnot).toBe('hub_pell_arrival');
    expect(gafferBeat?.id).toBe('gaffer_rig_calibration');
    expect(gafferBeat?.inkKnot).toBe('hub_maren_arrival');
    expect(supervisorBeat?.id).toBe('supervisor_sector01_briefing');
    expect(supervisorBeat?.inkKnot).toBe('ch01_kroll_briefing');

    expect(getOperatorBeaconStates(progress)).toEqual({
      merchant: { hasUnread: true, unreadCount: 1, nextBeatId: 'merchant_arrival' },
      gaffer: { hasUnread: true, unreadCount: 1, nextBeatId: 'gaffer_rig_calibration' },
      supervisor: { hasUnread: true, unreadCount: 1, nextBeatId: 'supervisor_sector01_briefing' },
    });
  });

  test('resolves to dialogue mode with fallbackActivity when unread beat exists, then auto-hands off to activity mode once exhausted', () => {
    const initial = makeProgress();

    const firstResolution = resolveOperatorInteraction('merchant', initial);
    expect(firstResolution).toEqual({
      mode: 'dialogue',
      operatorId: 'merchant',
      beat: expect.objectContaining({ id: 'merchant_arrival', operatorId: 'merchant' }),
      fallbackActivity: 'shop_merchant',
    });

    const exhausted = makeProgress({
      seenBeatIds: ['merchant_arrival', 'gaffer_rig_calibration', 'supervisor_sector01_briefing'],
    });

    for (const operatorId of HUB_OPERATOR_IDS) {
      expect(getNextUnreadBeat(operatorId, exhausted)).toBeNull();
      expect(resolveOperatorInteraction(operatorId, exhausted)).toEqual({
        mode: 'activity',
        operatorId,
        activity: OPERATOR_TO_ACTIVITY[operatorId],
        allowRevisitDialogue: true,
      });
    }

    expect(getOperatorBeaconStates(exhausted)).toEqual({
      merchant: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      gaffer: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      supervisor: { hasUnread: false, unreadCount: 0, nextBeatId: null },
    });
  });

  test('lights merchant beacon after first death and keeps gaffer/supervisor extinguished', () => {
    const progress = makeProgress({
      seenBeatIds: new Set(['merchant_arrival', 'gaffer_rig_calibration', 'supervisor_sector01_briefing']),
      clearedZones: new Set<string>(),
      deaths: 1,
    });

    expect(getOperatorBeaconStates(progress)).toEqual({
      merchant: { hasUnread: true, unreadCount: 1, nextBeatId: 'merchant_post_first_death' },
      gaffer: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      supervisor: { hasUnread: false, unreadCount: 0, nextBeatId: null },
    });

    const merchantInteract = resolveOperatorInteraction('merchant', progress);
    expect(merchantInteract.mode).toBe('dialogue');
    if (merchantInteract.mode === 'dialogue') {
      expect(merchantInteract.beat.id).toBe('merchant_post_first_death');
      expect(merchantInteract.fallbackActivity).toBe('shop_merchant');
    }
  });

  test('prioritizes highest-priority eligible beat when multiple beats unlock together', () => {
    const progress = makeProgress({
      seenBeatIds: ['merchant_arrival'],
      clearedZones: ['corroded_noir', 'subdeck_media'],
      deaths: 1,
    });

    const beacons = getOperatorBeaconStates(progress);
    expect(beacons.merchant).toEqual({
      hasUnread: true,
      unreadCount: 3,
      nextBeatId: 'merchant_post_subdeck_media',
    });

    expect(getNextUnreadBeat('merchant', progress)?.id).toBe('merchant_post_subdeck_media');

    const step2 = makeProgress({
      seenBeatIds: ['merchant_arrival', 'merchant_post_subdeck_media'],
      clearedZones: ['corroded_noir', 'subdeck_media'],
      deaths: 1,
    });
    expect(getNextUnreadBeat('merchant', step2)?.id).toBe('merchant_post_corroded_noir');

    const step3 = makeProgress({
      seenBeatIds: ['merchant_arrival', 'merchant_post_subdeck_media', 'merchant_post_corroded_noir'],
      clearedZones: ['corroded_noir', 'subdeck_media'],
      deaths: 1,
    });
    expect(getNextUnreadBeat('merchant', step3)?.id).toBe('merchant_post_first_death');
  });

  test('supervisor Outpost II authorization and telemetry seal beats require all 3 Act I zones cleared', () => {
    const seenEarlier = [
      'supervisor_sector01_briefing',
      'supervisor_post_corroded_noir',
      'supervisor_post_subdeck_media',
    ];

    const onlyCyanotype = makeProgress({
      seenBeatIds: seenEarlier,
      clearedZones: ['cyanotype_vault'],
    });
    expect(getNextUnreadBeat('supervisor', onlyCyanotype)).toBeNull();

    const twoZones = makeProgress({
      seenBeatIds: seenEarlier,
      clearedZones: ['corroded_noir', 'cyanotype_vault'],
    });
    expect(getNextUnreadBeat('supervisor', twoZones)).toBeNull();

    const allThreeZones = makeProgress({
      seenBeatIds: seenEarlier,
      clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
    });
    expect(getNextUnreadBeat('supervisor', allThreeZones)?.id).toBe('supervisor_outpost2_authorization');
    expect(getOperatorBeaconStates(allThreeZones).supervisor).toEqual({
      hasUnread: true,
      unreadCount: 2,
      nextBeatId: 'supervisor_outpost2_authorization',
    });

    const afterAuth = makeProgress({
      seenBeatIds: [...seenEarlier, 'supervisor_outpost2_authorization'],
      clearedZones: ['corroded_noir', 'subdeck_media', 'cyanotype_vault'],
    });
    expect(getNextUnreadBeat('supervisor', afterAuth)?.id).toBe('supervisor_outpost2_telemetry_seal');
    expect(getNextUnreadBeat('supervisor', afterAuth)?.inkKnot).toBe('hub_outpost2_telemetry_seal');
  });

  test('full Act I progression exhausts all 15 beats deterministically across zones and death', () => {
    const seen = new Set<string>();
    const cleared = new Set<string>();
    let deaths = 0;

    const drainOperator = (operatorId: HubOperatorId): string[] => {
      const visited: string[] = [];
      for (;;) {
        const res = resolveOperatorInteraction(operatorId, {
          seenBeatIds: seen,
          clearedZones: cleared,
          deaths,
        });
        if (res.mode === 'activity') break;
        visited.push(res.beat.id);
        seen.add(res.beat.id);
      }
      return visited;
    };

    // 1. Initial arrival
    expect(drainOperator('supervisor')).toEqual(['supervisor_sector01_briefing']);
    expect(drainOperator('merchant')).toEqual(['merchant_arrival']);
    expect(drainOperator('gaffer')).toEqual(['gaffer_rig_calibration']);

    // 2. First death
    deaths = 1;
    expect(drainOperator('merchant')).toEqual(['merchant_post_first_death']);
    expect(drainOperator('gaffer')).toEqual([]);
    expect(drainOperator('supervisor')).toEqual([]);

    // 3. Zone 1: corroded_noir
    cleared.add('corroded_noir');
    expect(drainOperator('merchant')).toEqual(['merchant_post_corroded_noir']);
    expect(drainOperator('gaffer')).toEqual(['gaffer_pauldron_calibration', 'gaffer_post_corroded_noir']);
    expect(drainOperator('supervisor')).toEqual(['supervisor_post_corroded_noir']);

    // 4. Zone 2: subdeck_media
    cleared.add('subdeck_media');
    expect(drainOperator('merchant')).toEqual(['merchant_post_subdeck_media']);
    expect(drainOperator('gaffer')).toEqual(['gaffer_post_subdeck_media']);
    expect(drainOperator('supervisor')).toEqual(['supervisor_post_subdeck_media']);

    // 5. Zone 3: cyanotype_vault
    cleared.add('cyanotype_vault');
    expect(drainOperator('merchant')).toEqual(['merchant_post_cyanotype_vault']);
    expect(drainOperator('gaffer')).toEqual(['gaffer_post_cyanotype_vault']);
    expect(drainOperator('supervisor')).toEqual([
      'supervisor_outpost2_authorization',
      'supervisor_outpost2_telemetry_seal',
    ]);

    expect(seen.size).toBe(ACT1_OPERATOR_BEATS.length);
    const finalBeacons = getOperatorBeaconStates({ seenBeatIds: seen, clearedZones: cleared, deaths });
    expect(finalBeacons).toEqual({
      merchant: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      gaffer: { hasUnread: false, unreadCount: 0, nextBeatId: null },
      supervisor: { hasUnread: false, unreadCount: 0, nextBeatId: null },
    });
  });

  test('hubInteractionRouter source has zero three/DOM/random/wall-clock or window/document references', () => {
    const sourcePath = join(import.meta.dirname, '../../../src/sim/npc/hubInteractionRouter.ts');
    const source = readFileSync(sourcePath, 'utf8');
    expect(source).not.toMatch(/\b(window|document|navigator)\b/i);
    expect(source).not.toMatch(/\bthree\b/i);
    expect(source).not.toMatch(/Math\.random|Date\.now|performance\.now/);
  });
});
