import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../../../src/engine/input';
import type { Review } from '../../../../src/game/contracts/reviews';
import { entranceReviews } from '../../../../src/game/contracts/reviewsEntrance';
import { createFlow } from '../../../../src/game/flow';
import { createBossEntrances } from '../../../../src/game/game/bossEntrance';
import type { CloseView } from '../../../../src/game/game/bossEntrance/view';
import { createLoop } from '../../../../src/game/game/loop';
import { prepareReview } from '../../../../src/game/game/reviewStart';
import { createStartState } from '../../../../src/game/game/startState';
import type { GameOptions } from '../../../../src/game/game/types';
import { DEFAULT_SETTINGS } from '../../../../src/game/hud/state';
import { destroySim } from '../../../../src/sim/create';
import { observeWorld } from '../../../../src/sim/observations';
import { step } from '../../../../src/sim/step';
import { type Actions, noActions } from '../../../../src/sim/world/actions';
import type { Sim } from '../../../../src/sim/world/sim';

const PLAY: CloseView = { x: 0, y: 0.9, z: 0, azimuth: 0.78, pitch: 0.87, distance: 15.5 };
const FRAME = 1000 / 60;

let held: number[] = [];
let stick = 0;
let view: EventTarget;
let canvas: EventTarget;
let input: InputState;
let sim: Sim;
let now = 0;
let next: ((t: number) => void) | null = null;

const newSim = () =>
  createStartState(
    {
      review: entranceReviews[0] as Review,
      settings: DEFAULT_SETTINGS,
      seed: 1,
      scene: null,
      testMode: false,
      rawSave: null,
    } as unknown as GameOptions,
    prepareReview,
  ).sim;

/** Everything of a world that a fight can change. */
const state = (of: Sim) => {
  const { enemies, players, projectiles, corpses, drops, tick } = observeWorld(of);
  // Ids name the world they are in; two worlds never share them.
  return JSON.stringify([tick, enemies, players, projectiles, corpses, drops], (name, value) =>
    name === 'id' ? undefined : value,
  );
};

const event = (type: string, more: object) => Object.assign(new Event(type), more);
const key = (type: 'keydown' | 'keyup', code: string) => view.dispatchEvent(event(type, { code, key: '' }));
const mouse = (type: 'pointerdown' | 'pointerup', button = 0) =>
  (type === 'pointerdown' ? canvas : view).dispatchEvent(event(type, { button, clientX: 5, clientY: 5 }));

const pad = (buttons: number[], up = 0) => {
  held = buttons;
  stick = up;
};

beforeEach(() => {
  held = [];
  stick = 0;
  now = 1000;
  view = new EventTarget();
  canvas = new EventTarget();
  vi.stubGlobal('window', view);
  vi.stubGlobal('document', { body: {}, activeElement: null, visibilityState: 'visible' });
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => {
    next = f;
    return 1;
  });
  vi.stubGlobal('navigator', {
    getGamepads: () => [
      {
        connected: true,
        mapping: 'standard',
        axes: [0, stick, 0, 0],
        buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: held.includes(i), value: 0 })),
      },
    ],
  });
  Object.assign(canvas, { getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) });
  input = createInput(canvas as unknown as HTMLElement);
  sim = newSim();
});
afterEach(() => {
  input.dispose();
  destroySim(sim);
  vi.unstubAllGlobals();
});

