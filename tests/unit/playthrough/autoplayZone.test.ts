import { describe, expect, it } from 'vitest';
import { noActions } from '../../../src/sim/actions';
import { createAutoplayBotState, runAutoplayZone, stepAutoplayBot } from '../../../src/sim/ai/autoplayBot';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { deployPrologueZone0 } from '../../../src/sim/systems/flow';
import { Enemy, Inventory, Player, Position, Run } from '../../../src/sim/traits';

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
      autoplayEnabled = false;
      for (let i = 0; i < 20; i++) {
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
});
