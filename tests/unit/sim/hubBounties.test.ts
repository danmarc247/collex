import { describe, expect, it } from 'vitest';
import { rarityStatusFor, starterInventory } from '../../../src/sim/items';
import { INVENTORY_CAPACITY } from '../../../src/sim/items/types';
import { createRng } from '../../../src/sim/rng';
import { SECTOR1_ZONE_BOSS_SPECS } from '../../../src/sim/systems/bossChoreography';
import { rollEnemyAffixes, SECTOR1_BARRED_AFFIXES } from '../../../src/sim/systems/enemyAffixes';
import {
  buildSector1ThreatDossier,
  capBountyRewards,
  claimAllCompletedBounties,
  claimBountyReward,
  createHubBountiesState,
  generateShiftBounties,
  getWingDeploymentOptions,
  HubBountiesSchema,
  isValidSector1Wing,
  parseHubBountiesState,
  recordBountyProgress,
  refreshShiftBounties,
  SECTOR1_RARE_AFFIXES,
  SECTOR1_WINGS,
  SHIFT_BOUNTY_COUNT,
  selectActiveSector1RareAffixes,
  selectDeployWing,
  serializeHubBountiesState,
  unlockWingCheckpoint,
  validateWingDeployment,
} from '../../../src/sim/systems/hubBounties';
import { readModuleSource } from '../fixtures/moduleSource';