/** The real loop, input, rule and simulation. Only what draws is replaced. */
function play(settings = { reducedMotion: false, reduceFlashing: false }) {
  const flow = createFlow(true);
  const actions: Actions = noActions();
  const sounds: string[] = [];
  const attacks: boolean[] = [];
  const steps: Actions[] = [];
  const panel = { open: false };
  const names: number[] = [];
  let walks = true;
  const release = () => {
    actions.attack = false;
    actions.moveX = actions.moveZ = 0;
  };
  const entrance = createBossEntrances({
    sim,
    rig: { view: PLAY, arrivalProgress: 1 },
    input,
    audio: { entrance: (name) => void sounds.push(name) },
    settings: () => settings,
    playing: () => flow.state === 'playing' && !panel.open,
    wanted: true,
    releaseControls: release,
    nameplate: {
      write() {},
      rehearse: () => true,
      show: (opacity) => void names.push(opacity),
      dispose() {},
    },
  });
  const loop = createLoop({
    sim,
    flow,
    input,
    hud: { capturesInput: () => panel.open, panelOpen: () => panel.open },
    audio: null,
    queue: [],
    viewport: { adapt: () => false, pause() {} },
    statsOverlay: {},
    autoplay: { enabled: false },
    terminal: { captured: false },
    playerInput: {
      actions,
      read() {
        input.pollGamepad();
        const { boss, hero } = who();
        const apart = Math.hypot(boss.x - hero.x, boss.z - hero.z);
        actions.moveX = walks ? (boss.x - hero.x) / apart : 0;
        actions.moveZ = walks ? (boss.z - hero.z) / apart : 0;
        actions.attack = input.leftHeld || input.held('attack') || input.pad.attack;
        actions.dodge = input.pressed('dodge') || input.pad.dodgePressed;
      },
      takeLatched() {},
      pause: release,
      release,
    },
    feedback: { holds: () => false },
    levels: { built: true, rebuilding: false },
    steps: {
      run: (a: Actions) => {
        attacks.push(a.attack || a.dodge);
        steps.push({ ...a });
        step(sim, a);
      },
    },
    saving: { played() {} },
    halted: entrance.hold,
    present: (_: number, dt: number) => entrance.frame(who().hero, dt),
    disposed: () => false,
    onFatal: (reason: unknown) => {
      throw reason;
    },
  } as unknown as Parameters<typeof createLoop>[0]);
  loop.start();
  const frame = () => {
    now += FRAME;
    const callback = next;
    next = null;
    callback?.(now);
  };
  const until = (done: () => boolean, most = 600) => {
    let frames = 0;
    while (!done() && frames < most) {
      frame();
      frames++;
    }
    expect(done(), `after ${frames} frames`).toBe(true);
    return (frames * FRAME) / 1000;
  };
  const wait = (seconds: number) => {
    for (let i = 0; i < Math.round((seconds * 1000) / FRAME); i++) frame();
  };
  return {
    entrance,
    until,
    wait,
    frame,
    sounds,
    attacks,
    steps,
    names,
    panel,
    stand() {
      walks = false;
    },
  };
}

function who() {
  const seen = observeWorld(sim);
  const at = (p: { x?: number | undefined; z?: number | undefined } | undefined) => ({
    x: p?.x ?? 0,
    z: p?.z ?? 0,
  });
  return {
    hero: at(seen.players[0]?.position),
    boss: at(seen.enemies.find((row) => row.boss)?.position),
    projectiles: seen.projectiles.length,
  };
}

