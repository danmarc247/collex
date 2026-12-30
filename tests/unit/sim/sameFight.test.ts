/** openspec: critical-hit-glitch. One recorded fight, replayed with the screen disturbed by it and without. */
import { describe, expect, test } from 'vitest';
import type { createPictureBreak } from '../../../src/engine/pictureBreak';
import { createScreenBreak } from '../../../src/game/game/screenBreak';
import { createSim, destroySim } from '../../../src/sim/create';
import { createReplayRecorder, replayHeaderFromSim, runReplay } from '../../../src/sim/replay';
import { step } from '../../../src/sim/step';
import { summarize, summarizeForHooks } from '../../../src/sim/summary';
import { noActions } from '../../../src/sim/world/actions';

const STEPS = 1800;

/** The hero stands in a crowd and takes it until well past the brink. */
function record() {
  const sim = createSim({ seed: 7, scene: 'reference' });
  const recorder = createReplayRecorder(replayHeaderFromSim(sim));
  const actions = noActions();
  for (let i = 0; i < STEPS; i++) {
    actions.commands = i === 5 ? [{ type: 'spawn_enemy', kind: 'standin', count: 8, radius: 2 }] : [];
    recorder.record(i, actions);
    step(sim, actions);
  }
  destroySim(sim);
  return recorder.finish(STEPS);
}

describe('critical hit on the player', () => {
  // Scenario: Same fight
  test('the state after the last step is the same with and without the disturbances', () => {
    const fight = record();
    const plain = runReplay(fight, createSim, step);

    const controls = { tornColor: 0 } as Parameters<typeof createScreenBreak>[0];
    const disturb = createScreenBreak(controls);
    const settings = { screenBreak: 'full', reduceFlashing: false, reducedMotion: false } as const;
    let [ticks, torn, heavy] = [0, 0, 0];
    const shown = runReplay(fight, createSim, (sim, actions) => {
      step(sim, actions);
      heavy += sim.events.filter((e) => e.type === 'hit' && e.player && e.heavy).length;
      disturb(sim.events, ++ticks / 60, 'corroded_noir', settings);
      if ((controls.pictureBreak as ReturnType<typeof createPictureBreak>['frame']).amount > 0) torn++;
    });
    try {
      // The fight really did tear the picture.
      expect(heavy).toBeGreaterThan(0);
      expect(torn).toBeGreaterThan(20);
      expect(summarize(shown.sim)).toEqual(summarize(plain.sim));
      expect(summarizeForHooks(shown.sim)).toEqual(summarizeForHooks(plain.sim));
    } finally {
      destroySim(plain.sim);
      destroySim(shown.sim);
    }
  });
});
