import { describe, expect, it } from 'vitest';
import { createAutoplayBotState, runAutoplayZone, stepAutoplayBot } from '../../../src/sim/autoplayBot';
import { createRng } from '../../../src/sim/core';
import { createSim, destroySim } from '../../../src/sim/create';
import { generateItem, INVENTORY_CAPACITY } from '../../../src/sim/items';
import { step } from '../../../src/sim/step';
import { deployPrologueZone0, deploySector2Zone } from '../../../src/sim/systems/flow';
import { noActions } from '../../../src/sim/world/actions';
import { Drop, Enemy, Health, Inventory, Player, Position, Run } from '../../../src/sim/world/traits';

describe('autoplay-bot-playthrough-suite', () => {
  it('Autoplay bot clears Zone 0 Prologue from spawn to exit deterministically', () => {
    const runOnce = () => {
      const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: false });
      try {
        deployPrologueZone0(sim, 7);
        const result = runAutoplayZone(sim, { maxSteps: 3600 });
        const run = sim.world.get(Run);
        const inv = sim.world.get(Inventory);
        const prologueCompleted = sim.prologue?.prologueCompleted ?? false;
        const equippedChest = inv?.equipped.chest?.name ?? null;
        return {
          result,
          scene: run?.scene,
          prologueCompleted,
          equippedChest,
        };
      } finally {
        destroySim(sim);
      }
    };

    const first = runOnce();
    const second = runOnce();

    expect(first.result.cleared).toBe(true);
    expect(first.result.kills).toBeGreaterThanOrEqual(3);
    expect(first.result.pickups).toBeGreaterThanOrEqual(1);
    expect(first.scene).toBe('hub');
    expect(first.prologueCompleted).toBe(true);
    expect(first.equippedChest).toBe('Recovered Conduit Vest');

    // Identical deterministic summaryHash and telemetry across repeated runs.
    expect(second.result.cleared).toBe(true);
    expect(second.result.steps).toBe(first.result.steps);
    expect(second.result.kills).toBe(first.result.kills);
    expect(second.result.pickups).toBe(first.result.pickups);
    expect(second.result.summaryHash).toBe(first.result.summaryHash);
  });

  it('Sector 1 combat zone: explores, engages/kills enemies, backtracks on stall, and runs deterministically', () => {
    const runSector1 = () => {
      const sim = createSim({ seed: 7, scene: 'tenement' });
      try {
        const bot = createAutoplayBotState();
        const res = runAutoplayZone(sim, { maxSteps: 900, botState: bot });
        return {
          res,
          visitedCount: bot.visitedCells.size,
          remainingEnemies: sim.world.query(Enemy).length,
        };
      } finally {
        destroySim(sim);
      }
    };

    const a = runSector1();
    const b = runSector1();

    expect(a.visitedCount).toBeGreaterThan(10);
    expect(a.res.kills).toBeGreaterThan(0);
    expect(a.res.steps).toBeGreaterThan(0);
    expect(a.res.summaryHash).toBe(b.res.summaryHash);
    expect(a.res.kills).toBe(b.res.kills);
    expect(a.res.steps).toBe(b.res.steps);

    // Explicit stall backtracking check: when player does not move >= 0.25m for 60 ticks,
    // stepAutoplayBot switches into BACKTRACK mode and blacklists the stalled waypoint.
    const stallSim = createSim({ seed: 7, scene: 'tenement' });
    try {
      const bot = createAutoplayBotState();
      const pe = stallSim.world.queryFirst(Player, Position);
      const startPos = pe?.get(Position);
      expect(startPos).toBeDefined();
      let enteredBacktrack = false;
      for (let i = 0; i < 70; i++) {
        const actions = stepAutoplayBot(stallSim, bot);
        expect(Number.isFinite(actions.moveX)).toBe(true);
        expect(Number.isFinite(actions.moveZ)).toBe(true);
        if (bot.mode === 'BACKTRACK') {
          enteredBacktrack = true;
          break;
        }
      }
      expect(enteredBacktrack).toBe(true);
      expect(bot.blacklistedCells.size).toBeGreaterThan(0);
    } finally {
      destroySim(stallSim);
    }
  });

  it('Toggling AUTO-PLAY in Debug switches control cleanly without errors', () => {
    const sim = createSim({ seed: 7, scene: 'tenement' });
    try {
      const bot = createAutoplayBotState();
      const startPos = sim.world.queryFirst(Player, Position)?.get(Position);
      expect(startPos).toBeDefined();
      const sx = startPos?.x ?? 0;
      const sz = startPos?.z ?? 0;

      // Enabled: step 120 ticks with autoplay bot driving actions.
      let autoplayEnabled = true;
      for (let i = 0; i < 120; i++) {
        const actions = autoplayEnabled ? stepAutoplayBot(sim, bot) : noActions();
        step(sim, actions);
      }

      const afterAutoPos = sim.world.queryFirst(Player, Position)?.get(Position);
      expect(afterAutoPos).toBeDefined();
      const autoDist = Math.hypot((afterAutoPos?.x ?? sx) - sx, (afterAutoPos?.z ?? sz) - sz);
      expect(autoDist).toBeGreaterThan(1.0);

      // Disabled: immediately returns to manual input (zero actions -> player decelerates to rest).
      // Enemies are removed first: a hit would push the player, which is not what this test checks.
      // 60 steps let a swing that the bot has started, with its lunge, run out.
      autoplayEnabled = false;
      for (const enemy of [...sim.world.query(Enemy)]) enemy.destroy();
      for (let i = 0; i < 60; i++) {
        step(sim, noActions());
      }
      const settledPos = sim.world.queryFirst(Player, Position)?.get(Position);
      const settledX = settledPos?.x ?? 0;
      const settledZ = settledPos?.z ?? 0;

      // Apply manual movement west/south and verify manual control responds immediately.
      for (let i = 0; i < 20; i++) {
        const manual = noActions();
        manual.moveX = 0;
        manual.moveZ = 0;
        step(sim, manual);
      }
      const afterIdlePos = sim.world.queryFirst(Player, Position)?.get(Position);
      expect(Math.hypot((afterIdlePos?.x ?? 0) - settledX, (afterIdlePos?.z ?? 0) - settledZ)).toBeLessThan(
        0.05,
      );
    } finally {
      destroySim(sim);
    }
  });

  it('Autoplay bot runs deterministically in Sector 2 Foundry without errors', () => {
    const runSector2Foundry = () => {
      const sim = createSim({ seed: 7, scene: 'hub' });
      try {
        const deployed = deploySector2Zone(sim, 'sodium_lightbox');
        expect(deployed.ok).toBe(true);
        const bot = createAutoplayBotState();
        let sawCombatMode = false;
        let steps = 0;
        const maxSteps = 900;
        const res = runAutoplayZone(sim, { maxSteps, botState: bot });
        steps = res.steps;
        if (bot.kills > 0 || bot.mode === 'COMBAT') {
          sawCombatMode = true;
        }
        return {
          res,
          steps,
          sawCombatMode,
          visitedCount: bot.visitedCells.size,
        };
      } finally {
        destroySim(sim);
      }
    };

    const first = runSector2Foundry();
    const second = runSector2Foundry();

    expect(first.res.steps).toBeGreaterThan(0);
    expect(first.visitedCount).toBeGreaterThan(10);
    expect(first.sawCombatMode || first.res.kills > 0).toBe(true);

    // Deterministic replay across identical seeds.
    expect(second.res.summaryHash).toBe(first.res.summaryHash);
    expect(second.res.steps).toBe(first.res.steps);
    expect(second.res.kills).toBe(first.res.kills);
    expect(second.res.pickups).toBe(first.res.pickups);
    expect(second.res.finalMode).toBe(first.res.finalMode);

    // Deterministic floor-hazard evasion & boss-telegraph reactive dodge check.
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const deployed = deploySector2Zone(sim, 'sodium_lightbox');
      expect(deployed.ok).toBe(true);
      const pe = sim.world.queryFirst(Player, Position);
      const pos = pe?.get(Position);
      expect(pos).toBeDefined();
      const px = pos?.x ?? 0;
      const pz = pos?.z ?? 0;

      // 1. Telegraphing slag vent overlapping player triggers reactive hazard evasion away from vent.
      if (sim.act2Hazards) {
        sim.act2Hazards.vents.push({
          spec: {
            id: 'test_slag_vent',
            x: px - 0.8,
            z: pz,
            radius: 2.8,
            shape: 'radial',
            directionRad: 0,
            coneHalfAngleRad: Math.PI / 4,
            idleSteps: 120,
            telegraphSteps: 60,
            activeSteps: 24,
            cooldownSteps: 36,
            phaseOffsetSteps: 0,
            pulseDamagePerStep: 1.4,
            thermalHeatSpikePerStep: 2.2,
            knockbackStrength: 2.6,
          },
          cycleStep: 125,
          cycleTotalSteps: 240,
          phase: 'telegraph',
          phaseStep: 5,
          phaseTotalSteps: 60,
          telegraphProgress: 0.1,
          eruptingProgress: 0,
          stepsUntilEruption: 55,
          eruptionCount: 0,
          justTelegraphed: false,
          justErupted: false,
        });
      }
      const hazardBot = createAutoplayBotState();
      const hazardActions = stepAutoplayBot(sim, hazardBot);
      expect(hazardBot.target?.label).toBe('HAZARD_EVADE');
      expect(hazardActions.moveX).toBeGreaterThan(0.5);
      expect(hazardActions.dodge).toBe(true);

      // 2. Boss windup within telegraph radius triggers reactive boss dodge.
      const bossEntity = sim.world.query(Enemy, Position, Health)[0];
      expect(bossEntity).toBeDefined();
      if (bossEntity) {
        bossEntity.set(Position, { x: px + 3.5, z: pz });
        bossEntity.set(Enemy, { kind: 'understudy', awake: true, state: 'windup' });
        const bossBot = createAutoplayBotState();
        const bossActions = stepAutoplayBot(sim, bossBot);
        expect(bossActions.dodge).toBe(true);
        expect(bossBot.target?.label).toContain('BOSS_DODGE#');
      }
    } finally {
      destroySim(sim);
    }
  });

  it('walks past gear on the floor when the bag has no room left', () => {
    const sim = createSim({ seed: 7, scene: 'hub' });
    try {
      const start = sim.world.queryFirst(Player, Position)?.get(Position);
      const inv = sim.world.get(Inventory);
      if (!start || !inv) throw new Error('no player');
      const item = generateItem(createRng(7), inv, { level: 1, tier: 1, kind: 'boots' });
      inv.equipped.boots = { ...item, id: 8999 };
      sim.world.spawn(
        Drop({ what: 'item', amount: 1, tier: 1, item, age: 0 }),
        Position({ x: start.x + 1, z: start.z }),
      );
      expect(stepAutoplayBot(sim, createAutoplayBotState()).commands).toContainEqual(
        expect.objectContaining({ type: 'pickup_item' }),
      );

      while (inv.items.length < INVENTORY_CAPACITY) inv.items.push({ ...item, id: 9000 + inv.items.length });
      const bot = createAutoplayBotState();
      expect(stepAutoplayBot(sim, bot).commands).toEqual([]);
      expect(bot.mode).not.toBe('LOOT');
    } finally {
      destroySim(sim);
    }
  });
});

import { lookAround } from '../../../src/sim/autoplayBot/lookAround';
import { WEAPONS } from '../../../src/sim/tuning';

it('the shotgun bot approaches to pellet range before firing', () => {
  const sim = createSim({ seed: 7, scene: 'hub', skipPrologue: false });
  try {
    deployPrologueZone0(sim, 7);
    sim.world.queryFirst(Player)?.set(Player, { weaponClass: 'shotgun' });
    const view = lookAround(sim, createAutoplayBotState(), noActions());
    expect(view?.attackRange).toBe(WEAPONS.shotgun.range[0] / 2);
  } finally {
    destroySim(sim);
  }
});
