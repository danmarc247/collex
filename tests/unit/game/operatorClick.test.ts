import { expect, onTestFinished, test, vi } from 'vitest';
import type { HubCrewAnchor } from '../../../src/game/contracts/shiftContact';
import { createPlayerInput } from '../../../src/game/game/playerInput';
import { createSim, destroySim } from '../../../src/sim/create';

function setup(pose: { angle: number } | null = null) {
  const sim = createSim({ seed: 7, scene: 'hub' });
  onTestFinished(() => destroySim(sim));
  const station = sim.level.stations.find((s) => s.kind === 'gaffer');
  if (!station) throw new Error('Missing optics');
  const focus = { x: 0, z: 0 };
  const openNearStation = vi.fn(() => true);
  const input = {
    pollGamepad() {},
    readSkillActions() {},
    held: (_action: string) => false,
    pressed: () => false,
    pointer: { inside: true, x: 0, y: 0 },
    pad: { aimX: 0, aimY: 0, camTurn: 0, moveX: 0, moveY: 0, skillPressed: [] },
    leftHeld: false,
    leftPressed: false,
    orbitDrag: 0,
    wheel: 0,
  };
  const crew: HubCrewAnchor[] = [];
  const operators = [{ kind: station.kind, x: 0, z: 0 }];
  const rig = {
    camera: { position: { x: 0, y: 10, z: 10 } },
    basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }),
    groundPoint: (_: number, __: number, out: { x: number; z: number }) => {
      out.x = 0;
      out.z = -1;
      return true;
    },
  };
  const player = createPlayerInput({
    sim,
    hero: { focus, pose: () => pose },
    input,
    rig,
    openNearStation,
    ctx: { hubCrew: crew, hubOperators: operators },
    terminal: { click: () => false },
  } as unknown as Parameters<typeof createPlayerInput>[0]);
  return { player, input, focus, station, openNearStation, operators, crew };
}

test('a quick click on a staffed character opens the station once', () => {
  const { player, input, openNearStation } = setup();
  player.read(0);
  expect(player.cursor.talk).toBe(true);
  input.leftPressed = true;
  player.read(0);
  input.leftPressed = false;
  player.read(0);
  expect(openNearStation).toHaveBeenCalledTimes(1);
});

test('clicking a roaming operator keeps the destination while held and talks on arrival', () => {
  const { player, input, focus, openNearStation, crew, operators } = setup();
  operators.length = 0;
  crew.push({ id: 'solis', x: 0, z: 0 });
  focus.x += 12;
  input.leftPressed = input.leftHeld = true;
  player.read(0);
  input.leftPressed = false;
  crew.length = 0;
  player.read(0);
  expect(player.actions.moveTo).toEqual({ x: 0, z: 0 });
  expect(openNearStation).not.toHaveBeenCalled();
  focus.x = 0;
  player.read(0);
  expect(openNearStation).toHaveBeenCalledTimes(1);
});

test('ambient crew and leaving the canvas clear the talk cursor', () => {
  const { player, input, crew, operators } = setup();
  operators.length = 0;
  crew.push({ id: 'crate_courier', x: 0, z: 0 });
  player.read(0);
  expect(player.cursor.talk).toBe(false);
  crew.push({ id: 'pell', x: 0, z: 0 });
  input.pointer.inside = false;
  player.read(0);
  expect(player.cursor.talk).toBe(false);
});

test('shift attack takes precedence over a conversation', () => {
  const { player, input, openNearStation } = setup();
  Object.assign(input, { held: (key: string) => key === 'standGround', leftHeld: true, leftPressed: true });
  player.read(0);
  expect(player.cursor.talk).toBe(false);
  expect(player.actions.attack).toBe(true);
  expect(openNearStation).not.toHaveBeenCalled();
});

test('Keys cancel click-move: a held movement key clears the move target and the station click', () => {
  const { player, input, focus, openNearStation, operators, crew } = setup();
  operators.length = 0;
  crew.push({ id: 'solis', x: 0, z: 0 });
  focus.x += 12;
  input.leftPressed = true;
  player.read(0);
  input.leftPressed = false;
  expect(player.actions.moveTo).toEqual({ x: 0, z: 0 });

  input.held = (action: string) => action === 'up';
  player.read(0);
  expect(player.actions.moveTo).toBeNull();
  input.held = () => false;
  focus.x = 0;
  player.read(0);
  expect(openNearStation).not.toHaveBeenCalled();
});

test('Gamepad in hand: a resting mouse does not aim until it moves', () => {
  const { player, input, focus } = setup({ angle: Math.PI / 2 });
  player.read(0);
  expect(player.aim).toEqual({ x: 0, z: -1 });
  input.pad.moveY = 1;
  player.read(0);
  input.pad.moveY = 0;
  player.read(0);
  expect(player.aim.x).toBeCloseTo(focus.x + 6);
  expect(player.aim.z).toBeCloseTo(focus.z);

  input.pointer.x = 0.2;
  player.read(0);
  expect(player.aim).toEqual({ x: 0, z: -1 });
});

test('right-click stops a walk even with a movement key held', () => {
  const { player, input, focus } = setup();
  focus.x += 12;
  input.leftPressed = true;
  player.read(0);
  expect(player.actions.moveTo).not.toBeNull();
  Object.assign(input, { leftPressed: false, rightHeld: true, held: (key: string) => key === 'up' });
  player.read(0);
  expect(player.actions).toMatchObject({ moveTo: null, moveX: 0, moveZ: 0, attack: true });
});
