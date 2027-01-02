import { expect, onTestFinished, test, vi } from 'vitest';
import type { HubCrewAnchor } from '../../../src/game/contracts/shiftContact';
import { createPlayerInput } from '../../../src/game/game/playerInput';
import { createHubLabels } from '../../../src/game/hudSync/hubLabels';
import { operatorStandWorld } from '../../../src/shared/operatorStand';
import { createSim, destroySim } from '../../../src/sim/create';
import { step } from '../../../src/sim/step';
import { PLAYER } from '../../../src/sim/tuning';
import { Player, Position, PrevPosition, Run } from '../../../src/sim/world/traits';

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

// Scenario: NPC operator click walks into talk range across all five hubs
test('clicking an operator at operatorStandWorld enters talk range in all five hubs', () => {
  for (const depth of [0, 1, 2, 3, 4]) {
    const sim = createSim({ seed: 7, scene: 'hub', depth, skipPrologue: true });
    onTestFinished(() => destroySim(sim));
    const station = sim.level.stations.find((s) => s.kind === 'merchant');
    if (!station) throw new Error(`Missing merchant in hub ${depth}`);
    const stand = operatorStandWorld(station);
    if (!stand) throw new Error(`Missing operator stand in hub ${depth}`);
    const focus = { x: stand.x + 2.8, z: stand.z };
    const playerEntity = sim.world.queryFirst(Player, Position);
    if (!playerEntity) throw new Error(`Missing player in hub ${depth}`);
    playerEntity.set(Position, { x: focus.x, z: focus.z });
    playerEntity.set(PrevPosition, { x: focus.x, z: focus.z });
    const opened: string[] = [];
    const input = {
      pollGamepad() {},
      readSkillActions() {},
      held: () => false,
      pressed: () => false,
      pointer: { inside: true, x: 0, y: 0 },
      pad: { aimX: 0, aimY: 0, camTurn: 0, moveX: 0, moveY: 0, skillPressed: [] },
      leftHeld: false,
      leftPressed: false,
      orbitDrag: 0,
      wheel: 0,
    };
    const rig = {
      camera: { position: { x: stand.x, y: 10, z: stand.z + 10 } },
      basis: () => ({ fx: 0, fz: -1, rx: 1, rz: 0 }),
      groundPoint: (_: number, __: number, out: { x: number; z: number }) => {
        out.x = stand.x;
        out.z = stand.z;
        return true;
      },
    };
    const player = createPlayerInput({
      sim,
      hero: { focus, pose: () => null },
      input,
      rig,
      openNearStation: () => {
        const near = sim.world.get(Run)?.nearStation ?? '';
        if (!near) return false;
        opened.push(near);
        return true;
      },
      ctx: { hubCrew: [], hubOperators: [{ kind: 'merchant', x: stand.x, z: stand.z }] },
      terminal: { click: () => false },
    } as unknown as Parameters<typeof createPlayerInput>[0]);
    const run = sim.world.get(Run);
    if (!run) throw new Error(`Missing Run trait in hub ${depth}`);
    sim.world.set(Run, { ...run, nearStation: '', nearStationIndex: -1 });
    input.leftPressed = true;
    player.read(0);
    input.leftPressed = false;
    // 2.8 m exceeds NPC_TALK_REACH.click (2.35 m), so hero walks in instead of opening immediately.
    expect(opened, `hub ${depth}`).toEqual([]);
    expect(player.actions.moveTo).toEqual({ x: stand.x, z: stand.z });
    for (let n = 0; n < 120 && opened.length === 0; n++) {
      step(sim, player.actions);
      const pos = playerEntity.get(Position);
      if (pos) {
        focus.x = pos.x;
        focus.z = pos.z;
      }
      player.read(1 / 60);
    }
    expect(sim.world.get(Run)?.nearStation, `hub ${depth}`).toBe('merchant');
    expect(opened, `hub ${depth}`).toEqual(['merchant']);
  }
});

test('roaming hubCrew click tracks the operator as they move away', () => {
  const { player, input, focus, openNearStation, crew, operators } = setup();
  operators.length = 0;
  const solis: HubCrewAnchor = { id: 'solis', x: 0, z: 0 };
  crew.push(solis);
  focus.x = 12;
  input.leftPressed = true;
  player.read(0);
  input.leftPressed = false;
  solis.x = 5;
  solis.z = 3;
  player.read(0);
  expect(player.actions.moveTo).toEqual({ x: 5, z: 3 });
  expect(openNearStation).not.toHaveBeenCalled();
  focus.x = 4;
  focus.z = 3;
  player.read(0);
  expect(openNearStation).toHaveBeenCalledTimes(1);
});

test('hubLabels gates talkKey on actual speaker distance <= PLAYER.stationRange', () => {
  const out = { ok: true, x: 200, y: 180 };
  const project = () => out;
  const labels = createHubLabels(project as unknown as Parameters<typeof createHubLabels>[0], undefined);
  const rig = {} as Parameters<ReturnType<typeof createHubLabels>>[4];
  const vp = { w: 640, h: 480 };
  const stations = [{ kind: 'merchant' as const, x: 0, z: 0 }];
  const operators = [{ kind: 'merchant' as const, x: 2, z: 0 }];

  const far = labels(
    stations,
    true,
    'merchant',
    true,
    rig,
    vp,
    undefined,
    { x: -PLAYER.stationRange + 0.2, z: 0 },
    false,
    undefined,
    undefined,
    3,
    30,
    1,
    operators,
    'merchant',
  );
  expect(far).toHaveLength(1);
  expect(far[0]?.speaker).toBe(true);
  expect(far[0]?.talkKey).toBe(false);

  const missingFocus = labels(
    stations,
    true,
    'merchant',
    true,
    rig,
    vp,
    undefined,
    undefined,
    false,
    undefined,
    undefined,
    3,
    30,
    1,
    operators,
    'merchant',
  );
  expect(missingFocus[0]?.talkKey).toBe(false);

  const near = labels(
    stations,
    true,
    'merchant',
    true,
    rig,
    vp,
    undefined,
    { x: 2 + PLAYER.stationRange - 0.1, z: 0 },
    false,
    undefined,
    undefined,
    3,
    30,
    1,
    operators,
    'merchant',
  );
  expect(near[0]?.talkKey).toBe(true);
});
