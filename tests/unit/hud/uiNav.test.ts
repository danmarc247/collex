import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { InputState } from '../../../src/engine/input';
import { createLoop } from '../../../src/game/game/loop';
import { createPlayerInput } from '../../../src/game/game/playerInput';
import { createWorldTerminal } from '../../../src/game/game/worldTerminal';
import { dispatchMenuAction, registerNavHandler } from '../../../src/game/hud/uiNav';
import { noActions } from '../../../src/sim/world/actions';

function makeMockInput(overrides: Partial<InputState> = {}): InputState {
  const pad = {
    active: false,
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    attack: false,
    dodgePressed: false,
    interactPressed: false,
    stimPressed: false,
    skillPressed: [false, false, false, false] as [boolean, boolean, boolean, boolean],
    inventoryPressed: false,
    skillsPressed: false,
    mapPressed: false,
    atlasPressed: false,
    pausePressed: false,
    zoomCyclePressed: false,
    camTurn: 0,
  };
  return {
    capture: () => () => {},
    held: () => false,
    drain: () => {},
    pressed: () => false,
    pointer: { x: 0, y: 0, inside: true },
    leftHeld: false,
    leftPressed: false,
    rightHeld: false,
    rightPressed: false,
    shiftHeld: false,
    pad,
    pollGamepad: () => {},
    pollMenu: () => null,
    pollMenuScroll: () => ({ x: 0, y: 0 }),
    keyZoom: 0,
    readSkillActions: () => {},
    wheel: 0,
    orbitDrag: 0,
    gesture: false,
    setBindings: () => {},
    getBindings: () => ({}) as ReturnType<InputState['getBindings']>,
    endFrame: () => {},
    dispose: () => {},
    ...overrides,
  };
}

