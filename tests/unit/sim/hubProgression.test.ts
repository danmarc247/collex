import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  advanceHubShiftIntro,
  aggregateTelemetryWall,
  clearOperatorDebrief,
  computeStagingEvolution,
  createDebriefTracker,
  createHubProgression,
  DebriefTrackerSchema,
  formatTicksAsShiftDuration,
  HUB_OPERATOR_DIRECTORY,
  HUB_OPERATOR_IDS,
  HubTelemetryWallSchema,
  recordExtractionRun,
  SECTOR_01_TOTAL_ZONES,
  SECTOR_01_WING_IDS,
  SECTOR_01_ZONE_DIRECTORY,
  SECTOR_01_ZONE_IDS,
  STAGING_EVOLUTION_CONSTANTS,
  StagingEvolutionSchema,
  snapshotDebriefBeacons,
  snapshotHubProgression,
  syncDebriefsFromProgress,
  unlockOperatorDebrief,
} from '../../../src/sim/npc/hubProgression';

const BANNED_FILM_TERMS =
  /\b(movie|film|director|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

describe('Outpost-04 Hub Progression, Debrief Beacons & Telemetry Wall (src/sim/npc/hubProgression.ts)', () => {
  describe('ShiftIntro Hub Integration', () => {
    it('starts in arrival_lift by default and unlocks hub modules upon completion', () => {
      let state = createHubProgression();
      const s0 = snapshotHubProgression(state);
      expect(s0.shiftIntro.beat).toBe('arrival_lift');
      expect(s0.hubModulesUnlocked).toBe(false);

      state = advanceHubShiftIntro(state, 'arrived');
      state = advanceHubShiftIntro(state, 'talked_kroll');
      state = advanceHubShiftIntro(state, 'equipped_or_drawn');
      state = advanceHubShiftIntro(state, 'entered_gate');

      const sEnd = snapshotHubProgression(state);
      expect(sEnd.shiftIntro.beat).toBe('complete');
      expect(sEnd.shiftIntro.skipped).toBe(false);
      expect(sEnd.hubModulesUnlocked).toBe(true);
      expect(Object.isFrozen(sEnd)).toBe(true);
    });

    it('immediately completes shiftIntro and unlocks hub modules when skipIntro is true (?test=1)', () => {
      const state = createHubProgression({ skipIntro: true });
      const snap = snapshotHubProgression(state);
      expect(snap.shiftIntro.beat).toBe('complete');
      expect(snap.shiftIntro.skipped).toBe(true);
      expect(snap.hubModulesUnlocked).toBe(true);

      // Post-complete events are strict no-ops.
      expect(advanceHubShiftIntro(state, 'arrived')).toBe(state);
    });
  });

  describe('Operator Debrief Beacons (pell, solis, kroll)', () => {
    it('initializes with no unread dialogue, no overhead ! markers, and no minimap pins', () => {
      const tracker = createDebriefTracker();
      const snap = snapshotDebriefBeacons(tracker);

      expect(snap.anyActive).toBe(false);
      expect(snap.totalUnread).toBe(0);
      expect(snap.activeOperators).toEqual([]);
      for (const id of HUB_OPERATOR_IDS) {
        const op = snap.operators[id];
        expect(op.hasUnread).toBe(false);
        expect(op.unreadCount).toBe(0);
        expect(op.overheadMarker).toBeNull();
        expect(op.minimapPin).toBe(false);
        expect(op.displayName).toBe(HUB_OPERATOR_DIRECTORY[id].displayName);
      }
      expect(DebriefTrackerSchema.safeParse(tracker).success).toBe(true);
    });

    it('activates ! overhead marker and minimap pin on unlock and clears deterministically when spoken to', () => {
      let tracker = createDebriefTracker();

      // Unlock dialogue for Pell after run 1.
      tracker = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 });
      const afterUnlock = snapshotDebriefBeacons(tracker);
      expect(afterUnlock.anyActive).toBe(true);
      expect(afterUnlock.totalUnread).toBe(1);
      expect(afterUnlock.activeOperators).toEqual(['pell']);
      expect(afterUnlock.operators.pell.hasUnread).toBe(true);
      expect(afterUnlock.operators.pell.overheadMarker).toBe('!');
      expect(afterUnlock.operators.pell.minimapPin).toBe(true);
      expect(afterUnlock.operators.pell.unreadTopics).toEqual(['post_run_requisition_1']);
      expect(afterUnlock.operators.solis.overheadMarker).toBeNull();
      expect(afterUnlock.operators.kroll.overheadMarker).toBeNull();

      // Duplicate unlock is an idempotent no-op.
      expect(unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', { runIndex: 1 })).toBe(tracker);

      // Player speaks with Pell and finishes dialogue tree -> clears ! and minimap pin.
      tracker = clearOperatorDebrief(tracker, 'pell', { runIndex: 1 });
      const afterClear = snapshotDebriefBeacons(tracker);
      expect(afterClear.anyActive).toBe(false);
      expect(afterClear.totalUnread).toBe(0);
      expect(afterClear.activeOperators).toEqual([]);
      expect(afterClear.operators.pell.hasUnread).toBe(false);
      expect(afterClear.operators.pell.overheadMarker).toBeNull();
      expect(afterClear.operators.pell.minimapPin).toBe(false);
      expect(afterClear.operators.pell.readTopics).toEqual(['post_run_requisition_1']);
      expect(afterClear.operators.pell.lastClearedRun).toBe(1);

      // Clearing again is an idempotent no-op.
      expect(clearOperatorDebrief(tracker, 'pell')).toBe(tracker);

      // Re-unlocking an already-read topic does not re-trigger ! unless allowRepeat is set.
      expect(unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1')).toBe(tracker);
      const reArmed = unlockOperatorDebrief(tracker, 'pell', 'post_run_requisition_1', {
        allowRepeat: true,
        runIndex: 2,
      });
      expect(snapshotDebriefBeacons(reArmed).operators.pell.overheadMarker).toBe('!');
    });

    it('keeps ! active when clearing one of multiple unread topics until the final topic is read', () => {
      let tracker = createDebriefTracker();
      tracker = unlockOperatorDebrief(tracker, 'solis', 'ch02b_solis_calibration', { runIndex: 1 });
      tracker = unlockOperatorDebrief(tracker, 'solis', 'optics_variance_audit', { runIndex: 2 });

      expect(snapshotDebriefBeacons(tracker).operators.solis.unreadCount).toBe(2);

      tracker = clearOperatorDebrief(tracker, 'solis', { topicId: 'ch02b_solis_calibration', runIndex: 2 });
      const midSnap = snapshotDebriefBeacons(tracker);
      expect(midSnap.operators.solis.hasUnread).toBe(true);
      expect(midSnap.operators.solis.overheadMarker).toBe('!');
      expect(midSnap.operators.solis.minimapPin).toBe(true);
      expect(midSnap.operators.solis.unreadTopics).toEqual(['optics_variance_audit']);
      expect(midSnap.operators.solis.readTopics).toEqual(['ch02b_solis_calibration']);

      tracker = clearOperatorDebrief(tracker, 'solis', { topicId: 'optics_variance_audit', runIndex: 2 });
      const doneSnap = snapshotDebriefBeacons(tracker);
      expect(doneSnap.operators.solis.hasUnread).toBe(false);
      expect(doneSnap.operators.solis.overheadMarker).toBeNull();
      expect(doneSnap.operators.solis.minimapPin).toBe(false);
    });

    it('synchronizes post-run and milestone debriefs for pell, solis, and kroll while honoring seenChapters', () => {
      const tracker = syncDebriefsFromProgress(createDebriefTracker(), {
        runs: 2,
        deaths: 1,
        know: 30,
        wingsCleared: 3,
        bossDefeated: true,
        seenChapters: ['ch02b_solis_calibration'],
      });
      const snap = snapshotDebriefBeacons(tracker);

      expect(snap.operators.pell.overheadMarker).toBe('!');
      expect(snap.operators.solis.overheadMarker).toBe('!');
      expect(snap.operators.kroll.overheadMarker).toBe('!');
      // ch02b_solis_calibration was already in seenChapters, so only optics_variance_audit stays unread.
      expect(snap.operators.solis.unreadTopics).toEqual(['optics_variance_audit']);
      expect(snap.operators.solis.readTopics).toEqual(['ch02b_solis_calibration']);
      expect(snap.operators.kroll.unreadTopics).toContain('capstone_archive_seal');
    });
  });

  describe('Telemetry & Trophy Wall Aggregator (HubTelemetryWallSchema)', () => {
    it('aggregates Sector 01 wing clears (0..5), rare neutralizations, boss plaque, and fastest ticks', () => {
      const wall = aggregateTelemetryWall({
        wingsCleared: 3,
        raresNeutralized: 7,
        bossDefeated: false,
        extractionTicksHistory: [5400, 3600, 4800],
      });

      expect(wall.wingsCleared).toBe(3);
      expect(wall.totalWings).toBe(5);
      expect(wall.raresNeutralized).toBe(7);
      expect(wall.bossDefeated).toBe(false);
      expect(wall.fastestExtractionTicks).toBe(3600);
      expect(wall.wingProgressLabel).toBe('SECTOR 01 // 3/5 WINGS CLEARED');
      expect(wall.rareTallyLabel).toBe('RARES NEUTRALIZED // 07');
      expect(wall.bossPlaqueTitle).toContain('UNCLEARED');
      expect(wall.fastestExtractionLabel).toContain('3600 TICKS (01:00.00)');
      expect(Object.isFrozen(wall)).toBe(true);
      expect(HubTelemetryWallSchema.safeParse(wall).success).toBe(true);
    });

    it('clamps wingsCleared to 0..5, derives from save.run.sectorsCleared, and updates boss plaque on extraction', () => {
      const fromSave = aggregateTelemetryWall({
        save: {
          run: {
            kills: 120,
            deaths: 2,
            sectorsCleared: 99,
            bestDepth: 1,
            compliance: 60,
            friction: 15,
            fellFor: 1,
            level: 4,
            xp: 12,
          },
        },
        raresNeutralized: -4,
      });

      expect(fromSave.wingsCleared).toBe(5);
      expect(fromSave.raresNeutralized).toBe(0);
      expect(fromSave.fastestExtractionTicks).toBeNull();
      expect(fromSave.fastestExtractionLabel).toContain('NO EXTRACTION LOGGED');

      const initialWall = aggregateTelemetryWall({
        clearedWingIds: ['wing_01_intake', 'wing_03_sump'],
        raresNeutralized: 3,
        bossDefeated: false,
        fastestExtractionTicks: 4200,
      });
      expect(initialWall.wingsCleared).toBe(2);

      const updated = recordExtractionRun(initialWall, {
        clearedWingId: 'wing_05_capstone',
        raresNeutralizedDelta: 2,
        bossDefeated: true,
        extractionTicks: 2700,
      });

      expect(updated.wingsCleared).toBe(3);
      expect(updated.clearedWingIds).toEqual(['wing_01_intake', 'wing_03_sump', 'wing_05_capstone']);
      expect(updated.raresNeutralized).toBe(5);
      expect(updated.bossDefeated).toBe(true);
      expect(updated.bossPlaqueTitle).toContain('NEUTRALIZED');
      expect(updated.fastestExtractionTicks).toBe(2700);
      expect(formatTicksAsShiftDuration(2700)).toBe('00:45.00');

      // Slower subsequent extraction preserves the fastest tick record.
      const slower = recordExtractionRun(updated, {
        clearedWingId: 'wing_02_conduit',
        extractionTicks: 5100,
      });
      expect(slower.wingsCleared).toBe(4);
      expect(slower.fastestExtractionTicks).toBe(2700);
    });

    it('validates minimal payloads and rejects invalid wingsCleared or negative counters via HubTelemetryWallSchema', () => {
      const validMinimal = HubTelemetryWallSchema.safeParse({
        wingsCleared: 4,
        raresNeutralized: 12,
        bossDefeated: true,
        fastestExtractionTicks: 1800,
      });
      expect(validMinimal.success).toBe(true);

      expect(
        HubTelemetryWallSchema.safeParse({
          wingsCleared: 6,
          raresNeutralized: 0,
          bossDefeated: false,
          fastestExtractionTicks: null,
        }).success,
      ).toBe(false);

      expect(
        HubTelemetryWallSchema.safeParse({
          wingsCleared: -1,
          raresNeutralized: 0,
          bossDefeated: false,
          fastestExtractionTicks: null,
        }).success,
      ).toBe(false);

      expect(
        HubTelemetryWallSchema.safeParse({
          wingsCleared: 2,
          raresNeutralized: -1,
          bossDefeated: false,
          fastestExtractionTicks: null,
        }).success,
      ).toBe(false);

      expect(SECTOR_01_WING_IDS).toHaveLength(5);
      expect(SECTOR_01_TOTAL_ZONES).toBe(3);
      expect(SECTOR_01_ZONE_IDS).toEqual(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);
    });

    it('tracks Sector 01 3 canonical zones (corroded_noir, subdeck_media, cyanotype_vault) and zone bosses', () => {
      expect(SECTOR_01_ZONE_DIRECTORY.corroded_noir.bossName).toBe('THE RORSCHACH AUDITOR');
      expect(SECTOR_01_ZONE_DIRECTORY.subdeck_media.bossName).toBe('DECK-05 SOVEREIGN');
      expect(SECTOR_01_ZONE_DIRECTORY.cyanotype_vault.bossName).toBe('PRUSSIAN ARCHITECT');

      const z1 = aggregateTelemetryWall({
        clearedZones: ['corroded_noir'],
        raresNeutralized: 2,
        bossDefeated: false,
      });
      expect(z1.zonesCleared).toBe(1);
      expect(z1.totalZones).toBe(3);
      expect(z1.clearedZoneIds).toEqual(['corroded_noir']);
      expect(z1.zoneProgressLabel).toBe('SECTOR 01 // 1/3 ZONES CLEARED');

      const z2 = recordExtractionRun(z1, {
        clearedZoneId: 'subdeck_media',
        raresNeutralizedDelta: 1,
        extractionTicks: 2400,
      });
      expect(z2.zonesCleared).toBe(2);
      expect(z2.clearedZoneIds).toEqual(['corroded_noir', 'subdeck_media']);
      expect(z2.zoneProgressLabel).toBe('SECTOR 01 // 2/3 ZONES CLEARED');

      const z3 = recordExtractionRun(z2, {
        clearedZoneId: 'cyanotype_vault',
        bossDefeated: true,
        extractionTicks: 1800,
      });
      expect(z3.zonesCleared).toBe(3);
      expect(z3.clearedZoneIds).toEqual(['corroded_noir', 'subdeck_media', 'cyanotype_vault']);
      expect(z3.bossDefeated).toBe(true);
      expect(z3.bossPlaqueTitle).toContain('NEUTRALIZED');
      expect(HubTelemetryWallSchema.safeParse(z3).success).toBe(true);
    });
  });

  describe('Deterministic Environmental Evolution ("The Staging Shows")', () => {
    it('starts clean at (deaths=0, runs=0, know=0) with zero anomalies active', () => {
      const state = computeStagingEvolution({ deaths: 0, runs: 0, know: 0 });
      expect(state.stackedCrateCount).toBe(0);
      expect(state.identicalBatchAnomaly).toBe(false);
      expect(state.chronometerFrozen).toBe(false);
      expect(state.chronometerDisplay).toBe('04:04');
      expect(state.countermeasureHighlight).toBe(false);
      expect(state.countermeasureTier).toBe(0);
      expect(state.knowledgeBand).toBe(0);
      expect(StagingEvolutionSchema.safeParse(state).success).toBe(true);
      expect(Object.isFrozen(state)).toBe(true);
    });

    it('stacks identical-batch supply crates deterministically across run milestones', () => {
      const expectedByRuns: readonly [number, number][] = [
        [0, 0],
        [1, 1],
        [2, 2],
        [3, 2],
        [4, 3],
        [7, 4],
        [10, 5],
        [15, 6],
        [40, 6],
      ];

      for (const [runs, expectedCrates] of expectedByRuns) {
        const evo = computeStagingEvolution({ deaths: 0, runs, know: 0 });
        expect(evo.stackedCrateCount).toBe(expectedCrates);
        expect(evo.identicalBatchSerial).toBe(STAGING_EVOLUTION_CONSTANTS.crateBatchSerial);
        expect(evo.identicalBatchAnomaly).toBe(expectedCrates >= 2);
      }
    });

    it('freezes wall chronometer with accumulated shift duration and highlights post-death countermeasures', () => {
      const afterOneDeath = computeStagingEvolution({ deaths: 1, runs: 1, know: 10 });
      expect(afterOneDeath.countermeasureHighlight).toBe(true);
      expect(afterOneDeath.countermeasureTier).toBe(1);
      expect(afterOneDeath.chronometerFrozen).toBe(false);

      const act1Threshold = computeStagingEvolution({ deaths: 2, runs: 5, know: 28 });
      expect(act1Threshold.chronometerFrozen).toBe(true);
      expect(act1Threshold.knowledgeBand).toBe(1);
      expect(act1Threshold.accumulatedShiftMinutes).toBe(5 * 14 + 2 * 9);
      expect(act1Threshold.chronometerDisplay).toContain('04:04');
      expect(act1Threshold.accumulatedShiftLabel).toContain('01H 28M');
      expect(act1Threshold.countermeasureHighlight).toBe(true);
      expect(act1Threshold.countermeasureTier).toBe(1);

      const highProgression = computeStagingEvolution({ deaths: 6, runs: 15, know: 72 });
      expect(highProgression.knowledgeBand).toBe(2);
      expect(highProgression.countermeasureTier).toBe(3);
      expect(highProgression.stackedCrateCount).toBe(6);
      expect(highProgression.chronometerFrozen).toBe(true);
    });

    it('is strictly deterministic without Math.random or Date.now', () => {
      const randomSpy = vi.spyOn(Math, 'random');
      const dateNowSpy = vi.spyOn(Date, 'now');

      try {
        const a = computeStagingEvolution({ deaths: 3, runs: 8, know: 42 });
        const b = computeStagingEvolution({ deaths: 3, runs: 8, know: 42 });
        expect(a).toEqual(b);
        expect(randomSpy).not.toHaveBeenCalled();
        expect(dateNowSpy).not.toHaveBeenCalled();
      } finally {
        randomSpy.mockRestore();
        dateNowSpy.mockRestore();
      }
    });
  });

  describe('Pure-sim & hard sci-fi invariants', () => {
    it('contains zero Three.js, DOM, Math.random, Date.now, or banned film-set terms in hubProgression.ts', () => {
      const source = readFileSync(resolve(process.cwd(), 'src/sim/npc/hubProgression.ts'), 'utf8');
      expect(BANNED_FILM_TERMS.test(source)).toBe(false);
      expect(source).not.toMatch(/from\s+['"]three/);
      expect(source).not.toMatch(/\b(window|document|HTMLElement)\b/);
      expect(source).not.toContain('Math.random');
      expect(source).not.toContain('Date.now');
    });
  });
});
