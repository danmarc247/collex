import { describe, expect, it } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { addItem, equip, generateItem, TIER_NAMES } from '../../../src/sim/items';
import { createRng } from '../../../src/sim/rng';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import {
  advancePrologueEvent,
  deployPrologueZone0,
  deploySector1Zone,
  getPrologueState,
  getSector1Progress,
  spawnPrologueGuaranteedWhiteDrop,
} from '../../../src/sim/systems/flow';
import type { SimInternal } from '../../../src/sim/systems/internal';
import { CURRENCY_VACUUM_RADIUS, spawnDrops } from '../../../src/sim/systems/loot';
import {
  advancePrologue,
  createPrologueState,
  getPrologueHudPrompt,
  isZone1UnlockedByPrologue,
  PROLOGUE_CORRIDOR_SPEC,
  PROLOGUE_DASH_REQUIRED_COUNT,
  PROLOGUE_MOVE_THRESHOLD_METERS,
  PROLOGUE_STEPS,
  PROLOGUE_TARGET_HOSTILES,
  type PrologueEvent,
  type PrologueState,
} from '../../../src/sim/systems/prologueOnboarding';
import { isZoneUnlocked } from '../../../src/sim/systems/sectorProgress';
import { Drop, Enemy, Health, Inventory, Position, Run } from '../../../src/sim/traits';
import { PICKUP } from '../../../src/sim/tuning';

const BANNED_NON_SCIFI_OR_FILM_TERMS =
  /\b(magic|spell|mana|sword|shield|knight|dragon|dungeon|potion|rune|quest|wizard|movie|film|director|greenroom|gaffer|audience|actor|cast|rehearsal|script|soundstage|clapper|backstage|cinema)\b/i;

function advanceToStep(
  target: 'dash' | 'combat' | 'pickup_and_equip' | 'enter_hub' | 'complete',
): PrologueState {
  let state = createPrologueState();
  state = advancePrologue(state, { type: 'move', distanceMeters: PROLOGUE_MOVE_THRESHOLD_METERS });
  if (target === 'dash') return state;
  state = advancePrologue(state, { type: 'dash' });
  if (target === 'combat') return state;
  for (let i = 0; i < PROLOGUE_TARGET_HOSTILES; i++) {
    state = advancePrologue(state, { type: 'defeat_hostile' });
  }
  if (target === 'pickup_and_equip') return state;
  state = advancePrologue(state, { type: 'pickup_item' });
  state = advancePrologue(state, { type: 'equip_item' });
  if (target === 'enter_hub') return state;
  state = advancePrologue(state, { type: 'enter_hub' });
  return state;
}

