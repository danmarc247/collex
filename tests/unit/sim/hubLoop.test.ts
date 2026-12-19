import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateItem } from '../../../src/sim/items';
import type { Item, Tier } from '../../../src/sim/items/types';
import {
  advanceSectorWing,
  applyPlayerDamage,
  applyRunAilment,
  collectRunHaul,
  computeDeathScripPenalty,
  createHubLoop,
  defeatSector01Boss,
  deployToSector01,
  extractFromSector01,
  HUB_LOOP_CONSTANTS,
  reachBossVaultExit,
  resolvePlayerDeath,
  returnToHub,
  SECTOR_01_WINGS,
  snapshotHubLoop,
  stepHubLoop,
  triggerPlayerDeath,
} from '../../../src/sim/loop/hubLoop';
import { snapshotDebriefBeacons } from '../../../src/sim/npc/hubProgression';
import { createRng } from '../../../src/sim/rng';

function makeTestItem(seed: number, id: number, tier: Tier = 2, level = 2): Item {
  const rng = createRng(seed);
  const idSource = { nextId: id };
  return generateItem(rng, idSource, { level, tier, kind: 'weapon' });
}

describe('Outpost-04 Hub-to-Sector Extraction & Death Loop (src/sim/loop/hubLoop.ts)', () => {
  describe('purity and snapshot guarantees', () => {
    it('contains zero Three.js, DOM, Math.random(), or Date.now() references', () => {
      const source = readFileSync(resolve(process.cwd(), 'src/sim/loop/hubLoop.ts'), 'utf8');
      expect(source).not.toMatch(/\bfrom\s+['"]three/);
      expect(source).not.toMatch(/\b(window|document)\b/);
      expect(source).not.toMatch(/\bMath\.random\b/);
      expect(source).not.toMatch(/\bDate\.now\b/);
    });

    it('initializes at Outpost-04 gate with frozen, timestamp-free snapshot', () => {
      const state = createHubLoop({ seed: 42 });
      const snap = snapshotHubLoop(state);

      expect(snap.seed).toBe(42);
      expect(snap.phase).toBe('hub');
      expect(snap.location).toBe('outpost_04');
      expect(snap.spawnZone).toBe('gate');
      expect(snap.runsCompleted).toBe(0);
      expect(snap.deaths).toBe(0);
      expect(snap.bossDefeated).toBe(false);
      expect(snap.fastestExtractionTicks).toBeNull();
      expect(snap.unlockedWings).toBe(1);
      expect(snap.deathCountermeasureTriggered).toBe(false);
      expect(snap.activeRun).toBeNull();
      expect(snap.vendor.merchantCount).toBeGreaterThan(0);
      expect('timestamp' in snap).toBe(false);
      expect(Object.isFrozen(snap)).toBe(true);
      expect(Object.isFrozen(snap.ailments)).toBe(true);
      expect(Object.isFrozen(snap.hubStorage)).toBe(true);
      expect(Object.isFrozen(snap.vendor)).toBe(true);
    });
  });

  describe('lifecycle and strict wing progression', () => {
    it('enforces hub -> deployed (wing 1..5) -> extracted -> hub transitions and rejects invalid actions', () => {
      const state = createHubLoop({ seed: 7 });

      // Cannot deploy when not at gate, nor advance/extract from hub
      expect(deployToSector01(state, { atGate: false })).toEqual({ ok: false, reason: 'not_at_gate' });
      expect(advanceSectorWing(state)).toEqual({ ok: false, reason: 'not_deployed' });
      expect(extractFromSector01(state)).toEqual({ ok: false, reason: 'not_deployed' });
      expect(returnToHub(state)).toEqual({ ok: false, reason: 'not_awaiting_hub_return' });

      // Deploy to Wing 1 (Entry Airlock)
      const deployed = deployToSector01(state);
      expect(deployed).toEqual({ ok: true, runNumber: 1, wing: 1 });
      expect(state.phase).toBe('deployed');
      expect(state.location).toBe('sector_01');
      expect(state.activeRun?.currentWing).toBe(1);

      // Cannot deploy again while deployed, nor defeat boss before Wing 5
      expect(deployToSector01(state)).toEqual({ ok: false, reason: 'not_in_hub' });
      expect(defeatSector01Boss(state)).toEqual({ ok: false, reason: 'boss_not_in_current_wing' });

      // Progress strictly through Wings 1 -> 2 -> 3 -> 4 -> 5
      const startWing = state.activeRun?.currentWing ?? 1;
      const visitedNames: string[] = [SECTOR_01_WINGS[startWing - 1]?.name ?? ''];
      for (let expectedWing = 2; expectedWing <= 5; expectedWing++) {
        const adv = advanceSectorWing(state);
        expect(adv.ok).toBe(true);
        if (adv.ok) {
          expect(adv.currentWing).toBe(expectedWing);
          visitedNames.push(SECTOR_01_WINGS[adv.currentWing - 1]?.name ?? '');
        }
      }
      expect(visitedNames).toEqual([
        'Entry Airlock',
        'Drainage Spine',
        'Industrial Junction',
        'Sump Chambers',
        'Boss Vault',
      ]);

      // Cannot advance past Wing 5
      expect(advanceSectorWing(state)).toEqual({ ok: false, reason: 'already_at_boss_vault' });

      // Cannot reach exit or extract before boss defeat
      expect(reachBossVaultExit(state)).toEqual({ ok: false, reason: 'boss_not_defeated' });
      expect(extractFromSector01(state)).toEqual({ ok: false, reason: 'boss_not_defeated' });

      // Defeat boss, but still cannot extract until reaching exit portal
      expect(defeatSector01Boss(state)).toEqual({ ok: true });
      expect(extractFromSector01(state)).toEqual({ ok: false, reason: 'exit_portal_not_reached' });

      // Reach exit portal, extract -> 'extracted', then returnToHub -> 'hub'
      expect(reachBossVaultExit(state)).toEqual({ ok: true });
      const extracted = extractFromSector01(state);
      expect(extracted.ok).toBe(true);
      expect(state.phase).toBe('extracted');

      const returned = returnToHub(state);
      expect(returned).toEqual({ ok: true, fromPhase: 'extracted', spawnZone: 'gate', deathSummary: null });
      expect(state.phase).toBe('hub');
      expect(state.location).toBe('outpost_04');
      expect(state.activeRun).toBeNull();
    });
  });

  describe('Scenario: Successful boss extraction transfers loot and advances hub state', () => {
    it('transfers scrip, salvage items, and contraband, advances runs/wings/debriefs/vendor/narrative, and updates fastestExtractionTicks', () => {
      const state = createHubLoop({ seed: 101 });
      const initialVendorLevel = state.vendorRestockLevel;
      const initialVendorIds = state.vendorStock.merchant.map((e) => e.item.id);

      expect(deployToSector01(state).ok).toBe(true);

      const itemA = makeTestItem(101, 501, 2, 2);
      const itemB = makeTestItem(102, 502, 3, 2);

      // Wing 1 -> Wing 5 with timed steps and haul pickups
      stepHubLoop(state, 120);
      collectRunHaul(state, {
        scrip: 90,
        items: [itemA],
        contraband: [
          { id: 'unredacted_manifest', label: 'Unredacted Manifest', quantity: 2, scripValue: 45 },
        ],
        raresNeutralized: 1,
      });

      expect(advanceSectorWing(state).ok).toBe(true); // Wing 2
      stepHubLoop(state, 150);
      expect(advanceSectorWing(state).ok).toBe(true); // Wing 3
      stepHubLoop(state, 180);
      expect(advanceSectorWing(state).ok).toBe(true); // Wing 4
      stepHubLoop(state, 200);
      collectRunHaul(state, {
        scrip: 160,
        items: [itemB],
        contraband: ['sump_coil_relay'],
        raresNeutralized: 1,
      });

      expect(advanceSectorWing(state).ok).toBe(true); // Wing 5 (Boss Vault)
      stepHubLoop(state, 250);
      expect(defeatSector01Boss(state).ok).toBe(true);
      expect(reachBossVaultExit(state).ok).toBe(true);

      const res = extractFromSector01(state, { returnToHub: true });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.summary.extractionTicks).toBe(900);
      expect(res.summary.fastestExtractionTicks).toBe(900);
      expect(res.summary.scripTransferred).toBe(250);
      expect(res.summary.itemsTransferred).toBe(2);
      expect(res.summary.stashedItemIds).toEqual([501, 502]);
      expect(res.summary.contrabandTransferred).toBe(3);
      expect(res.summary.runsCompleted).toBe(1);

      const snap = snapshotHubLoop(state);
      expect(snap.phase).toBe('hub');
      expect(snap.location).toBe('outpost_04');
      expect(snap.spawnZone).toBe('gate');
      expect(snap.carriedScrip).toBe(0);
      expect(snap.hubStorage.scrip).toBe(250);
      expect(snap.hubStorage.stashedItemIds).toEqual([501, 502]);
      expect(snap.hubStorage.contraband).toEqual([
        { id: 'unredacted_manifest', label: 'Unredacted Manifest', quantity: 2, scripValue: 45 },
        { id: 'sump_coil_relay', label: 'sump_coil_relay', quantity: 1, scripValue: 0 },
      ]);

      expect(snap.runsCompleted).toBe(1);
      expect(snap.bossDefeated).toBe(true);
      expect(snap.fastestExtractionTicks).toBe(900);
      expect(snap.unlockedWings).toBe(5);
      expect(snap.telemetryWall.bossDefeated).toBe(true);
      expect(snap.telemetryWall.wingsCleared).toBe(5);
      expect(snap.telemetryWall.raresNeutralized).toBe(2);
      expect(snap.telemetryWall.fastestExtractionTicks).toBe(900);

      // Debrief beacons triggered for Outpost-04 operators
      const debriefSnap = snapshotDebriefBeacons(state.debriefs);
      expect(debriefSnap.anyActive).toBe(true);
      expect(debriefSnap.operators.pell.hasUnread).toBe(true);
      expect(debriefSnap.operators.solis.hasUnread).toBe(true);
      expect(debriefSnap.operators.kroll.hasUnread).toBe(true);

      // Vendor stock refreshes with higher level and higher tier items
      expect(snap.vendor.restockLevel).toBeGreaterThan(initialVendorLevel);
      expect(snap.vendor.maxTier).toBeGreaterThanOrEqual(3);
      expect(snap.vendor.merchantItemIds).not.toEqual(initialVendorIds);
      expect(state.vendorStock.merchant.every((e) => e.item.level === snap.vendor.restockLevel)).toBe(true);

      // Act I Ink narrative state registers Sector 01 completion
      expect(snap.narrative.sector01Completed).toBe(true);
      expect(snap.narrative.bossDefeated).toBe(true);
      expect(snap.narrative.completedRuns).toBe(1);
      expect(snap.narrative.storyNode).toBe('act1.sector01_extracted');
      expect(snap.narrative.inkFlags.sector_01_completed).toBe(true);
      expect(snap.narrative.inkFlags.sector_01_boss_defeated).toBe(true);
      expect(snap.narrative.inkFlags.outpost_debrief_pending).toBe(true);
    });
  });

  describe('Scenario: Player death applies scrip penalty and returns to Outpost-04', () => {
    it('reduces carried scrip by 20%, increments deaths, clears residual ailments, sets death-countermeasure flag, resets sector progress, and keeps vendor stock intact', () => {
      const state = createHubLoop({ seed: 202, initialHubScrip: 50 });
      const vendorSnapshotBefore = structuredClone(state.vendorStock);

      expect(deployToSector01(state).ok).toBe(true);
      expect(advanceSectorWing(state).ok).toBe(true); // Wing 2
      expect(advanceSectorWing(state).ok).toBe(true); // Wing 3

      const unbankedItem = makeTestItem(202, 701, 2, 1);
      collectRunHaul(state, {
        scrip: 103,
        items: [unbankedItem],
        contraband: ['unbanked_reel'],
      });
      applyRunAilment(state, 'burn', 45);
      applyRunAilment(state, 'poison', 30);
      applyRunAilment(state, 'shock', 15);

      // Non-lethal damage keeps run deployed
      const hit1 = applyPlayerDamage(state, 40);
      expect(hit1).toEqual({ ok: true, playerHp: 60, isDead: false });
      expect(state.phase).toBe('deployed');

      // Lethal damage reaches 0 HP -> 'dead'
      const hit2 = applyPlayerDamage(state, 80);
      expect(hit2).toEqual({ ok: true, playerHp: 0, isDead: true });
      expect(state.phase).toBe('dead');

      const returned = returnToHub(state);
      expect(returned.ok).toBe(true);
      if (!returned.ok) return;

      expect(returned.fromPhase).toBe('dead');
      expect(returned.spawnZone).toBe('med_bay');
      expect(returned.deathSummary).toEqual({
        runNumber: 1,
        wingAtDeath: 3,
        scripBefore: 103,
        scripPenalty: 20,
        scripAfter: 83,
        deaths: 1,
        ailmentsCleared: ['burn', 'poison', 'shock'],
        countermeasureTriggered: true,
      });

      const snap = snapshotHubLoop(state);
      expect(snap.phase).toBe('hub');
      expect(snap.location).toBe('outpost_04');
      expect(snap.spawnZone).toBe('med_bay');
      expect(snap.carriedScrip).toBe(83);
      expect(snap.deaths).toBe(1);
      expect(snap.deathCountermeasureTriggered).toBe(true);
      expect(snap.staging.countermeasureHighlight).toBe(true);
      expect(snap.ailments).toEqual({ burn: 0, poison: 0, shock: 0 });
      expect(snap.playerHp).toBe(HUB_LOOP_CONSTANTS.defaultPlayerMaxHp);
      expect(snap.activeRun).toBeNull();
      expect(snap.runsCompleted).toBe(0);
      expect(snap.bossDefeated).toBe(false);

      // Banked hub storage and vendor stock remain completely intact
      expect(snap.hubStorage.scrip).toBe(50);
      expect(snap.hubStorage.stashedItemIds).toEqual([]);
      expect(snap.hubStorage.contraband).toEqual([]);
      expect(state.vendorStock).toEqual(vendorSnapshotBefore);
      expect(snap.narrative.inkFlags.death_countermeasure_active).toBe(true);
    });

    it('supports one-step resolvePlayerDeath helper from deployed state', () => {
      const state = createHubLoop({ seed: 303 });
      deployToSector01(state);
      collectRunHaul(state, { scrip: 200 });
      applyRunAilment(state, 'poison', 25);

      const res = resolvePlayerDeath(state);
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.summary.scripBefore).toBe(200);
      expect(res.summary.scripPenalty).toBe(40);
      expect(res.summary.scripAfter).toBe(160);
      expect(state.phase).toBe('hub');
      expect(state.spawnZone).toBe('med_bay');
      expect(state.ailments).toEqual({ burn: 0, poison: 0, shock: 0 });
    });
  });

  describe('edge cases', () => {
    it('handles 0 scrip and negative/small scrip safely on death without ever going negative', () => {
      expect(computeDeathScripPenalty(0)).toEqual({ scripBefore: 0, scripPenalty: 0, scripAfter: 0 });
      expect(computeDeathScripPenalty(-50)).toEqual({ scripBefore: 0, scripPenalty: 0, scripAfter: 0 });
      expect(computeDeathScripPenalty(4)).toEqual({ scripBefore: 4, scripPenalty: 0, scripAfter: 4 });

      const state = createHubLoop({ seed: 404 });
      deployToSector01(state);
      expect(triggerPlayerDeath(state).ok).toBe(true);
      const ret = returnToHub(state);
      expect(ret.ok).toBe(true);
      if (!ret.ok) return;

      expect(ret.deathSummary?.scripBefore).toBe(0);
      expect(ret.deathSummary?.scripPenalty).toBe(0);
      expect(ret.deathSummary?.scripAfter).toBe(0);
      expect(state.carriedScrip).toBe(0);
      expect(state.deaths).toBe(1);
    });

    it('supports repeated extractions: accumulates haul, stacks contraband, keeps minimum fastestExtractionTicks, and handles stash overflow', () => {
      const state = createHubLoop({ seed: 505 });

      // Run 1: slower extraction (600 ticks)
      deployToSector01(state);
      while ((state.activeRun?.currentWing ?? 5) < 5) advanceSectorWing(state);
      stepHubLoop(state, 600);
      collectRunHaul(state, {
        scrip: 120,
        items: [makeTestItem(1, 1001, 2, 1)],
        contraband: [{ id: 'black_reel', label: 'Black Reel', quantity: 2, scripValue: 30 }],
      });
      defeatSector01Boss(state);
      reachBossVaultExit(state);
      expect(extractFromSector01(state, { returnToHub: true }).ok).toBe(true);

      expect(state.runsCompleted).toBe(1);
      expect(state.fastestExtractionTicks).toBe(600);
      expect(state.hubStorage.scrip).toBe(120);

      // Run 2: faster extraction (360 ticks), stacks contraband and adds another item
      deployToSector01(state);
      while ((state.activeRun?.currentWing ?? 5) < 5) advanceSectorWing(state);
      stepHubLoop(state, 360);
      collectRunHaul(state, {
        scrip: 80,
        items: [makeTestItem(2, 1002, 3, 2)],
        contraband: [{ id: 'black_reel', label: 'Black Reel', quantity: 3, scripValue: 35 }],
      });
      defeatSector01Boss(state);
      reachBossVaultExit(state);
      expect(extractFromSector01(state, { returnToHub: true }).ok).toBe(true);

      expect(state.runsCompleted).toBe(2);
      expect(state.fastestExtractionTicks).toBe(360);
      expect(state.hubStorage.scrip).toBe(200);
      expect(state.hubStorage.contraband).toEqual([
        { id: 'black_reel', label: 'Black Reel', quantity: 5, scripValue: 35 },
      ]);

      // Run 3: slower extraction (900 ticks) must NOT overwrite faster 360 record
      deployToSector01(state);
      while ((state.activeRun?.currentWing ?? 5) < 5) advanceSectorWing(state);
      stepHubLoop(state, 900);
      // Fill remaining stash slots with overflow test items to verify zero item loss on full 120-slot stash
      const bulkItems: Item[] = [];
      for (let i = 0; i < 120; i++) {
        bulkItems.push(makeTestItem(10 + i, 2000 + i, 1, 1));
      }
      collectRunHaul(state, { items: bulkItems });
      defeatSector01Boss(state);
      reachBossVaultExit(state);
      const r3 = extractFromSector01(state, { returnToHub: true });
      expect(r3.ok).toBe(true);
      if (r3.ok) {
        expect(r3.summary.fastestExtractionTicks).toBe(360);
        expect(r3.summary.stashedItemIds.length).toBe(118);
        expect(r3.summary.overflowItemIds.length).toBe(2);
      }
      expect(state.runsCompleted).toBe(3);
      expect(state.fastestExtractionTicks).toBe(360);
      expect(state.hubStorage.overflowItems).toHaveLength(2);
    });
  });

  describe('determinism', () => {
    it('produces identical snapshots across two runs with identical seed and command sequence', () => {
      const executeSequence = (seed: number) => {
        const loop = createHubLoop({ seed });

        // Run 1: Death in Wing 2
        deployToSector01(loop);
        stepHubLoop(loop, 95);
        collectRunHaul(loop, { scrip: 77, items: [makeTestItem(seed, 801, 2, 1)] });
        advanceSectorWing(loop);
        applyRunAilment(loop, 'burn', 20);
        applyPlayerDamage(loop, 100);
        returnToHub(loop);

        // Run 2: Full Wing 1..5 clear & extraction
        deployToSector01(loop);
        stepHubLoop(loop, 50);
        advanceSectorWing(loop);
        stepHubLoop(loop, 60);
        advanceSectorWing(loop);
        stepHubLoop(loop, 70);
        advanceSectorWing(loop);
        stepHubLoop(loop, 80);
        advanceSectorWing(loop);
        stepHubLoop(loop, 90);
        collectRunHaul(loop, {
          scrip: 210,
          items: [makeTestItem(seed + 1, 802, 3, 2)],
          contraband: ['relay_core'],
          raresNeutralized: 2,
        });
        defeatSector01Boss(loop);
        reachBossVaultExit(loop);
        extractFromSector01(loop, { returnToHub: true });

        return snapshotHubLoop(loop);
      };

      const snapA = executeSequence(999);
      const snapB = executeSequence(999);
      expect(snapA).toEqual(snapB);
    });
  });
});
