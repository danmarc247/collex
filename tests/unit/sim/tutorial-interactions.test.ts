import { describe, expect, it } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createSim, destroySim } from '../../../src/sim/create';
import { addItem, equip, generateItem, TIER_NAMES } from '../../../src/sim/items';
import { createRng } from '../../../src/sim/rng';
import { parseSave, toSave } from '../../../src/sim/save';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { deploySector1Zone, getSector1Progress } from '../../../src/sim/systems/flow';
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
  PROLOGUE_TARGET_HOSTILES,
  type PrologueEvent,
  type PrologueState,
} from '../../../src/sim/systems/prologueOnboarding';
import { isZoneUnlocked } from '../../../src/sim/systems/sectorProgress';
import { Drop, Inventory, Position } from '../../../src/sim/traits';
import { PICKUP } from '../../../src/sim/tuning';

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
});
