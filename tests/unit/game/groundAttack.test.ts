import { expect, test } from 'vitest';
import { createPlayerInput } from '../../../src/game/game/playerInput';
import { step } from '../../../src/sim/step';
import { playerPos, refSim } from '../sim/helpers';

function setupPointer() {
  const sim = refSim();
  const focus = playerPos(sim);
  const cursor = { x: focus.x, z: focus.z + 3 };
  const input = {
    pollGamepad() {},
    readSkillActions() {},
    held: (_key: string) => false,
    pressed: () => false,
    pointer: { inside: true, x: 0, y: 0 },
    pad: { attack: false, aimX: 0, aimZ: 0, camTurn: 0, moveX: 0, moveY: 0 },
    leftHeld: true,
    leftPressed: true,
    orbitDrag: 0,
    wheel: 0,
  };
  const rig = {
    basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }),
    groundPoint: (_: number, __: number, out: typeof cursor) => Object.assign(out, cursor),
  };
  const player = createPlayerInput({
    sim,
    hero: { focus },
    input,
    rig,
    ctx: {},
    terminal: { click: () => false },
  } as unknown as Parameters<typeof createPlayerInput>[0]);
  return { sim, player, cursor, input, focus };
}

test.each([true, false])('ground click walks toward the cursor without swinging (still held %s)', (held) => {
  const { sim, player, cursor, focus, input } = setupPointer();
  input.leftHeld = held;
  player.read(0);
  expect(player.actions.moveTo).toEqual(cursor);
  expect(player.actions.attack).toBe(false);
  input.leftHeld = input.leftPressed = false;
  player.read(0);
  for (let i = 0; i < 8; i++) step(sim, player.actions);
  expect(playerPos(sim).z).toBeGreaterThan(focus.z);
});
