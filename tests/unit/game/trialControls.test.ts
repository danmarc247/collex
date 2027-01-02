/** The trials through the real input code: every chassis with keys and mouse, and with a gamepad. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../../src/engine/input';
import { createPlayerInput } from '../../../src/game/game/playerInput';
import { step } from '../../../src/sim/step';
import { setActiveChassisProfile } from '../../../src/sim/systems';
import type { Actions } from '../../../src/sim/world/actions';
import { TRIAL_IDS } from '../../../src/sim/world/provingTrials.data';
import { pilotTrial } from '../fixtures/trialPilot';
import { actions, makeSim, must, playerPos } from '../sim/helpers';

const LB = 4;
const PAD = { attack: 7, dodge: 1, skill: 2 } as const;
let input: InputState;
let buttons = new Set<number>();
let axes = [0, 0, 0, 0];

beforeEach(() => {
  buttons = new Set();
  axes = [0, 0, 0, 0];
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { body: {}, activeElement: null });
  vi.stubGlobal('navigator', {
    getGamepads: () => [
      {
        connected: true,
        mapping: 'standard',
        axes,
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: buttons.has(i),
          value: buttons.has(i) ? 1 : 0,
        })),
      },
    ],
  });
  input = createInput(new EventTarget() as unknown as HTMLElement);
});
afterEach(() => {
  input.dispose();
  vi.unstubAllGlobals();
});

const down = new Set<string>();
function key(code: string, on: boolean): void {
  if (on === down.has(code)) return;
  if (on) down.add(code);
  else down.delete(code);
  window.dispatchEvent(Object.assign(new Event(on ? 'keydown' : 'keyup'), { code, key: code }));
}

/** Presses the keys that mean these actions. The camera looks along +z. */
function useKeys(want: Actions, hero: { x: number; z: number }): void {
  key('KeyW', want.moveZ > 0.4);
  key('KeyS', want.moveZ < -0.4);
  key('KeyD', want.moveX > 0.4);
  key('KeyA', want.moveX < -0.4);
  key('KeyJ', want.attack);
  key('Space', want.dodge);
  key('Digit1', want.skill1);
  input.pointer.x = want.aimX - hero.x;
  input.pointer.y = want.aimZ - hero.z;
  input.pointer.inside = true;
}

function usePad(want: Actions, hero: { x: number; z: number }): void {
  const dx = want.aimX - hero.x;
  const dz = want.aimZ - hero.z;
  const d = Math.hypot(dx, dz) || 1;
  axes = [want.moveX, -want.moveZ, dx / d, -dz / d];
  buttons = new Set();
  if (want.attack) buttons.add(PAD.attack);
  if (want.dodge) buttons.add(PAD.dodge);
  if (want.skill1) buttons.add(LB).add(PAD.skill);
}

test.each(TRIAL_IDS.flatMap((id) => [[id, 'keys'] as const, [id, 'pad'] as const]))(
  '%s passes its trial with %s',
  (id, device) => {
    down.clear();
    const sim = makeSim({ scene: 'hub', seed: 7 });
    setActiveChassisProfile(sim, id);
    step(sim, actions({ commands: [{ type: 'proving_trial', action: 'start' }] }));
    const focus = { ...playerPos(sim) };
    const { center } = must(sim.provingBay);
    const player = createPlayerInput({
      sim,
      input,
      hero: { focus, pose: () => ({ ...focus, angle: 0 }) },
      rig: {
        camera: { position: { x: center.x, y: 18, z: center.z - 14 } },
        basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }),
        rotate() {},
        zoom() {},
        groundPoint: (_x: number, _y: number, out: object) => Object.assign(out, center),
      },
      ctx: {},
      hud: {},
      flow: { send() {} },
      terminal: { click: () => false, tryActivate: () => false },
      command() {},
      openNearStation: () => false,
    } as unknown as Parameters<typeof createPlayerInput>[0]);
    // The way from the console to the bay is not what this test is about.
    const goal = must(sim.provingBay).center;
    for (let i = 0; i < 60 * 240 && must(sim.provingBay).trial; i++) {
      Object.assign(focus, playerPos(sim));
      const want = pilotTrial(sim, { near: 0.35 });
      if (must(must(sim.provingBay).trial).phase === 'waiting') {
        step(sim, actions({ moveTo: { x: goal.x - 2.2, z: goal.z + 1.2 } }));
        continue;
      }
      if (device === 'keys') useKeys(want, focus);
      else usePad(want, focus);
      player.read(1 / 60);
      player.takeLatched();
      step(sim, player.actions);
      input.endFrame();
    }
    expect(sim.provingTrials).toEqual([id]);
  },
);
