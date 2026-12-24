import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../../src/engine/input';
import { createSkillLatch } from '../../../src/game/skillLatch';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { noActions } from '../../../src/sim/world/actions';
import type { Sim } from '../../../src/sim/world/sim';

/* Collex-mnr8: keys 1-4 and dock clicks never reached the simulation. */

let win: EventTarget;
let input: InputState;
let sim: Sim;

const press = (code: string) => {
  win.dispatchEvent(Object.assign(new Event('keydown'), { code, repeat: false }));
};
const casts = () => (sim.events as { type: string; slot?: number }[]).filter((e) => e.type === 'skillCast');

beforeEach(() => {
  win = new EventTarget();
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { activeElement: null, body: null });
  const canvas = Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
  });
  input = createInput(canvas as unknown as HTMLElement);
  sim = createSim({ seed: 7, scene: 'hub', skipPrologue: true });
});
afterEach(() => {
  input.dispose();
  destroySim(sim);
  vi.unstubAllGlobals();
});

describe('skill input reaches the simulation', () => {
  test('Digit1 casts slot 1 once, although the first frame runs no step and the next runs two', () => {
    const latch = createSkillLatch();
    const actions = noActions();
    press('Digit1');
    latch.read(input);
    input.endFrame();
    latch.read(input);
    input.endFrame();

    latch.take(actions, () => null);
    step(sim, actions);
    expect(casts()).toMatchObject([{ slot: 0 }]);
    latch.take(actions, () => null);
    expect(actions.skill1).toBe(false);
  });

  test('a dock click casts its slot in the direction the hero looks; a key keeps the cursor as aim', () => {
    const latch = createSkillLatch();
    const actions = { ...noActions(), aimX: 50, aimZ: 50 };
    latch.click(1);
    expect(latch.pending).toBe(true);
    latch.take(actions, () => ({ x: 3, z: 4, angle: Math.PI / 2 }));
    expect(actions).toMatchObject({ skill1: false, skill2: true });
    expect(actions.aimX).toBeCloseTo(9);
    expect(actions.aimZ).toBeCloseTo(4);
    expect(latch.pending).toBe(false);

    actions.aimX = 50;
    press('Digit3');
    latch.read(input);
    latch.take(actions, () => ({ x: 3, z: 4, angle: 0 }));
    expect(actions).toMatchObject({ skill2: false, skill3: true, aimX: 50 });
  });
});
