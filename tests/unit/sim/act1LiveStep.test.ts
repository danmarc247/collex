import { describe, expect, it } from 'vitest';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { summarize } from '../../../src/sim/summary';
import { AILMENT_DEFS, summarizeAilments } from '../../../src/sim/systems/ailments';
import { DODGE } from '../../../src/sim/tuning';
import { type Actions, noActions } from '../../../src/sim/world/actions';
import { actions, hpOf, player, playerRec, refSim } from './helpers';

function runAilmentScenario(seed: number) {
  const sim = createSim({ seed, scene: 'reference' });
  try {
    const events: unknown[] = [];
    const a: Actions = noActions();
    a.commands.push({ type: 'apply_ailment', ailment: 'burn', amount: AILMENT_DEFS.burn.threshold });
    step(sim, a);
    events.push(...sim.events);

    for (let i = 0; i < AILMENT_DEFS.burn.tickIntervalSteps * 2; i++) {
      step(sim, noActions());
      events.push(...sim.events);
    }

    const dodgeInput = noActions();
    dodgeInput.dodge = true;
    step(sim, dodgeInput);
    events.push(...sim.events);

    const waitSteps = DODGE.steps + DODGE.cooldown;
    for (let i = 0; i < waitSteps; i++) {
      step(sim, noActions());
      events.push(...sim.events);
    }

    dodgeInput.dodge = true;
    step(sim, dodgeInput);
    events.push(...sim.events);

    return {
      summary: summarize(sim),
      ailments: summarizeAilments(sim),
      events,
    };
  } finally {
    destroySim(sim);
  }
}

describe('act1 live step wiring', () => {
  it('consumes apply_ailment commands via step() and ticks burn DoT through ailmentStep', () => {
    const sim = refSim(7);
    const startHp = hpOf(player(sim));
    const burnDef = AILMENT_DEFS.burn;

    step(
      sim,
      actions({
        commands: [{ type: 'apply_ailment', ailment: 'burn', amount: burnDef.threshold }],
      }),
    );

    expect(sim.events).toContainEqual({
      type: 'ailmentBuildup',
      ailment: 'burn',
      buildup: burnDef.threshold,
      threshold: burnDef.threshold,
    });
    expect(sim.events).toContainEqual({
      type: 'ailmentApply',
      ailment: 'burn',
      stacks: 1,
      durationSteps: burnDef.durationSteps,
    });

    const afterApply = summarizeAilments(sim);
    expect(afterApply.burn.active).toBe(true);
    expect(afterApply.burn.stacks).toBe(1);
    expect(afterApply.burn.remainingSteps).toBe(burnDef.durationSteps - 1);
    expect(hpOf(player(sim))).toBe(startHp);

    // Step until the first burn tick fires at step 30 (1 applied above + 29 idle steps).
    const tickEvents = [];
    for (let i = 1; i < burnDef.tickIntervalSteps; i++) {
      step(sim, noActions());
      tickEvents.push(...sim.events);
    }

    expect(tickEvents).toContainEqual({
      type: 'ailmentTick',
      ailment: 'burn',
      stacks: 1,
      damage: burnDef.dotPerStack,
      energyDrain: 0,
    });
    expect(hpOf(player(sim))).toBe(startHp - burnDef.dotPerStack);
  });

  it('extinguishes active burn when dodging through step()', () => {
    const sim = refSim(7);
    const burnDef = AILMENT_DEFS.burn;

    step(
      sim,
      actions({
        commands: [{ type: 'apply_ailment', ailment: 'burn', amount: burnDef.threshold }],
      }),
    );

    // First dodge halves remaining burn duration from 239 down to 119 (and ailmentStep decrements to 118).
    step(sim, actions({ dodge: true }));
    expect(playerRec(sim).state).toBe('dodge');
    expect(summarizeAilments(sim).burn.active).toBe(true);

    // Wait out the dodge cooldown, then dodge again to extinguish burn completely.
    const cooldownSteps = DODGE.steps + DODGE.cooldown;
    for (let i = 0; i < cooldownSteps; i++) {
      step(sim, noActions());
    }
    expect(playerRec(sim).dodgeCooldown).toBe(0);

    step(sim, actions({ dodge: true }));

    expect(sim.events).toContainEqual({
      type: 'ailmentCleanse',
      ailment: 'burn',
      reason: 'dodge',
      immunitySteps: 0,
    });
    const afterCleanse = summarizeAilments(sim);
    expect(afterCleanse.burn.active).toBe(false);
    expect(afterCleanse.burn.stacks).toBe(0);
    expect(afterCleanse.burn.remainingSteps).toBe(0);
  });

  it('replays identical seed-7 ailment, tick, and dodge-cleanse outcomes deterministically', () => {
    const first = runAilmentScenario(7);
    const second = runAilmentScenario(7);

    expect(second).toEqual(first);
    expect(first.ailments.burn.active).toBe(false);
    expect(first.summary.player?.hp).toBeLessThan(100);
  });
});