describe('the entrance in the running game', () => {
  // Scenario: First sight
  test('halts at first sight, plays its sound once and never comes again', () => {
    const { entrance, until, wait, sounds, names } = play();
    until(() => entrance.running);
    expect(sounds).toEqual([]);
    const lasted = until(() => !entrance.running);
    expect(lasted).toBeGreaterThan(3);
    expect(lasted).toBeLessThan(5);
    expect(sounds).toEqual(['entrance_auditor']);
    expect(Math.max(...names)).toBe(1);
    expect(names.at(-1)).toBe(0);
    expect([entrance.view, entrance.posing, entrance.hud]).toEqual([null, null, 1]);
    wait(3);
    expect(sounds.length).toBe(1);
  });

  // Scenario: Attack in the air
  // Scenario: First boss of a session
  test('the places drawn behind the loading screen end where the camera will stand', () => {
    const game = play();
    const places = game.entrance.closeUps(who().hero);
    expect(places).toHaveLength(3);
    game.stand();
    const last = places[2] as CloseView;
    const { boss } = who();
    expect(Math.hypot(last.x - boss.x, last.z - boss.z)).toBeLessThan(0.01);
    expect(last.pitch).toBeLessThan(0.2);
    expect(last.distance).toBeLessThan(PLAY.distance);
  });

  test('what flies stands still and goes on from the same place', () => {
    const { entrance, until, frame } = play();
    until(() => entrance.running);
    // Two others have thrown something in the step before.
    step(sim, { ...noActions(), commands: [{ type: 'spawn_enemy', kind: 'heretic', count: 2, radius: 5 }] });
    for (let i = 0; i < 1200 && who().projectiles === 0; i++) step(sim, noActions());
    const flying = who().projectiles;
    expect(flying).toBeGreaterThan(0);
    const before = state(sim);
    until(() => !entrance.running);
    expect(state(sim)).toBe(before);
    frame();
    expect(state(sim)).not.toBe(before);
  });

  // Scenario: Same run
  test('the same inputs end in the same state with and without it', () => {
    const { until, entrance, wait, steps } = play();
    const twin = newSim();
    until(() => entrance.running);
    until(() => !entrance.running);
    wait(2);
    expect(steps.length).toBeGreaterThan(120);
    for (const actions of steps) step(twin, actions);
    const other = state(twin);
    destroySim(twin);
    expect(state(sim)).toBe(other);
  });

  // Scenario: Skip
  test.each<[string, () => void, () => void]>([
    ['a mouse click', () => mouse('pointerdown'), () => mouse('pointerup')],
    ['the attack key', () => key('keydown', 'KeyJ'), () => key('keyup', 'KeyJ')],
    ['the dodge key', () => key('keydown', 'Space'), () => key('keyup', 'Space')],
    ['a walking key', () => key('keydown', 'KeyW'), () => key('keyup', 'KeyW')],
    ['the trigger of a gamepad', () => pad([7]), () => pad([])],
    ['A on a gamepad', () => pad([0]), () => pad([])],
    ['the stick of a gamepad', () => pad([], -1), () => pad([])],
  ])('%s ends it within 0.3 s and does nothing else', (_, press, letGo) => {
    const { entrance, until, wait, attacks, stand } = play();
    until(() => entrance.running);
    stand();
    wait(1);
    attacks.length = 0;
    press();
    expect(until(() => !entrance.running)).toBeLessThanOrEqual(0.3);
    // Still held: it does not turn into an attack or a step.
    wait(0.5);
    expect(input.pad.moveY).toBe(0);
    expect(input.held('up')).toBe(false);
    letGo();
    wait(0.1);
    expect(attacks.length).toBeGreaterThan(20);
    expect(attacks.some(Boolean)).toBe(false);
  });

  test('a button pressed before the first 0.4 s, or held from the fight, does not skip', () => {
    const { entrance, until, wait } = play();
    mouse('pointerdown');
    held = [7];
    until(() => entrance.running);
    wait(0.1);
    key('keydown', 'Space');
    wait(1.5);
    expect(entrance.running).toBe(true);
    // Pressed anew it attacks again after the entrance.
    until(() => !entrance.running);
    mouse('pointerup');
    mouse('pointerdown');
    expect(input.leftHeld).toBe(true);
  });

  test('a panel ends it at once and the interface is back', () => {
    const { entrance, until, wait, panel, frame } = play();
    until(() => entrance.running);
    wait(1);
    expect(entrance.hud).toBe(0);
    panel.open = true;
    frame();
    expect([entrance.running, entrance.hud, entrance.view]).toEqual([false, 1, null]);
  });

  test('a dialogue that opens before the name appears delays the entrance and does not use it up', () => {
    const { entrance, until, wait, panel, frame, sounds } = play();
    until(() => entrance.running);
    wait(0.2);
    panel.open = true;
    for (let i = 0; i < 30; i++) frame();
    expect(entrance.running).toBe(false);
    expect(sounds.length).toBe(0);
    panel.open = false;
    frame();
    expect(entrance.running).toBe(true);
    until(() => !entrance.running);
    expect(sounds.length).toBe(1);
  });

  // Scenario: Reduced motion
  test('with Reduced motion the camera cuts, name and sound stay', () => {
    const { entrance, until, frame, sounds, names } = play({ reducedMotion: true, reduceFlashing: true });
    until(() => entrance.running);
    const seen = new Set<string>();
    while (entrance.running) {
      const { view: at } = entrance;
      if (at) seen.add([at.x, at.y, at.z, at.azimuth, at.pitch, at.distance].map((v) => v.toFixed(4)).join());
      frame();
    }
    // The close view and the view of play, nothing between them.
    expect(seen.size).toBe(2);
    expect(sounds.length).toBe(1);
    expect(Math.max(...names)).toBe(1);
  });
});