const BANNED_FILM_TERMS =
  /\b(movie|film|director|greenroom|gaffer|take|cut|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

describe('Sector 01 Dispatch & Bounty Board (src/sim/systems/hubBounties.ts)', () => {
  describe('Deterministic shift bounties', () => {
    it('generates exactly 3 distinct shift bounties seeded by (seed, runCount)', () => {
      const a = generateShiftBounties(7, 42);
      const b = generateShiftBounties(7, 42);
      const c = generateShiftBounties(7, 43);
      const d = generateShiftBounties(99, 42);

      expect(a).toHaveLength(SHIFT_BOUNTY_COUNT);
      expect(a).toEqual(b);
      expect(new Set(a.map((entry) => entry.kind)).size).toBe(SHIFT_BOUNTY_COUNT);
      expect(new Set(a.map((entry) => entry.id)).size).toBe(SHIFT_BOUNTY_COUNT);

      for (const bounty of a) {
        expect(bounty.status).toBe('active');
        expect(bounty.progress).toBe(0);
        expect(bounty.target).toBeGreaterThan(0);
        expect(bounty.rewardScrip).toBeGreaterThan(0);
        expect(bounty.rewardTier).toBeGreaterThanOrEqual(1);
        expect(bounty.rewardTier).toBeLessThanOrEqual(2);
        expect(bounty.rewardLevel).toBe(1);
        expect(bounty.title).not.toMatch(BANNED_FILM_TERMS);
        expect(bounty.description).not.toMatch(BANNED_FILM_TERMS);
      }

      // Different runCount or seed produces a distinct shift roster
      expect(a).not.toEqual(c);
      expect(a).not.toEqual(d);
    });

    it('scales rewardTier strictly within progressive rarity unlock ceiling', () => {
      const early = generateShiftBounties(11, 5, { level: 3 });
      for (const b of early) {
        expect(b.rewardTier).toBeLessThanOrEqual(2);
      }

      const mid = generateShiftBounties(11, 5, { level: 8 });
      expect(mid.some((b) => b.rewardTier === 3)).toBe(true);
      for (const b of mid) {
        expect(b.rewardTier).toBeLessThanOrEqual(3);
      }

      const explicit = generateShiftBounties(11, 5, { level: 15 });
      for (const b of explicit) {
        expect(b.rewardTier).toBeLessThanOrEqual(4);
      }
    });

    it('tracks progress, marks completed on target, and claims scrip + Tier-appropriate gear deterministically', () => {
      const state0 = createHubBountiesState(7, 42, { level: 4 });
      const targetBounty = state0.bounties[0];
      if (!targetBounty) throw new Error('expected first bounty');

      const invA = starterInventory(createRng(7));
      const invB = starterInventory(createRng(7));
      const startScrip = invA.currencies.scrip;
      const startItems = invA.items.length;

      // Claiming before completion fails cleanly
      const premature = claimBountyReward(state0, targetBounty.id, invA);
      expect(premature.ok).toBe(false);
      expect(premature.reason).toBe('not_completed');
      expect(invA.currencies.scrip).toBe(startScrip);

      // Zero / negative progress is a no-op
      const noop = recordBountyProgress(state0, targetBounty.kind, 0);
      expect(noop.state).toBe(state0);
      expect(noop.newlyCompletedIds).toEqual([]);

      // Partial progress
      const partial = recordBountyProgress(state0, targetBounty.kind, Math.max(0, targetBounty.target - 1));
      if (targetBounty.target > 1) {
        expect(partial.newlyCompletedIds).toEqual([]);
        expect(partial.state.bounties[0]?.status).toBe('active');
      }

      // Fulfill remaining progress (overshooting clamps to target)
      const done = recordBountyProgress(partial.state, targetBounty.kind, targetBounty.target + 50);
      expect(done.newlyCompletedIds).toContain(targetBounty.id);
      const completedBounty = done.state.bounties[0];
      expect(completedBounty?.progress).toBe(targetBounty.target);
      expect(completedBounty?.status).toBe('completed');

      // Further progress after completion does not re-trigger
      const extra = recordBountyProgress(done.state, targetBounty.kind, 5);
      expect(extra.newlyCompletedIds).toEqual([]);
      expect(extra.state).toBe(done.state);

      // Claim reward into invA and verify deterministic gear payout into invB
      const claimA = claimBountyReward(done.state, targetBounty.id, invA);
      const claimB = claimBountyReward(done.state, targetBounty.id, invB);

      expect(claimA.ok).toBe(true);
      expect(claimA.reason).toBe('claimed');
      expect(claimA.scripAwarded).toBe(targetBounty.rewardScrip);
      expect(claimA.itemAddedToBag).toBe(true);
      expect(claimA.item).not.toBeNull();
      expect(claimA.item?.tier).toBe(targetBounty.rewardTier);
      expect(claimA.item?.kind).toBe(targetBounty.rewardSlot);
      expect(claimA.item?.level).toBe(targetBounty.rewardLevel);
      expect(claimA.state.bounties[0]?.status).toBe('claimed');

      expect(invA.currencies.scrip).toBe(startScrip + targetBounty.rewardScrip);
      expect(invA.items.length).toBe(startItems + 1);
      expect(claimA.item).toEqual(claimB.item);

      // Double-claim is rejected safely
      const repeat = claimBountyReward(claimA.state, targetBounty.id, invA);
      expect(repeat.ok).toBe(false);
      expect(repeat.reason).toBe('already_claimed');
      expect(invA.currencies.scrip).toBe(startScrip + targetBounty.rewardScrip);

      // Unknown bounty id is rejected safely
      const missing = claimBountyReward(claimA.state, 'nonexistent', invA);
      expect(missing.ok).toBe(false);
      expect(missing.reason).toBe('not_found');
    });

    it('supports batch claiming all completed bounties and handles full bags safely', () => {
      let state = createHubBountiesState(19, 10, { level: 7 });
      for (const b of state.bounties) {
        state = recordBountyProgress(state, b.kind, b.target).state;
      }

      const inv = starterInventory(createRng(19));
      // Fill inventory bag to capacity so itemAddedToBag returns false while scrip still pays out
      while (inv.items.length < INVENTORY_CAPACITY) {
        inv.items.push({
          id: inv.nextId++,
          kind: 'prop',
          base: 'prop_brick',
          name: 'Brick',
          tier: 1,
          level: 1,
          weaponClass: null,
          stats: {},
          affixes: [],
          effects: [],
          sockets: null,
          calibration: 0,
          flavor: 'dead weight',
          value: 0,
        });
      }

      const startScrip = inv.currencies.scrip;
      const expectedScrip = state.bounties.reduce((sum, b) => sum + b.rewardScrip, 0);
      const batch = claimAllCompletedBounties(state, inv);

      expect(batch.claimedIds).toHaveLength(SHIFT_BOUNTY_COUNT);
      expect(batch.totalScripAwarded).toBe(expectedScrip);
      expect(batch.items).toHaveLength(SHIFT_BOUNTY_COUNT);
      expect(inv.currencies.scrip).toBe(startScrip + expectedScrip);
      expect(batch.state.bounties.every((b) => b.status === 'claimed')).toBe(true);
    });

    it('refreshes shift bounties while preserving unlocked wing checkpoints', () => {
      let state = createHubBountiesState(7, 0);
      state = unlockWingCheckpoint(state, 3);
      state = selectDeployWing(state, 3).state;

      const refreshed = refreshShiftBounties(state, 1, { level: 3 });
      expect(refreshed.runCount).toBe(1);
      expect(refreshed.highestUnlockedWing).toBe(3);
      expect(refreshed.selectedDeployWing).toBe(3);
      expect(refreshed.bounties).not.toEqual(state.bounties);
    });
  });

  describe('Zod persistence schema (HubBountiesSchema)', () => {
    it('round-trips valid HubBountiesState and rejects corrupted state', () => {
      let state = createHubBountiesState(42, 42);
      state = unlockWingCheckpoint(state, 2);
      state = selectDeployWing(state, 2).state;
      const first = state.bounties[0];
      if (!first) throw new Error('expected bounty');
      state = recordBountyProgress(state, first.kind, first.target).state;

      const json = serializeHubBountiesState(state);
      const parsed = parseHubBountiesState(JSON.parse(JSON.stringify(json)));
      expect(parsed).toEqual(state);
      expect(HubBountiesSchema.safeParse(parsed).success).toBe(true);

      // Invalid: selectedDeployWing > highestUnlockedWing
      expect(
        parseHubBountiesState({
          ...json,
          highestUnlockedWing: 1,
          selectedDeployWing: 2,
        }),
      ).toBeNull();

      // Invalid: active bounty with progress === target
      expect(
        parseHubBountiesState({
          ...json,
          bounties: state.bounties.map((b, i) =>
            i === 0 ? { ...b, status: 'active', progress: b.target } : b,
          ),
        }),
      ).toBeNull();

      // Invalid: duplicate bounty ids
      expect(
        parseHubBountiesState({
          ...json,
          bounties: [state.bounties[0], state.bounties[0]],
        }),
      ).toBeNull();

      // Invalid: wing out of 1..5 bounds
      expect(parseHubBountiesState({ ...json, highestUnlockedWing: 6 })).toBeNull();
    });
  });

  describe('Progressive Rarity Tier status & Sector 01 Threat Dossier', () => {
    it('First bounty board is Common', () => {
      for (const level of [1, 2]) {
        for (let seed = 0; seed < 200; seed++) {
          const state = createHubBountiesState(seed, seed % 7, { level });
          const dossier = buildSector1ThreatDossier(state, { level });
          expect(state.bounties.every((b) => b.rewardTier === 1)).toBe(true);
          expect(dossier.capstoneBoss.guaranteedRewardTier).toBe(1);
          // Bounties may still speak of Rare enemies; this is about items.
          const text = JSON.stringify(dossier.rarityStatus);
          expect(text).not.toMatch(/Uncommon|Rare\b|Epic|Legendary|Artifact|Tier [2-6]/i);
        }
      }
    });

    it('names the ceiling of the level and the level of the next rarity', () => {
      expect(rarityStatusFor(1).nextMilestone).toContain('Level 3');
      expect(rarityStatusFor(3)).toMatchObject({ unlockCeiling: 2, nextUnlockTier: 3 });
      expect(rarityStatusFor(3).nextMilestone).toBe('Reach Level 6 to unlock Rare items.');
      expect(rarityStatusFor(12)).toMatchObject({ unlockCeiling: 4, nextUnlockTier: 5 });
      expect(rarityStatusFor(25)).toMatchObject({ unlockCeiling: 6, nextUnlockTier: null });
    });

    it('lowers what an older saved board promised above the ceiling', () => {
      const old = createHubBountiesState(7, 0, { level: 18 });
      expect(old.bounties.some((b) => b.rewardTier > 2)).toBe(true);
      const capped = capBountyRewards(old, 3);
      expect(capped.bounties.every((b) => b.rewardTier <= 2)).toBe(true);
      expect(capBountyRewards(old, 18)).toEqual(old);
    });

    it('builds deterministic Sector 01 Threat Dossier with rare affixes, capstone boss warnings, and rarity ceiling', () => {
      const state = createHubBountiesState(7, 42);
      const dossierA = buildSector1ThreatDossier(state, { level: 3, sectorsCleared: 0 });
      const dossierB = buildSector1ThreatDossier(state, { level: 3, sectorsCleared: 0 });

      expect(dossierA).toEqual(dossierB);
      expect(dossierA.sectorId).toBe('corroded_noir');
      expect(dossierA.activeRareAffixes).toHaveLength(3);
      expect(dossierA.allRareAffixes).toHaveLength(SECTOR1_RARE_AFFIXES.length);
      expect(new Set(dossierA.activeRareAffixes.map((a) => a.id)).size).toBe(3);

      // The dossier describes the boss the player meets, not one the game does not have.
      const live = SECTOR1_ZONE_BOSS_SPECS.cyanotype_vault;
      expect(dossierA.capstoneBoss.title).toBe(live.bossName);
      expect(dossierA.capstoneBoss.phaseWarnings.map((w) => w.hpRange)).toEqual([
        '100% - 66% HP',
        '66% - 33% HP',
        '33% HP and below',
      ]);
      expect(JSON.stringify(dossierA.capstoneBoss)).not.toMatch(/VULC-9|1\.5x|parry|add wave/i);
      // The warnings name these attacks. If this changes, rewrite the texts in threats.data.ts.
      expect(live.phasePatterns).toEqual({
        1: ['ground_fissure', 'cleave_sweep'],
        2: ['ground_fissure', 'cleave_sweep', 'halo_charge'],
        3: ['ground_fissure', 'cleave_sweep', 'halo_charge', 'piercing_lance'],
      });
      expect(dossierA.capstoneBoss.phaseWarnings).toHaveLength(3);
      expect(dossierA.capstoneBoss.defeated).toBe(false);

      // Rarity ceiling & deployment snapshot
      expect(dossierA.rarityStatus.unlockCeiling).toBe(2);
      expect(dossierA.deployment.highestUnlockedWing).toBe(1);
      expect(dossierA.deployment.selectedDeployWing).toBe(1);
      expect(dossierA.deployment.options).toHaveLength(5);

      // Explicit active affixes override & defeated state
      const explicit = buildSector1ThreatDossier(state, {
        level: 6,
        activeAffixIds: ['thermal_slag', 'reactive_plating'],
        sector1BossDefeated: true,
        sectorsCleared: 1,
      });
      expect(explicit.activeRareAffixes.map((a) => a.id)).toEqual(['thermal_slag', 'reactive_plating']);
      expect(explicit.capstoneBoss.defeated).toBe(true);
      expect(explicit.rarityStatus.unlockCeiling).toBe(3);

      // The board names exactly the traits that enemies of Sector I roll, with their real numbers.
      const rolled = new Set(
        Array.from({ length: 3000 }, (_, enemyId) =>
          rollEnemyAffixes({
            seed: 7,
            enemyId,
            unitLevel: 14,
            category: 'common',
            barred: SECTOR1_BARRED_AFFIXES,
          }),
        ).flat(),
      );
      expect(SECTOR1_RARE_AFFIXES.map((a) => a.id).sort()).toEqual([...rolled].sort());
      const text = (id: string) => SECTOR1_RARE_AFFIXES.find((a) => a.id === id)?.summary;
      expect(text('thermal_slag')).toBe('+12% damage, +5% health. Its hits build up Burn.');
      expect(text('reactive_plating')).toBe('+22% health, -5% speed, +18 armor.');

      // selectActiveSector1RareAffixes clamps safely
      expect(selectActiveSector1RareAffixes(7, 42, 99)).toHaveLength(SECTOR1_RARE_AFFIXES.length);
    });
  });

  describe('Direct Wing checkpoint deployment validation (1..5)', () => {
    it('defaults deployment to Wing 1 and enables launching into unlocked checkpoints up to Wing 5', () => {
      const state0 = createHubBountiesState(7, 0);
      expect(state0.highestUnlockedWing).toBe(1);
      expect(state0.selectedDeployWing).toBe(1);

      const opts0 = getWingDeploymentOptions(state0);
      expect(opts0.map((o) => [o.wing, o.unlocked, o.selected])).toEqual([
        [1, true, true],
        [2, false, false],
        [3, false, false],
        [4, false, false],
        [5, false, false],
      ]);

      // Locked Wing 2 cannot be selected before checkpoint unlock
      const lockedAttempt = selectDeployWing(state0, 2);
      expect(lockedAttempt.ok).toBe(false);
      expect(lockedAttempt.reason).toBe('checkpoint_locked');
      expect(lockedAttempt.wing).toBe(1);

      // Unlock Wing 2 checkpoint -> Wing 2 can be selected directly
      const state1 = unlockWingCheckpoint(state0, 2);
      expect(state1.highestUnlockedWing).toBe(2);
      const deploy2 = selectDeployWing(state1, 2);
      expect(deploy2.ok).toBe(true);
      expect(deploy2.wing).toBe(2);
      expect(deploy2.state.selectedDeployWing).toBe(2);

      // Unlocking an earlier wing does not regress highestUnlockedWing
      expect(unlockWingCheckpoint(deploy2.state, 1)).toBe(deploy2.state);

      // Direct validation across 1..5 and out-of-range inputs
      expect(isValidSector1Wing(1)).toBe(true);
      expect(isValidSector1Wing(5)).toBe(true);
      expect(isValidSector1Wing(0)).toBe(false);
      expect(isValidSector1Wing(6)).toBe(false);
      expect(isValidSector1Wing(2.5)).toBe(false);

      expect(validateWingDeployment(2, 0)).toMatchObject({ ok: false, reason: 'invalid_wing' });
      expect(validateWingDeployment(2, 6)).toMatchObject({ ok: false, reason: 'invalid_wing' });
      expect(validateWingDeployment(2, 3)).toMatchObject({ ok: false, reason: 'checkpoint_locked' });
      expect(validateWingDeployment(5, 5)).toMatchObject({
        ok: true,
        resolvedWing: 5,
        wingSpec: SECTOR1_WINGS[4],
      });

      expect(() => unlockWingCheckpoint(state0, 0)).toThrow(RangeError);
      expect(() => unlockWingCheckpoint(state0, 6)).toThrow(RangeError);
    });
  });

  describe('Pure simulation boundaries', () => {
    it('contains zero Three.js, DOM, Math.random, Date.now, or banned film terminology', () => {
      const src = readModuleSource('src/sim/systems/hubBounties.ts');
      expect(src).not.toMatch(/from\s+['"]three/);
      expect(src).not.toMatch(/\b(window\.|document\.|HTMLElement|localStorage|sessionStorage)\b/);
      expect(src).not.toContain('Math.random');
      expect(src).not.toContain('Date.now');
      expect(src).not.toMatch(BANNED_FILM_TERMS);
    });
  });
});
