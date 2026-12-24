/** Scenarios "Panels from the gamepad": the real pad polling, game loop and HUD together. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createInput, type InputState } from '../../src/engine/input';
import { createFlow } from '../../src/game/flow';
import { createLoop } from '../../src/game/game/loop';
import { createPlayerInput } from '../../src/game/game/playerInput';
import { createHud, createHudStore, type Hud } from '../../src/game/hud';
import { playerPos, refSim } from '../unit/sim/helpers';

let held: number[] = [];
let host: HTMLElement;
let hud: Hud;
let input: InputState;
let frame: () => void;

beforeEach(() => {
  held = [];
  vi.spyOn(navigator, 'getGamepads').mockImplementation(() => [
    {
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, (_, i) => ({
        pressed: held.includes(i),
        value: held.includes(i) ? 1 : 0,
      })),
    } as unknown as Gamepad,
  ]);
  host = document.createElement('div');
  document.body.append(host);
  const store = createHudStore();
  hud = createHud(host, store, {
    command: () => {},
    flow: () => {},
    openStation: () => {},
    toggleInventory: () => {},
    settings: () => {},
    uiSound: () => {},
  });
  store.setState({ flow: 'playing' });
  input = createInput(document.createElement('canvas'));
  const sim = refSim();
  const flow = createFlow(true);
  const focus = playerPos(sim);
  const playerInput = createPlayerInput({
    sim,
    input,
    hud,
    flow,
    hero: { focus, pose: () => ({ ...focus, angle: 0 }) },
    rig: { basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }), rotate() {}, zoom() {} },
    ctx: {},
    terminal: { click: () => false, tryActivate: () => false },
    command: () => {},
    openNearStation: () => false,
  } as unknown as Parameters<typeof createPlayerInput>[0]);
  const loop = createLoop({
    sim,
    flow,
    hud,
    input,
    playerInput,
    // As the game wires it.
    menuInput(now: number) {
      const action = input.pollMenu(now);
      if (action) hud.menuAction(action);
    },
    viewport: { adapt: () => false, pause() {} },
    levels: { built: true },
    steps: { run() {} },
    present() {},
    feedback: { holds: () => false },
    terminal: { captured: false },
    autoplay: { enabled: false },
    saving: { played() {} },
    statsOverlay: { setNote() {} },
    queue: [],
    audio: null,
    disposed: () => false,
    onFatal: (error: unknown) => {
      throw error;
    },
  } as unknown as Parameters<typeof createLoop>[0]);
  // Only the loop's own callbacks are stepped by hand; the browser keeps its animation queue.
  let next: FrameRequestCallback = () => {};
  let now = performance.now();
  const schedule = (run: () => void) => {
    const mock = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      next = callback;
      return 1;
    });
    try {
      run();
    } finally {
      mock.mockRestore();
    }
  };
  schedule(loop.start);
  frame = () => {
    now += 17;
    schedule(() => next(now));
  };
});
afterEach(() => {
  input.dispose();
  hud.dispose();
  host.remove();
  vi.restoreAllMocks();
});

const overlay = () => host.querySelector('[data-testid=hud-root]')?.getAttribute('data-overlay');
/** Press the buttons for some frames, then let go for one. */
const tap = (...buttons: number[]) => {
  held = buttons;
  frame();
  held = [];
  frame();
};

test('Map from the gamepad: D-pad up opens the tactical map, and the same press moves no focus', () => {
  held = [12];
  frame();
  expect(overlay()).toBe('localMap');
  const focused = document.activeElement;
  // Held on for longer than the menu's repeat delay.
  for (let i = 0; i < 40; i++) frame();
  expect(document.activeElement).toBe(focused);
  expect(overlay()).toBe('localMap');
});

test.each([
  [11, 'skillLoadout'],
  [13, 'worldMap'],
  [8, 'inventory'],
])('pad button %i opens %s during play', (button, panel) => {
  tap(button);
  expect(overlay()).toBe(panel);
});

test('D-pad in a panel: D-pad down moves the focus and the world atlas stays closed', () => {
  tap(8);
  expect(overlay()).toBe('inventory');
  const focused = document.activeElement;
  tap(13);
  expect(document.activeElement).not.toBe(focused);
  expect(overlay()).toBe('inventory');
});