describe('Tutorial Interactions — Unit & Sim Integration', () => {
  describe('Beat 1: Movement interaction', () => {
    it('stays on move when idle or below the 4.0 m distance threshold and ignores invalid distances', () => {
      let state = createPrologueState();
      expect(state.step).toBe('move');
      expect(state.distanceMovedMeters).toBe(0);
      expect(getPrologueHudPrompt(state).step).toBe('move');
      expect(getPrologueHudPrompt(state).gateOpen).toBe(false);

      // Idle (0 m), negative, and non-finite distances are zero-alloc no-ops
      expect(advancePrologue(state, { type: 'move', distanceMeters: 0 })).toBe(state);
      expect(advancePrologue(state, { type: 'move', distanceMeters: -2.5 })).toBe(state);
      expect(advancePrologue(state, { type: 'move', distanceMeters: Number.NaN })).toBe(state);
      expect(advancePrologue(state, { type: 'move', distanceMeters: Number.POSITIVE_INFINITY })).toBe(state);

      // Incremental distances below threshold stay in 'move'
      state = advancePrologue(state, { type: 'move', distanceMeters: 1.25 });
      expect(state.step).toBe('move');
      expect(state.distanceMovedMeters).toBe(1.25);

      // Non-increasing distance is a no-op
      expect(advancePrologue(state, { type: 'move', distanceMeters: 1.0 })).toBe(state);
      expect(advancePrologue(state, { type: 'move', distanceMeters: 1.25 })).toBe(state);

      state = advancePrologue(state, { type: 'move', distanceMeters: 3.99 });
      expect(state.step).toBe('move');
      expect(state.distanceMovedMeters).toBe(3.99);

      // Reaching or exceeding 4.0 m advances to 'dash' and clamps distanceMovedMeters to 4.0
      state = advancePrologue(state, { type: 'move', distanceMeters: 5.5 });
      expect(state.step).toBe('dash');
      expect(state.distanceMovedMeters).toBe(PROLOGUE_MOVE_THRESHOLD_METERS);
      expect(getPrologueHudPrompt(state).step).toBe('dash');
      expect(getPrologueHudPrompt(state).gateOpen).toBe(false);
    });

    it('advances Beat 1 from live simulation player locomotion without advancing while idle', () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        let prologue = createPrologueState();
        const startPos = { ...(sim.world.queryFirst(Position)?.get(Position) ?? { x: 0, z: 0 }) };
        let accumulatedMeters = 0;
        let prev = { ...startPos };

        // Idle steps: player stays still -> remains on Beat 1 ('move')
        for (let i = 0; i < 15; i++) {
          step(sim, noActions());
          const cur = sim.world.queryFirst(Position)?.get(Position) ?? prev;
          accumulatedMeters += Math.hypot(cur.x - prev.x, cur.z - prev.z);
          prev = { x: cur.x, z: cur.z };
          prologue = advancePrologue(prologue, { type: 'move', distanceMeters: accumulatedMeters });
        }
        expect(accumulatedMeters).toBe(0);
        expect(prologue.step).toBe('move');

        // Active directional movement in sim accumulates distance until >= 4.0 m
        for (let i = 0; i < 120 && prologue.step === 'move'; i++) {
          step(sim, { ...noActions(), moveX: 1, moveZ: 0 });
          const cur = sim.world.queryFirst(Position)?.get(Position) ?? prev;
          accumulatedMeters += Math.hypot(cur.x - prev.x, cur.z - prev.z);
          prev = { x: cur.x, z: cur.z };
          prologue = advancePrologue(prologue, { type: 'move', distanceMeters: accumulatedMeters });
        }

        expect(accumulatedMeters).toBeGreaterThanOrEqual(PROLOGUE_MOVE_THRESHOLD_METERS);
        expect(prologue.step).toBe('dash');
        expect(prologue.distanceMovedMeters).toBe(PROLOGUE_MOVE_THRESHOLD_METERS);
      } finally {
        destroySim(sim);
      }
    });
  });

  describe('Beat 2: Dash / evade interaction', () => {
    it('enforces strict ordering (ignores dash during move) and advances to combat on dash', () => {
      const duringMove = createPrologueState();
      expect(advancePrologue(duringMove, { type: 'dash' })).toBe(duringMove);
      expect(duringMove.dashesTriggered).toBe(0);

      const atDash = advanceToStep('dash');
      expect(atDash.step).toBe('dash');

      // Invalid / non-positive counts are no-ops
      expect(advancePrologue(atDash, { type: 'dash', count: 0 })).toBe(atDash);
      expect(advancePrologue(atDash, { type: 'dash', count: -1 })).toBe(atDash);
      expect(advancePrologue(atDash, { type: 'dash', count: Number.NaN })).toBe(atDash);

      const atCombat = advancePrologue(atDash, { type: 'dash' });
      expect(atCombat.step).toBe('combat');
      expect(atCombat.dashesTriggered).toBe(PROLOGUE_DASH_REQUIRED_COUNT);
      expect(getPrologueHudPrompt(atCombat).step).toBe('combat');

      // Extra dashes after advancing are no-ops
      expect(advancePrologue(atCombat, { type: 'dash' })).toBe(atCombat);
    });

    it('advances Beat 2 when live sim emits a dodge event', () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        let prologue = advanceToStep('dash');
        let dodgeObserved = false;

        step(sim, { ...noActions(), moveX: 1, moveZ: 0, dodge: true });
        for (const ev of sim.events) {
          if (ev.type === 'dodge') {
            dodgeObserved = true;
            prologue = advancePrologue(prologue, { type: 'dash' });
          }
        }

        expect(dodgeObserved).toBe(true);
        expect(prologue.step).toBe('combat');
        expect(prologue.dashesTriggered).toBe(1);
      } finally {
        destroySim(sim);
      }
    });
  });

  describe('Beat 3: Combat interaction (3 trivial Lv 1 hostiles)', () => {
    it('stays on combat for partial kills (1 and 2) and advances to pickup_and_equip on 3rd kill', () => {
      expect(PROLOGUE_CORRIDOR_SPEC.hostileSpawns).toHaveLength(PROLOGUE_TARGET_HOSTILES);
      for (const hostile of PROLOGUE_CORRIDOR_SPEC.hostileSpawns) {
        expect(hostile.level).toBe(1);
        expect(hostile.affixCount).toBe(0);
      }

      // Out-of-order kills before Beat 3 are ignored
      expect(advancePrologue(createPrologueState(), { type: 'defeat_hostile' })).toBe(createPrologueState());
      const atDash = advanceToStep('dash');
      expect(advancePrologue(atDash, { type: 'defeat_hostile' })).toBe(atDash);

      let state = advanceToStep('combat');
      expect(state.step).toBe('combat');
      expect(state.hostilesDefeated).toBe(0);
      expect(state.sampleItemSpawned).toBe(false);

      // Invalid kill counts are no-ops
      expect(advancePrologue(state, { type: 'defeat_hostile', count: 0 })).toBe(state);
      expect(advancePrologue(state, { type: 'defeat_hostile', count: -2 })).toBe(state);
      expect(advancePrologue(state, { type: 'defeat_hostile', count: Number.NaN })).toBe(state);

      // Kill 1 of 3
      state = advancePrologue(state, { type: 'defeat_hostile' });
      expect(state.step).toBe('combat');
      expect(state.hostilesDefeated).toBe(1);
      expect(state.sampleItemSpawned).toBe(false);
      expect(state.outpostGateOpen).toBe(false);

      // Kill 2 of 3
      state = advancePrologue(state, { type: 'defeat_hostile' });
      expect(state.step).toBe('combat');
      expect(state.hostilesDefeated).toBe(2);
      expect(state.sampleItemSpawned).toBe(false);
      expect(state.outpostGateOpen).toBe(false);

      // Kill 3 of 3 -> spawns guaranteed drop and advances to Beat 4
      state = advancePrologue(state, { type: 'defeat_hostile' });
      expect(state.step).toBe('pickup_and_equip');
      expect(state.hostilesDefeated).toBe(PROLOGUE_TARGET_HOSTILES);
      expect(state.sampleItemSpawned).toBe(true);
      expect(state.sampleItemPickedUp).toBe(false);
      expect(state.outpostGateOpen).toBe(false);
      expect(getPrologueHudPrompt(state).objective).toMatch(/Pick up/i);
    });

    it('clamps multi-kill overshoot cleanly to 3 hostiles and spawns the sample item', () => {
      const atCombat = advanceToStep('combat');
      const cleared = advancePrologue(atCombat, { type: 'defeat_hostile', count: 5 });
      expect(cleared.step).toBe('pickup_and_equip');
      expect(cleared.hostilesDefeated).toBe(PROLOGUE_TARGET_HOSTILES);
      expect(cleared.sampleItemSpawned).toBe(true);
    });
  });

  describe('Beat 4: Guaranteed T1 Common 0-affix gear drop, manual pickup vs currency auto-vacuum, and equip', () => {
    it('guarantees a T1 Common 0-affix gear drop, auto-vacuums currency only, and requires manual pickup + equip', () => {
      const spec = PROLOGUE_CORRIDOR_SPEC.guaranteedDrop;
      expect(spec.tier).toBe(1);
      expect(spec.rarity).toBe('Common');
      expect(spec.affixCount).toBe(0);
      expect(spec.level).toBe(1);
      expect(spec.slot).toBe('weapon');

      const sim = createSim({ seed: 19, scene: 'tenement' });
      try {
        const simInternal = sim as SimInternal;
        const inv = sim.world.get(Inventory);
        const playerPos = sim.world.queryFirst(Position)?.get(Position);
        expect(inv).toBeDefined();
        expect(playerPos).toBeDefined();
        if (!inv || !playerPos) return;

        // Generate an actual T1 Common weapon via the live item generator and verify 0 affixes
        const sampleItem = generateItem(createRng(19), inv, {
          tier: spec.tier,
          level: spec.level,
          kind: spec.slot,
          weaponClass: 'baton',
        });
        expect(sampleItem.tier).toBe(1);
        expect(TIER_NAMES[sampleItem.tier]).toBe('Common');
        expect(sampleItem.affixes).toHaveLength(0);
        expect(sampleItem.kind).toBe('weapon');

        const initialScrip = inv.currencies.scrip;
        const initialBagCount = inv.items.length;

        // Spawn both the T1 Common gear drop and a currency drop right next to K-04
        const [gearDrop, currencyDrop] = spawnDrops(simInternal, playerPos.x, playerPos.z, [
          { what: 'item', amount: 1, tier: 1, item: sampleItem },
          { what: 'scrip', amount: 15, tier: 1, item: null },
        ]);
        expect(gearDrop).toBeDefined();
        expect(currencyDrop).toBeDefined();
        expect(CURRENCY_VACUUM_RADIUS).toBeGreaterThan(0);

        // Step past PICKUP.minAge so pickupStep processes nearby drops
        for (let i = 0; i < PICKUP.minAge + 5; i++) {
          step(sim, noActions());
        }

        // Currency MUST auto-vacuum; T1 Common gear drop MUST remain on the ground (strictly manual pickup)
        expect(inv.currencies.scrip).toBe(initialScrip + 15);
        if (!currencyDrop || !gearDrop) throw new Error('expected spawned drop entities');
        expect(sim.world.has(currencyDrop)).toBe(false);
        expect(sim.world.has(gearDrop)).toBe(true);
        expect(inv.items).toHaveLength(initialBagCount);

        // Prologue Beat 4: cannot equip before manual pickup
        let prologue = advanceToStep('pickup_and_equip');
        expect(advancePrologue(prologue, { type: 'equip_item' })).toBe(prologue);
        expect(getPrologueHudPrompt(prologue).objective).toMatch(/Pick up/i);

        // Perform manual gear pickup into inventory and destroy ground drop
        const droppedData = gearDrop?.get(Drop);
        expect(droppedData?.item?.id).toBe(sampleItem.id);
        expect(addItem(inv, sampleItem)).toBe(true);
        gearDrop?.destroy();

        prologue = advancePrologue(prologue, { type: 'pickup_item' });
        expect(prologue.step).toBe('pickup_and_equip');
        expect(prologue.sampleItemPickedUp).toBe(true);
        expect(prologue.sampleItemEquipped).toBe(false);
        expect(prologue.outpostGateOpen).toBe(false);
        expect(getPrologueHudPrompt(prologue).objective).toMatch(/Equip/i);

        // Duplicate pickup is a no-op
        expect(advancePrologue(prologue, { type: 'pickup_item' })).toBe(prologue);

        // Equip the picked-up T1 Common weapon and advance Beat 4 -> 'enter_hub'
        expect(equip(inv, sampleItem.id)).toBe(true);
        expect(inv.equipped.weapon?.id).toBe(sampleItem.id);
        expect(inv.equipped.weapon?.tier).toBe(1);
        expect(inv.equipped.weapon?.affixes).toHaveLength(0);

        prologue = advancePrologue(prologue, { type: 'equip_item' });
        expect(prologue.step).toBe('enter_hub');
        expect(prologue.sampleItemEquipped).toBe(true);
        expect(prologue.outpostGateOpen).toBe(true);
        expect(prologue.prologueCompleted).toBe(false);
        expect(getPrologueHudPrompt(prologue).gateOpen).toBe(true);
      } finally {
        destroySim(sim);
      }
    });
  });

  describe('Transition: Outpost-04 Hub entry, first Hub briefing, and Sector 1 Zone 1 unlock', () => {
    it('gates Zone 1 (corroded_noir) on both Outpost-04 entry and first Hub briefing, then deploys cleanly', () => {
      let prologue = advanceToStep('enter_hub');
      expect(prologue.outpostGateOpen).toBe(true);
      expect(prologue.prologueCompleted).toBe(false);
      expect(isZone1UnlockedByPrologue(prologue)).toBe(false);

      // Cannot complete hub briefing before entering Outpost-04
      expect(advancePrologue(prologue, { type: 'complete_hub_briefing' })).toBe(prologue);

      // Enter Outpost-04 Hub
      prologue = advancePrologue(prologue, { type: 'enter_hub' });
      expect(prologue.step).toBe('complete');
      expect(prologue.prologueCompleted).toBe(true);
      expect(prologue.firstHubBriefingComplete).toBe(false);
      expect(isZone1UnlockedByPrologue(prologue)).toBe(false);
      expect(getPrologueHudPrompt(prologue).objective).toMatch(/briefing/i);

      // Complete first Hub briefing -> unlocks Sector 1 Zone 1 ('corroded_noir')
      prologue = advancePrologue(prologue, { type: 'complete_hub_briefing' });
      expect(prologue.firstHubBriefingComplete).toBe(true);
      expect(isZone1UnlockedByPrologue(prologue)).toBe(true);
      expect(getPrologueHudPrompt(prologue).objective).toMatch(/Corroded Noir/i);

      // Verify Sector 1 Zone 1 ('corroded_noir') deployment in Outpost-04 Hub sim
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        const progress = getSector1Progress(sim);
        expect(isZoneUnlocked(progress, 'corroded_noir')).toBe(true);

        const deploy = deploySector1Zone(sim, 'corroded_noir');
        expect(deploy.ok).toBe(true);
        expect(deploy.zoneId).toBe('corroded_noir');
        expect(deploy.currentFloor).toBe(1);
      } finally {
        destroySim(sim);
      }
    });
  });

  describe('Edge cases: Determinism, save/load round-trip, and skip/re-entry safety', () => {
    it('is 100% deterministic across identical seeds and action sequences', () => {
      const runTutorial = (seed: number) => {
        const sim = createSim({ seed, scene: 'hub' });
        try {
          let state = createPrologueState();
          const inv = sim.world.get(Inventory);
          if (!inv) throw new Error('missing Inventory trait');
          let prev = { ...(sim.world.queryFirst(Position)?.get(Position) ?? { x: 0, z: 0 }) };
          let dist = 0;

          for (let i = 0; i < 80; i++) {
            step(sim, { ...noActions(), moveX: 1, moveZ: 0.25 });
            const cur = sim.world.queryFirst(Position)?.get(Position) ?? prev;
            dist += Math.hypot(cur.x - prev.x, cur.z - prev.z);
            prev = { x: cur.x, z: cur.z };
            state = advancePrologue(state, { type: 'move', distanceMeters: dist });
          }

          step(sim, { ...noActions(), moveX: 1, dodge: true });
          if (sim.events.some((e) => e.type === 'dodge')) {
            state = advancePrologue(state, { type: 'dash' });
          }

          state = advancePrologue(state, { type: 'defeat_hostile', count: 3 });
          const item = generateItem(createRng(seed), inv, {
            tier: 1,
            level: 1,
            kind: 'weapon',
            weaponClass: 'baton',
          });
          addItem(inv, item);
          state = advancePrologue(state, { type: 'pickup_item' });
          equip(inv, item.id);
          state = advancePrologue(state, { type: 'equip_item' });
          state = advancePrologue(state, { type: 'enter_hub' });
          state = advancePrologue(state, { type: 'complete_hub_briefing' });

          return { state, item, summary: summarize(sim) };
        } finally {
          destroySim(sim);
        }
      };

      const runA = runTutorial(42);
      const runB = runTutorial(42);
      expect(runA).toEqual(runB);
      expect(isZone1UnlockedByPrologue(runA.state)).toBe(true);
    });

    it('preserves state cleanly across save/load round-trips mid-tutorial and post-tutorial', () => {
      // Mid-tutorial round-trip (at Beat 3 with 2/3 hostiles defeated)
      let midPrologue = advanceToStep('combat');
      midPrologue = advancePrologue(midPrologue, { type: 'defeat_hostile', count: 2 });
      expect(midPrologue.step).toBe('combat');
      expect(midPrologue.hostilesDefeated).toBe(2);

      const restoredMid = JSON.parse(JSON.stringify(midPrologue)) as PrologueState;
      expect(restoredMid).toEqual(midPrologue);

      // Resuming mid-tutorial state advances cleanly to completion
      let resumed = advancePrologue(restoredMid, { type: 'defeat_hostile' });
      expect(resumed.step).toBe('pickup_and_equip');
      expect(resumed.sampleItemSpawned).toBe(true);
      resumed = advancePrologue(resumed, { type: 'pickup_item' });
      resumed = advancePrologue(resumed, { type: 'equip_item' });
      resumed = advancePrologue(resumed, { type: 'enter_hub' });
      resumed = advancePrologue(resumed, { type: 'complete_hub_briefing' });
      expect(isZone1UnlockedByPrologue(resumed)).toBe(true);

      // Post-tutorial save/load round-trip with equipped T1 Common 0-affix weapon in live sim
      const simA = createSim({ seed: 7, scene: 'hub' });
      let savedJson: string;
      let equippedId = -1;
      try {
        const inv = simA.world.get(Inventory);
        if (!inv) throw new Error('missing Inventory trait');
        const item = generateItem(createRng(7), inv, {
          tier: 1,
          level: 1,
          kind: 'weapon',
          weaponClass: 'baton',
        });
        addItem(inv, item);
        equip(inv, item.id);
        equippedId = item.id;
        step(simA, noActions());
        savedJson = JSON.stringify(toSave(simA));
      } finally {
        destroySim(simA);
      }

      const parsed = parseSave(JSON.parse(savedJson));
      expect(parsed).not.toBeNull();
      if (!parsed) throw new Error('expected parsed save');
      const simB = createSim({ seed: 7, scene: 'hub', save: parsed });
      try {
        const restoredInv = simB.world.get(Inventory);
        if (!restoredInv) throw new Error('missing restored Inventory trait');
        expect(restoredInv.equipped.weapon?.id).toBe(equippedId);
        expect(restoredInv.equipped.weapon?.tier).toBe(1);
        expect(restoredInv.equipped.weapon?.affixes).toHaveLength(0);
      } finally {
        destroySim(simB);
      }

      const restoredPost = JSON.parse(JSON.stringify(resumed)) as PrologueState;
      expect(restoredPost.prologueCompleted).toBe(true);
      expect(restoredPost.firstHubBriefingComplete).toBe(true);
      expect(isZone1UnlockedByPrologue(restoredPost)).toBe(true);
    });

    it('handles skipPrologue and re-entry idempotently with zero allocations', () => {
      const skipped = createPrologueState({ skipPrologue: true });
      expect(skipped.step).toBe('complete');
      expect(skipped.outpostGateOpen).toBe(true);
      expect(skipped.prologueCompleted).toBe(true);
      expect(skipped.firstHubBriefingComplete).toBe(true);
      expect(isZone1UnlockedByPrologue(skipped)).toBe(true);

      const skippedPendingBriefing = createPrologueState({
        skipPrologue: true,
        firstHubBriefingComplete: false,
      });
      expect(skippedPendingBriefing.step).toBe('complete');
      expect(skippedPendingBriefing.prologueCompleted).toBe(true);
      expect(isZone1UnlockedByPrologue(skippedPendingBriefing)).toBe(false);
      const afterBriefing = advancePrologue(skippedPendingBriefing, { type: 'complete_hub_briefing' });
      expect(isZone1UnlockedByPrologue(afterBriefing)).toBe(true);

      // Re-sending every event on a completed/skipped state is a strict zero-alloc no-op
      const allEvents: readonly PrologueEvent[] = [
        { type: 'move', distanceMeters: 10 },
        { type: 'dash' },
        { type: 'defeat_hostile' },
        { type: 'pickup_item' },
        { type: 'equip_item' },
        { type: 'enter_hub' },
        { type: 'complete_hub_briefing' },
      ];
      for (const ev of allEvents) {
        expect(advancePrologue(skipped, ev)).toBe(skipped);
        expect(advancePrologue(afterBriefing, ev)).toBe(afterBriefing);
      }
    });
  });

  describe('Prologue Spec & Hard Sci-Fi HUD Prompts', () => {
    it('defines a minimal 28x14 corridor spec with 3 trivial Lv 1 spawns, 1 Common T1 0-affix drop, and Outpost-04 gate', () => {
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

    it('treats all out-of-order events on initial state as strict zero-alloc no-ops', () => {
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
    });

    it('provides 1-line hard sci-fi k04-internal HUD prompts with zero fantasy/film terms and zero allocations', () => {
      for (const stepName of PROLOGUE_STEPS) {
        const prompt = getPrologueHudPrompt({ ...createPrologueState(), step: stepName });
        expect(prompt.speaker).toBe('k04-internal');
        expect(prompt.line.length).toBeGreaterThan(10);
        expect(prompt.line).not.toContain('\n');
        expect(prompt.line).not.toMatch(BANNED_NON_SCIFI_OR_FILM_TERMS);
        expect(prompt.objective).not.toMatch(BANNED_NON_SCIFI_OR_FILM_TERMS);
        expect(getPrologueHudPrompt({ ...createPrologueState(), step: stepName })).toBe(prompt);
      }

      expect(getPrologueHudPrompt(createPrologueState()).gateOpen).toBe(false);
      expect(
        getPrologueHudPrompt(createPrologueState({ skipPrologue: true, firstHubBriefingComplete: true }))
          .gateOpen,
      ).toBe(true);
    });
  });

  describe('Zone 0 Live Sim Integration', () => {
    it('deployPrologueZone0 resets progressed run state to Lv 1 and loads the 45x16 corridor with 3 live Lv 1 non-elite enemies', () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        const existingRun = sim.world.get(Run);
        expect(existingRun).toBeDefined();
        if (!existingRun) return;

        // Mutate sim into a progressed state
        sim.world.set(Run, {
          ...existingRun,
          level: 11,
          xp: 500,
          kills: 40,
          friction: 30,
          sectorsCleared: 2,
        });

        deployPrologueZone0(sim);

        const resetRun = sim.world.get(Run);
        expect(resetRun).toBeDefined();
        if (!resetRun) return;
        expect(resetRun.level).toBe(1);
        expect(resetRun.xp).toBe(0);
        expect(resetRun.kills).toBe(0);
        expect(resetRun.friction).toBe(0);
        expect(resetRun.sectorsCleared).toBe(0);

        const prologue = getPrologueState(sim);
        expect(prologue.prologueCompleted).toBe(false);
        expect(prologue.step).toBe('move');

        expect(sim.level.w).toBe(45);
        expect(sim.level.h).toBe(16);

        const liveEnemies = [...sim.world.query(Enemy, Health)].filter((e) => {
          const h = e.get(Health);
          return h !== undefined && h.hp > 0;
        });
        expect(liveEnemies).toHaveLength(3);
        for (const enemyEntity of liveEnemies) {
          const enemy = enemyEntity.get(Enemy);
          expect(enemy?.level).toBe(1);
          expect(enemy?.elite).toBe(false);
        }
      } finally {
        destroySim(sim);
      }
    });

    it('spawnPrologueGuaranteedWhiteDrop spawns a T1 0-affix Lv 1 drop, increments inv.nextId, resists auto-vacuum, and collects via pickup_item command', () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        deployPrologueZone0(sim);
        const simInternal = sim as SimInternal;
        const inv = sim.world.get(Inventory);
        const playerPos = simInternal.player?.get(Position);
        expect(inv).toBeDefined();
        expect(playerPos).toBeDefined();
        if (!inv || !playerPos) return;

        const nextIdBefore = inv.nextId;
        const bagCountBefore = inv.items.length;
        const dropX = playerPos.x;
        const dropZ = playerPos.z;

        spawnPrologueGuaranteedWhiteDrop(sim, dropX, dropZ);

        expect(inv.nextId).toBe(nextIdBefore + 1);

        const drops = [...sim.world.query(Drop, Position)];
        expect(drops).toHaveLength(1);
        const dropEntity = drops[0];
        expect(dropEntity).toBeDefined();
        if (!dropEntity) return;

        const dropPos = dropEntity.get(Position);
        const dropData = dropEntity.get(Drop);
        expect(dropPos).toBeDefined();
        if (!dropPos) return;
        expect(Math.hypot(dropPos.x - dropX, dropPos.z - dropZ)).toBeLessThanOrEqual(PICKUP.scatter);
        expect(dropData?.what).toBe('item');
        expect(dropData?.tier).toBe(1);
        expect(dropData?.item?.tier).toBe(1);
        expect(dropData?.item?.affixes).toHaveLength(0);
        expect(dropData?.item?.level).toBe(1);
        const expectedItemId = dropData?.item?.id;
        expect(expectedItemId).toBe(nextIdBefore);

        // Walking nearby (stepping past PICKUP.minAge) must NOT auto-vacuum gear drops
        for (let i = 0; i < PICKUP.minAge + 5; i++) {
          step(sim, noActions());
        }
        expect(sim.world.has(dropEntity)).toBe(true);
        expect(inv.items).toHaveLength(bagCountBefore);

        // Explicit pickup_item command collects the drop into inventory cleanly
        step(sim, { ...noActions(), commands: [{ type: 'pickup_item' }] });
        expect(sim.world.has(dropEntity)).toBe(false);
        expect(inv.items).toHaveLength(bagCountBefore + 1);
        expect(inv.items.some((item) => item.id === expectedItemId)).toBe(true);
      } finally {
        destroySim(sim);
      }
    });

    it('transitions from Zone 0 East Exit Gate directly to Outpost-04 Hub (depth 0) and marks prologueCompleted instead of foundry', () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        deployPrologueZone0(sim);
        const simInternal = sim as SimInternal;

        // Advance prologue state through Beats 1–4 so the Outpost-04 gate is open and prologue is still active
        advancePrologueEvent(sim, { type: 'move', distanceMeters: PROLOGUE_MOVE_THRESHOLD_METERS });
        advancePrologueEvent(sim, { type: 'dash' });
        advancePrologueEvent(sim, { type: 'defeat_hostile', count: PROLOGUE_TARGET_HOSTILES });
        advancePrologueEvent(sim, { type: 'pickup_item' });
        advancePrologueEvent(sim, { type: 'equip_item' });
        expect(getPrologueState(sim).step).toBe('enter_hub');
        expect(getPrologueState(sim).prologueCompleted).toBe(false);

        // Open the East Exit Gate and position K-04 on the exit station
        const exitStation = sim.level.stations.find((s) => s.kind === 'exit');
        expect(exitStation).toBeDefined();
        if (!exitStation || !simInternal.player) return;

        const r = sim.world.get(Run);
        expect(r).toBeDefined();
        if (!r) return;
        expect(r.scene).toBe('tenement');
        sim.world.set(Run, { ...r, exitOpen: true });
        simInternal.player.set(Position, { x: exitStation.x, z: exitStation.z });

        // Interact with the open East Exit Gate -> exitTravel transitions to Outpost-04 Hub (depth 0)
        step(sim, { ...noActions(), interact: true });

        const afterRun = sim.world.get(Run);
        expect(afterRun?.scene).toBe('hub');
        expect(afterRun?.depth).toBe(0);
        expect(getPrologueState(sim).prologueCompleted).toBe(true);
        expect(getPrologueState(sim).step).toBe('complete');
      } finally {
        destroySim(sim);
      }
    });
  });
});
