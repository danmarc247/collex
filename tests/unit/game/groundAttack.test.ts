import { describe, expect, test } from 'vitest';
import { createPlayerInput } from '../../../src/game/game/playerInput';
import { step } from '../../../src/sim/step';
import { equipWeapon, playerPos, playerRec, refSim, spawn } from '../sim/helpers';

const AIDS_OFF = { attackToggle: false, aimAssist: false };

function setupPointer(reviewWalk = false, aids = AIDS_OFF) {
  const sim = refSim();
  const focus = playerPos(sim);
  const cursor = { x: focus.x, z: focus.z + 3 };
  const input = {
    pollGamepad() {},
    readSkillActions() {},
    held: (_key: string) => false,
    pressed: () => false,
    pointer: { inside: true, x: 0, y: 0 },
    pad: {
      attack: false,
      aimX: 0,
      aimY: 0,
      camTurn: 0,
      moveX: 0,
      moveY: 0,
      skillPressed: [false, false, false, false],
    },
    leftHeld: true,
    leftPressed: true,
    orbitDrag: 0,
    wheel: 0,
  };
  const rig = {
    basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }),
    groundPoint: (_: number, __: number, out: typeof cursor) => Object.assign(out, cursor),
  };
  const facing = { angle: Math.PI / 2 };
  const player = createPlayerInput({
    reviewWalk,
    aids: () => aids,
    sim,
    hero: { focus, pose: () => ({ ...focus, angle: facing.angle }) },
    input,
    rig,
    ctx: {},
    terminal: { click: () => false },
  } as unknown as Parameters<typeof createPlayerInput>[0]);
  return { sim, player, cursor, input, focus, facing };
}

test('held movement reuses a private destination across cancellation and waypoint travel', () => {
  const { player, cursor, input } = setupPointer();
  player.read(0);
  const target = player.actions.moveTo;
  expect(target).toEqual({ ...cursor, smooth: true });
  expect(target).not.toBe(cursor);
  input.leftPressed = false;
  for (let i = 0; i < 60; i++) {
    cursor.z += 0.1;
    player.read(0);
    expect(player.actions.moveTo).toBe(target);
    expect(target).toEqual({ ...cursor, smooth: true });
  }
  player.halt();
  expect(player.actions.moveTo).toBeNull();
  const waypoint = Object.freeze({ x: 7, z: 12 });
  player.travel(waypoint);
  expect(player.actions.moveTo).toBe(target);
  expect(target).toEqual(waypoint);
  player.read(0);
  expect(player.actions.waypointTravel).toBeFalsy();
  expect(player.actions.moveTo).toBe(target);
  expect(target).toEqual({ ...cursor, smooth: true });
});

test.each([true, false])('ground click walks toward the cursor without swinging (still held %s)', (held) => {
  const { sim, player, cursor, focus, input } = setupPointer();
  input.leftHeld = held;
  player.read(0);
  expect(player.actions.moveTo).toEqual({ ...cursor, smooth: true });
  expect(player.actions.attack).toBe(false);
  input.leftHeld = input.leftPressed = false;
  player.read(0);
  for (let i = 0; i < 8; i++) step(sim, player.actions);
  expect(playerPos(sim).z).toBeGreaterThan(focus.z);
});

test.each(['halberd', 'rifle'] as const)(
  '%s keeps aim across a slip, retargets on death and stops until a fresh click',
  (weapon) => {
    const { sim, player, cursor, focus, input } = setupPointer();
    equipWeapon(sim, weapon);
    const first = spawn(sim, 'enforcer', focus.x, focus.z + 1.6);
    const second = spawn(sim, 'enforcer', focus.x - 1.6, focus.z);
    cursor.z = focus.z + 1.6;
    player.read(0);
    input.leftPressed = false;
    cursor.x = focus.x - 5;
    player.read(0);
    expect(player.actions).toMatchObject({ attack: true, aimX: focus.x, aimZ: focus.z + 1.6, moveTo: null });
    first.destroy();
    player.read(0);
    expect(player.actions).toMatchObject({ attack: true, aimX: focus.x - 1.6, aimZ: focus.z, moveTo: null });
    second.destroy();
    player.read(0);
    expect(player.actions).toMatchObject({ attack: true, aimX: cursor.x, aimZ: cursor.z, moveTo: null });
    spawn(sim, 'enforcer', focus.x + 1, focus.z);
    player.read(0);
    expect(player.actions).toMatchObject({ aimX: cursor.x, aimZ: cursor.z, moveTo: null });
    input.leftPressed = true;
    player.read(0);
    expect(player.actions.moveTo).toEqual({ ...cursor, smooth: true });
  },
);

test('stand ground swings without moving or spending dodge energy', () => {
  const { sim, player, input, focus } = setupPointer();
  input.held = (key: string) => key === 'standGround';
  const before = playerRec(sim).energy;
  player.read(0);
  player.takeLatched();
  step(sim, player.actions);
  expect(playerRec(sim)).toMatchObject({ state: 'attack', energy: before, dodgeCooldown: 0 });
  expect(playerPos(sim)).toEqual(focus);
});

test('opening a menu stops map travel but preserves ordinary click movement', () => {
  const { player, cursor } = setupPointer();
  player.travel(cursor);
  expect(player.actions.moveTo).toEqual(cursor);
  player.pause();
  expect(player.actions.moveTo).toBeNull();
  player.read(0);
  player.pause();
  expect(player.actions.moveTo).toEqual({ ...cursor, smooth: true });
});

