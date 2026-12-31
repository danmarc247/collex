import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFlow } from '../../../src/game/flow';
import { createLoop } from '../../../src/game/game/loop';
import { createScreenFeedback } from '../../../src/game/game/screenFeedback';
import { GAME } from '../../../src/game/game/tuning.data';
import { STEP } from '../../../src/sim/world/sim';

type Deps = Parameters<typeof createLoop>[0];

describe('the real-time loop', () => {
  let now = 0;
  let next: ((t: number) => void) | null = null;
  beforeEach(() => {
    now = 1000;
    vi.stubGlobal('performance', { now: () => now });
    vi.stubGlobal('document', { visibilityState: 'visible' });
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => {
      next = f;
      return 1;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const setup = (over: Partial<Record<keyof Deps, unknown>> = {}) => {
    const run = vi.fn();
    const present = vi.fn();
    const played = vi.fn();
    const onFatal = vi.fn();
    const loop = createLoop({
      sim: { level: { theme: 'hub', depth: 0, zoneId: '' } },
      flow: createFlow(true),
      input: { pressed: () => false, pointer: {}, endFrame() {} },
      hud: { capturesInput: () => false },
      audio: null,
      queue: [],
      viewport: { adapt: () => false, pause() {} },
      statsOverlay: {},
      autoplay: { enabled: false },
      terminal: { captured: false },
      playerInput: { read() {}, takeLatched() {}, actions: {} },
      feedback: { holds: () => false },
      levels: { built: true, rebuilding: false },
      steps: { run },
      saving: { played },
      present,
      disposed: () => false,
      onFatal,
      ...over,
    } as unknown as Deps);
    loop.start();
    const frame = (ms: number) => {
      now += ms;
      const callback = next;
      next = null;
      callback?.(now);
    };
    return { run, present, played, onFatal, frame };
  };

  test('title frames cannot lower the resolution of the first playable scene', () => {
    const viewport = { adapt: vi.fn(() => false), pause: vi.fn() };
    const flow = { state: 'title' };
    const { frame, onFatal } = setup({ flow, viewport });
    for (let i = 0; i < 15; i++) frame(60);
    expect(viewport.adapt).not.toHaveBeenCalled();
    flow.state = 'playing';
    frame(17);
    expect(onFatal).not.toHaveBeenCalled();
    expect(viewport.adapt).toHaveBeenCalledWith(17);
  });

  // Scenario: Attack click
  test('Collapse suppresses held attacks, movement, inventory and terminal input', () => {
    const click = vi.fn();
    const toggleInventory = vi.fn();
    const release = vi.fn();
    const { frame, run, onFatal } = setup({
      collapsing: () => true,
      hud: { capturesInput: () => true, toggleInventory },
      terminal: { captured: true, click },
      input: { pressed: () => true, leftPressed: true, endFrame() {} },
      playerInput: { actions: { attack: true, moveX: 1 }, release },
    });
    frame(20);
    expect(onFatal).not.toHaveBeenCalled();
    expect(release).toHaveBeenCalledOnce();
    expect(click).not.toHaveBeenCalled();
    expect(toggleInventory).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ attack: false, moveX: 0, moveTo: null }));
  });

  test('only frames in which the game is played count for the slow-game notice', () => {
    const speed = vi.fn();
    const state = { collapsing: false, captured: false };
    const flow = createFlow(true);
    const levels = { built: true, rebuilding: false };
    const { frame } = setup({
      slowGame: { frame: speed },
      flow,
      levels,
      collapsing: () => state.collapsing,
      hud: { capturesInput: () => state.captured },
      playerInput: { read() {}, pause() {}, release() {}, takeLatched() {}, actions: {} },
    });
    const played = () => {
      frame(70);
      return speed.mock.lastCall;
    };
    expect(played()).toEqual([70, true]);
    levels.rebuilding = true;
    expect(played()).toEqual([70, false]);
    levels.rebuilding = false;
    state.captured = true;
    expect(played()).toEqual([70, false]);
    state.captured = false;
    state.collapsing = true;
    expect(played()).toEqual([70, false]);
    state.collapsing = false;
    vi.stubGlobal('document', { visibilityState: 'hidden' });
    expect(played()).toEqual([70, false]);
    vi.stubGlobal('document', { visibilityState: 'visible' });
    flow.send({ type: 'PAUSE' });
    expect(played()).toEqual([70, false]);
    flow.send({ type: 'RESUME' });
    expect(played()).toEqual([70, true]);
  });

  test.each([
    ['inventory', 'toggleInventory'],
    ['skills', 'toggleSkillLoadout'],
    ['map', 'toggleTacticalMap'],
    ['atlas', 'toggleWorldAtlas'],
  ])('a press of %s that reaches the game, such as a mouse side button, calls %s', (action, toggle) => {
    const hud = {
      capturesInput: () => false,
      panelOpen: () => false,
      toggleInventory: vi.fn(),
      toggleSkillLoadout: vi.fn(),
      toggleTacticalMap: vi.fn(),
      toggleWorldAtlas: vi.fn(),
    };
    const { frame, onFatal } = setup({
      hud,
      input: { pressed: (a: string) => a === action, pointer: {}, endFrame() {} },
    });
    frame(20);
    expect(onFatal).not.toHaveBeenCalled();
    const called = Object.entries(hud).filter(([name, fn]) => name.startsWith('toggle') && 'mock' in fn);
    expect(
      called.filter(([, fn]) => (fn as ReturnType<typeof vi.fn>).mock.calls.length).map(([n]) => n),
    ).toEqual([toggle]);
  });

  test('runs whole steps of 1/60 s and hands the rest to the picture', () => {
    const { run, present, frame } = setup();
    frame(10);
    expect(run).toHaveBeenCalledTimes(0);
    expect(present.mock.lastCall?.[0]).toBeCloseTo(0.01 / STEP);
    frame(10);
    expect(run).toHaveBeenCalledTimes(1);
    expect(present.mock.lastCall?.[0]).toBeCloseTo((0.02 - STEP) / STEP);
  });

  test('a long pause runs at most three steps, drops the rest, and still counts as time for saving', () => {
    const { run, present, played, frame } = setup();
    frame(5000);
    expect(run).toHaveBeenCalledTimes(GAME.maxStepsPerFrame);
    expect(present).toHaveBeenLastCalledWith(expect.closeTo(0), 0.1);
    expect(played).toHaveBeenLastCalledWith(5);
  });

  test.each([
    { event: 'a player hit', player: true, crit: false },
    { event: 'a critical strike', player: false, crit: true },
  ])('$event skips two frames without banking missed steps', ({ player, crit }) => {
    const feedback = createScreenFeedback({ rig: { addShake: vi.fn() }, reducedMotion: () => false });
    const { run, present, frame, onFatal } = setup({ feedback });
    feedback.handle([{ type: 'hit', target: 1, x: 0, z: 0, amount: 5, player, crit, killed: false }]);
    frame(16.7);
    frame(16.7);
    expect(run).not.toHaveBeenCalled();
    frame(16.7);
    expect(onFatal).not.toHaveBeenCalled();
    expect(present).toHaveBeenCalledTimes(3);
    expect(run).toHaveBeenCalledTimes(1);
    expect(present.mock.lastCall?.[0]).toBeCloseTo((0.0167 - STEP) / STEP);
  });

  test('a heavy hit holds the simulation while the picture goes on', () => {
    const { run, present, frame } = setup({ feedback: { holds: () => true } });
    frame(50);
    expect(run).not.toHaveBeenCalled();
    expect(present).toHaveBeenCalledTimes(1);
  });

  test('Half speed: a second of play is half a second of simulation, and saving goes by the clock', () => {
    const steps = (gameSpeed: number) => {
      const { run, played, frame } = setup({ pace: () => ({ gameSpeed, pausePanels: false }) });
      for (let i = 0; i < 50; i++) frame(20);
      expect(played.mock.calls.reduce((sum, [s]) => sum + s, 0)).toBeCloseTo(1);
      return run.mock.calls.length;
    };
    expect(Math.abs(steps(1) - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(steps(0.5) - 30)).toBeLessThanOrEqual(1);
  });

  test('Panel holds the game: only a command runs a step. Talk does not hold the game', () => {
    const state = { panel: true };
    const queue: unknown[] = [];
    const { run, frame } = setup({
      queue,
      pace: () => ({ gameSpeed: 1, pausePanels: true }),
      hud: { capturesInput: () => true, panelOpen: () => state.panel },
      playerInput: { pause() {}, takeLatched() {}, actions: {} },
    });
    frame(50);
    expect(run).not.toHaveBeenCalled();
    queue.push({ type: 'equip' });
    frame(20);
    expect(run).toHaveBeenCalledTimes(1);
    queue.length = 0;
    state.panel = false; // a talk captures input but is no panel
    frame(50);
    expect(run.mock.calls.length).toBeGreaterThan(1);
  });

  test('Start builds the level: the title builds none, leaving it travels behind the loading screen', () => {
    const travel = vi.fn(async () => {});
    const flow = createFlow(false);
    const { frame } = setup({ flow, levels: { built: false, rebuilding: false, travel } });
    frame(20);
    expect(travel).not.toHaveBeenCalled();
    flow.send({ type: 'START' });
    frame(20);
    expect(travel).toHaveBeenCalledOnce();
  });

  test('no step runs while a level is built', () => {
    const { run, present, frame } = setup({ levels: { built: true, rebuilding: true } });
    frame(50);
    expect(run).not.toHaveBeenCalled();
    expect(present).toHaveBeenLastCalledWith(1, 0.05);
  });

  test('device loss stops the next scheduled frame before steps, saves or rendering', () => {
    const fatal = new AbortController();
    const { frame, run, present, played } = setup({ fatalSignal: fatal.signal });
    frame(20);
    expect(next).not.toBeNull();
    fatal.abort(new Error('device lost'));
    frame(20);
    expect(next).toBeNull();
    expect(run).toHaveBeenCalledOnce();
    expect(played).toHaveBeenCalledOnce();
    expect(present).toHaveBeenCalledOnce();
  });

  test('a frame that fails ends the game with the reason and asks for no further frame', () => {
    const broken = new Error('broken');
    const { onFatal, frame } = setup({
      present: () => {
        throw broken;
      },
    });
    frame(16);
    expect(onFatal).toHaveBeenCalledWith(broken);
    expect(next).toBeNull();
  });
});