describe('input parity unit checks', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  // Scenario: Stationary mouse does not hijack keyboard-only aim
  test('stationary mouse inside canvas does not override WASD + J facing aim until mouse moves', () => {
    const heldSet = new Set<string>();
    const input = makeMockInput({
      held: (a) => heldSet.has(a),
      pressed: (a) => a === 'attack' && heldSet.has('attack'),
      pointer: { x: 0.9, y: -0.9, inside: true },
    });
    const groundPoint = vi.fn((_x: number, _y: number, out: { x: number; z: number }) => {
      out.x = 99;
      out.z = -99;
    });
    const pi = createPlayerInput({
      sim: {
        level: { theme: 'tenement', stations: [] },
        world: { query: () => [], queryFirst: () => undefined },
        player: null,
        p: { stats: {} },
      } as unknown as Parameters<typeof createPlayerInput>[0]['sim'],
      ctx: { hubOperators: [], hubCrew: [] } as unknown as Parameters<typeof createPlayerInput>[0]['ctx'],
      input,
      rig: {
        camera: { position: { x: 0, y: 10, z: 10 } },
        basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }),
        groundPoint,
        rotate: () => {},
        zoom: () => {},
      } as unknown as Parameters<typeof createPlayerInput>[0]['rig'],
      hero: {
        focus: { x: 10, z: 20 },
        pose: () => ({ x: 10, z: 20, angle: Math.PI / 2 }),
      } as unknown as Parameters<typeof createPlayerInput>[0]['hero'],
      flow: { send: () => {} } as unknown as Parameters<typeof createPlayerInput>[0]['flow'],
      hud: {
        toggleInventory: () => {},
        toggleSkillLoadout: () => {},
        toggleTacticalMap: () => {},
        toggleWorldAtlas: () => {},
      },
      terminal: { click: () => false, tryActivate: () => false },
      command: () => {},
      openNearStation: () => false,
    });

    // Establish initial stationary cursor coordinate
    input.pointer.x = 0.9;
    input.pointer.y = -0.9;
    pi.read(1 / 60);
    // Now play keyboard-only (W + J) without moving mouse
    heldSet.add('up');
    heldSet.add('attack');
    groundPoint.mockClear();
    pi.read(1 / 60);
    expect(groundPoint).not.toHaveBeenCalled();
    expect(pi.actions.aimX).toBeCloseTo(16, 4);
    expect(pi.actions.aimZ).toBeCloseTo(20, 4);

    // Moving mouse re-enables cursor aim
    input.pointer.x = 0.5;
    pi.read(1 / 60);
    expect(groundPoint).toHaveBeenCalledTimes(1);
    expect(pi.actions.aimX).toBe(99);
    expect(pi.actions.aimZ).toBe(-99);
  });

  test('stationary mouse retains cursor aim while strafing or casting skill1 until keyboard attack', () => {
    const heldSet = new Set<string>();
    const pressedSet = new Set<string>();
    const input = makeMockInput({
      held: (a) => heldSet.has(a),
      pressed: (a) => pressedSet.has(a),
      pointer: { x: 0.4, y: -0.2, inside: true },
    });
    const groundPoint = vi.fn((_x: number, _y: number, out: { x: number; z: number }) => {
      out.x = 42;
      out.z = -17;
    });
    const pi = createPlayerInput({
      sim: {
        level: { theme: 'tenement', stations: [] },
        world: { query: () => [], queryFirst: () => undefined },
        player: null,
        p: { stats: {} },
      } as unknown as Parameters<typeof createPlayerInput>[0]['sim'],
      ctx: { hubOperators: [], hubCrew: [] } as unknown as Parameters<typeof createPlayerInput>[0]['ctx'],
      input,
      rig: {
        camera: { position: { x: 0, y: 10, z: 10 } },
        basis: () => ({ fx: 0, fz: 1, rx: 1, rz: 0 }),
        groundPoint,
        rotate: () => {},
        zoom: () => {},
      } as unknown as Parameters<typeof createPlayerInput>[0]['rig'],
      hero: {
        focus: { x: 10, z: 20 },
        pose: () => ({ x: 10, z: 20, angle: Math.PI / 2 }),
      } as unknown as Parameters<typeof createPlayerInput>[0]['hero'],
      flow: { send: () => {} } as unknown as Parameters<typeof createPlayerInput>[0]['flow'],
      hud: {
        toggleInventory: () => {},
        toggleSkillLoadout: () => {},
        toggleTacticalMap: () => {},
        toggleWorldAtlas: () => {},
      },
      terminal: { click: () => false, tryActivate: () => false },
      command: () => {},
      openNearStation: () => false,
    });

    // Move mouse, then stop moving and strafe + cast skill1
    pi.read(1 / 60);
    heldSet.add('left');
    pressedSet.add('skill1');
    groundPoint.mockClear();
    pi.read(1 / 60);
    expect(groundPoint).toHaveBeenCalledTimes(1);
    expect(pi.actions.aimX).toBe(42);
    expect(pi.actions.aimZ).toBe(-17);

    // Pressing keyboard attack after keyboard movement switches to facing aim
    pressedSet.clear();
    pressedSet.add('attack');
    groundPoint.mockClear();
    pi.read(1 / 60);
    expect(groundPoint).not.toHaveBeenCalled();
    expect(pi.actions.aimX).toBeCloseTo(16, 4);
    expect(pi.actions.aimZ).toBeCloseTo(20, 4);
  });

  // Scenario: Unified menu navigation operates sliders, selects, tabs, and 2D grids
  test('dispatchMenuAction supports custom handlers and legacy next/previous aliases', () => {
    const received: string[] = [];
    const el = {
      hidden: false,
      contains: () => true,
      parentElement: null,
      setAttribute: () => {},
      removeAttribute: () => {},
      querySelectorAll: () => [],
    } as unknown as HTMLElement;
    const prevDoc = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      activeElement: el,
      querySelector: () => null,
    };
    try {
      const unregister = registerNavHandler(el, (action) => {
        if (action) received.push(action);
        return true;
      });
      dispatchMenuAction(el, 'next', () => {});
      dispatchMenuAction(el, 'previous', () => {});
      dispatchMenuAction(el, 'tabNext', () => {});
      expect(received).toEqual(['down', 'up', 'tabNext']);
      unregister();
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  });

  // Scenario: World terminal and collapse prompt accept gamepad and keyboard actions
  test('createLoop routes menuInput during collapse prompt and terminal.menuAction when terminal is captured', () => {
    let raf: FrameRequestCallback | null = null;
    const prevRaf = globalThis.requestAnimationFrame;
    const prevPerf = globalThis.performance;
    const prevDoc = (globalThis as { document?: unknown }).document;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      raf = cb;
      return 1;
    }) as typeof requestAnimationFrame;
    globalThis.performance = { now: () => 100 } as Performance;
    (globalThis as { document?: unknown }).document = { visibilityState: 'visible' };

    const menuCalls: number[] = [];
    const terminalActions: string[] = [];
    let collapsePrompt = true;
    let captured = false;

    const loop = createLoop({
      sim: {
        level: { theme: 'hub', depth: 0, zoneId: 'projection_sanctuary' },
      } as unknown as Parameters<typeof createLoop>[0]['sim'],
      collapsing: () => collapsePrompt,
      collapsePrompt: () => collapsePrompt,
      menuInput: (now) => menuCalls.push(now),
      flow: { state: 'playing', send: () => {} } as unknown as Parameters<typeof createLoop>[0]['flow'],
      input: makeMockInput({ pollMenu: () => 'activate' }),
      hud: {
        capturesInput: () => false,
        panelOpen: () => false,
        toggleInventory: () => {},
        toggleSkillLoadout: () => {},
        toggleTacticalMap: () => {},
        toggleWorldAtlas: () => {},
      },
      audio: null,
      queue: [],
      viewport: { adapt: () => false, pause: () => {}, scale: 1 } as unknown as Parameters<
        typeof createLoop
      >[0]['viewport'],
      statsOverlay: { setNote: () => {} },
      autoplay: { enabled: false, nextActions: () => noActions(), report: () => {}, dispose: () => {} },
      terminal: {
        get captured() {
          return captured;
        },
        hover: () => {},
        click: () => false,
        menuAction: (a) => terminalActions.push(a),
      },
      playerInput: {
        actions: noActions(),
        aim: { x: 0, z: 0 },
        cursor: { mode: 'hidden', talk: false, x: 0, z: 0 },
        read: () => {},
        takeLatched: () => {},
        takeSkills: () => {},
        castSlot: () => {},
        pickUp: () => false,
        pause: () => {},
        travel: () => {},
        halt: () => {},
        release: () => {},
      },
      feedback: { holds: () => false },
      levels: { built: true, rebuilding: false, travel: async () => {} } as unknown as Parameters<
        typeof createLoop
      >[0]['levels'],
      steps: { run: () => {} },
      saving: { played: () => {} },
      present: () => {},
      disposed: () => false,
      onFatal: (e) => {
        throw e;
      },
    });

    try {
      loop.start();
      (raf as FrameRequestCallback | null)?.(116);
      expect(menuCalls).toEqual([116]);
      expect(terminalActions).toEqual([]);

      collapsePrompt = false;
      captured = true;
      (raf as FrameRequestCallback | null)?.(132);
      expect(terminalActions).toEqual(['activate']);
    } finally {
      loop.stop();
      globalThis.requestAnimationFrame = prevRaf;
      globalThis.performance = prevPerf;
      (globalThis as { document?: unknown }).document = prevDoc;
      expect(typeof createWorldTerminal).toBe('function');
    }
  });
});