test.each([false, true])(
  'walk review caps even diagonal keyboard input only in the review (%s)',
  (reviewWalk) => {
    const { sim, player, input } = setupPointer(reviewWalk);
    input.leftHeld = input.leftPressed = false;
    input.held = (key: string) => key === 'up' || key === 'right';
    player.read(0);
    for (let i = 0; i < 12; i++) step(sim, player.actions);
    const speed = playerRec(sim).speed;
    if (reviewWalk) {
      expect(speed).toBeGreaterThan(1.7);
      expect(speed).toBeLessThan(2.5);
    } else expect(speed).toBeGreaterThan(5);
  },
);

test('without mouse or stick an attack goes where he looks, not back to an old point', () => {
  const { player, input, focus, facing } = setupPointer();
  input.leftHeld = input.leftPressed = false;
  player.read(0);
  input.pointer.inside = false;
  input.held = (key: string) => key === 'attack';
  focus.x += 20;
  player.read(0);
  expect(player.actions).toMatchObject({ attack: true });
  expect(player.actions.aimX).toBeCloseTo(focus.x + 6);
  expect(player.actions.aimZ).toBeCloseTo(focus.z);
  facing.angle = Math.PI;
  player.read(0);
  expect(player.actions.aimX).toBeCloseTo(focus.x);
  expect(player.actions.aimZ).toBeCloseTo(focus.z - 6);
});

test('a resting mouse does not aim for the gamepad until it is moved', () => {
  const { player, input, cursor, focus } = setupPointer();
  input.leftHeld = input.leftPressed = false;
  player.read(0);
  expect(player.aim).toMatchObject(cursor);
  input.pad.attack = true;
  player.read(0);
  expect(player.actions.aimX).toBeCloseTo(focus.x + 6);
  expect(player.cursor.mode).toBe('hidden');
  input.pad.attack = false;
  player.read(0);
  expect(player.actions.aimX).toBeCloseTo(focus.x + 6);
  input.pointer.x = 0.1;
  player.read(0);
  expect(player.aim).toMatchObject(cursor);
});

describe('attack aids', () => {
  const toggle = { attackToggle: true, aimAssist: false };
  const assist = { attackToggle: false, aimAssist: true };

  test('Attack stays on after one press, until the next press or a menu', () => {
    const { player, input } = setupPointer(false, toggle);
    input.leftHeld = input.leftPressed = false;
    const frame = (attack: boolean) => {
      input.pad.attack = attack;
      player.read(0);
      return player.actions.attack;
    };
    expect([frame(true), frame(true), frame(false), frame(false)]).toEqual([true, true, true, true]);
    expect([frame(true), frame(false)]).toEqual([false, false]);
    frame(true);
    player.pause();
    expect(frame(false)).toBe(false);
  });

  test('Click on an enemy goes on without the button until nobody is left', () => {
    const { sim, player, cursor, focus, input } = setupPointer(false, toggle);
    equipWeapon(sim, 'halberd');
    const enemy = spawn(sim, 'enforcer', focus.x, focus.z + 1.6);
    cursor.z = focus.z + 1.6;
    player.read(0);
    input.leftHeld = input.leftPressed = false;
    for (let i = 0; i < 5; i++) player.read(0);
    expect(player.actions).toMatchObject({ attack: true, aimX: focus.x, aimZ: focus.z + 1.6 });
    enemy.destroy();
    player.read(0);
    player.read(0);
    expect(player.actions.attack).toBe(false);
  });

  test('without the setting a click on an enemy ends with the button', () => {
    const { sim, player, cursor, focus, input } = setupPointer();
    spawn(sim, 'enforcer', focus.x, focus.z + 1.6);
    cursor.z = focus.z + 1.6;
    player.read(0);
    expect(player.actions.attack).toBe(true);
    input.leftHeld = input.leftPressed = false;
    player.read(0);
    expect(player.actions.attack).toBe(false);
  });

  // Scenario: Attack turns to the enemy
  // Scenario: Nobody near the direction
  test.each([
    ['Attack turns to the enemy', 0.35, true],
    ['Nobody near the direction', Math.PI, false],
  ])('%s', (_name, angle, helped) => {
    const { sim, player, cursor, focus, input, facing } = setupPointer(false, assist);
    facing.angle = 0; // a gamepad player aims where he looks
    equipWeapon(sim, 'rifle');
    input.leftHeld = input.leftPressed = false;
    input.pad.attack = true;
    const at = { x: focus.x + Math.sin(angle) * 6, z: focus.z + Math.cos(angle) * 6 };
    spawn(sim, 'enforcer', at.x, at.z);
    cursor.z = focus.z + 6;
    player.read(0);
    expect(player.actions.aimX).toBeCloseTo(helped ? at.x : cursor.x);
    expect(player.actions.aimZ).toBeCloseTo(helped ? at.z : cursor.z);
    input.pad.attack = false;
    player.read(0);
    expect(player.actions.aimX).toBeCloseTo(cursor.x);
  });
});

test('a short standing attack retains the press point until exactly one step takes it', () => {
  const { player, input, cursor } = setupPointer();
  input.leftHeld = input.leftPressed = false;
  input.pressed = (key?: string) => key === 'attack';
  const point = { ...cursor };
  player.read(0);
  input.pressed = () => false;
  cursor.x += 10;
  player.read(0);
  player.takeLatched();
  expect(player.actions).toMatchObject({ attack: true, aimX: point.x, aimZ: point.z });
  player.takeLatched();
  expect(player.actions.attack).toBe(false);
});
