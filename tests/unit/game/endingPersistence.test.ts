import { afterEach, expect, test, vi } from 'vitest';
import { createCollapseController } from '../../../src/game/collapse';
import { refusalPhase } from '../../../src/game/game/hudFrame';
import { createStoryFrame } from '../../../src/game/game/storyFrame';

afterEach(() => vi.unstubAllGlobals());

function session(testMode = false, useSaves = !testMode) {
  let ending = '';
  const persist = vi.fn();
  const start = vi.fn();
  const frame = createStoryFrame({
    testMode,
    useSaves,
    persist,
    sim: {},
    modules: { narrator: { ending: () => ending, update: () => [] } },
    collapse: { phase: 'idle', start },
    rig: {},
    pipeline: {},
    hudSync: {},
  } as unknown as Parameters<typeof createStoryFrame>[0]);
  const tell = (value: string) => {
    ending = value;
    frame([], { x: 0, z: 0 }, 1 / 60);
  };
  return { tell, persist, start };
}
function storage() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  return data;
}
test('Second ending: quiet and audit stay in order across runs, without duplicates', () => {
  const data = storage();
  for (const kind of ['quiet', 'audit', 'quiet']) {
    const { tell, persist, start } = session();
    tell('');
    tell(kind);
    expect(persist).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
    tell(kind);
    expect(start).toHaveBeenCalledOnce();
  }
  expect(JSON.parse(data.get('endings') ?? '[]')).toEqual(['quiet', 'audit']);
});
test('a loaded ending changes nothing; renewal is saved but is no refusal', () => {
  const data = storage();
  const { tell, persist, start } = session();
  tell('quiet');
  expect(persist).not.toHaveBeenCalled();
  tell('renewal');
  tell('renewal');
  expect(data.size).toBe(0);
  expect(persist).toHaveBeenCalledOnce();
  expect(start).not.toHaveBeenCalled();
});
test('test mode still plays Collapse without persisting character or ending', () => {
  const data = storage();
  const { tell, persist, start } = session(true);
  tell('');
  tell('courtesy');
  tell('courtesy');
  expect(start).toHaveBeenCalledOnce();
  expect(persist).not.toHaveBeenCalled();
  expect(data.size).toBe(0);
});
test('blocked history storage does not prevent the character save or Collapse', () => {
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('blocked');
    },
  });
  const { tell, persist, start } = session();
  tell('');
  tell('audit');
  tell('audit');
  expect(persist).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledOnce();
});

test('refusal waits for the closing lines, then uses 180 simulation steps before Collapse', () => {
  storage();
  let ending = '';
  let talking = true;
  let tick = 10;
  const persist = vi.fn();
  const collapse = {
    phase: 'idle',
    refusalStep: undefined as number | undefined,
    start: vi.fn(() => {
      collapse.phase = 'running';
    }),
    update: vi.fn(),
  };
  const frame = createStoryFrame({
    testMode: false,
    persist,
    sim: { level: { zoneId: 'wet_room_finale' }, world: { get: () => ({ tick }) } },
    modules: {
      narrator: {
        ending: () => ending,
        conversation: () => (talking ? { lines: [] } : null),
        update: () => [],
      },
    },
    collapse,
    rig: {},
    pipeline: {},
    hudSync: {},
  } as unknown as Parameters<typeof createStoryFrame>[0]);
  const draw = (t: number) => {
    tick = t;
    frame([], { x: 0, z: 0 }, 1 / 30);
    return collapse.refusalStep;
  };
  draw(10);
  ending = 'quiet';
  draw(11);
  expect(persist).toHaveBeenCalledOnce();
  expect(draw(600)).toBeUndefined();
  talking = false;
  expect(draw(601)).toBe(0);
  expect(draw(601)).toBe(0);
  expect(refusalPhase(draw(720))).toBe('hex');
  expect(refusalPhase(draw(721))).toBe('cursor');
  expect(draw(780)).toBe(179);
  expect(collapse.start).not.toHaveBeenCalled();
  expect(draw(781)).toBeUndefined();
  expect(collapse.phase).toBe('running');
  expect(collapse.update.mock.calls[0]?.[0]).toBe(0);
  draw(950);
  expect(collapse.start).toHaveBeenCalledOnce();
  expect(persist).toHaveBeenCalledOnce();
});

test('save-enabled test sessions persist the ending without writing account history', () => {
  const data = storage();
  const { tell, persist, start } = session(true, true);
  tell('');
  tell('quiet');
  tell('quiet');
  expect(persist).toHaveBeenCalledOnce();
  expect(start).toHaveBeenCalledOnce();
  expect(data.size).toBe(0);
});

/** The story frame with the real Collapse: the audit ending, its conversation closed outside the finale. */
function auditRun(echo: { speaker: string; line: string }[] = []) {
  let ending = '';
  const bark = vi.fn();
  const collapse = createCollapseController();
  const frame = createStoryFrame({
    testMode: true,
    persist: vi.fn(),
    sim: {},
    modules: {
      narrator: {
        ending: () => ending,
        update: () => [],
        conversation: () => null,
        collapse: () => echo,
      },
    },
    collapse,
    rig: { camera: { position: { set() {} }, updateProjectionMatrix() {}, lookAt() {} } },
    pipeline: { controls: {} },
    hudSync: { bark },
  } as unknown as Parameters<typeof createStoryFrame>[0]);
  const tell = (value: string) => {
    ending = value;
    frame([], { x: 0, z: 0 }, 1 / 60);
  };
  return { tell, collapse, bark };
}

test('Audit ending: the Collapse starts running once the closing conversation is closed', () => {
  const { tell, collapse } = auditRun();
  tell('');
  expect(collapse.phase).toBe('idle');
  tell('audit');
  tell('audit');
  expect(collapse.phase).toBe('running');
});

test("Audit echo: while the Collapse runs, the narrator's collapse lines are shown as barks", () => {
  const { tell, bark } = auditRun([{ speaker: 'gaffer', line: 'Hold this for me.' }]);
  tell('');
  tell('audit');
  expect(bark).not.toHaveBeenCalled();
  tell('audit');
  expect(bark).toHaveBeenCalledWith('gaffer', 'Hold this for me.');
});

test('Collapse echo lines are spaced across running phase only (max 6) and never fire in hold/prompt', () => {
  let ending = '';
  const bark = vi.fn();
  const collapseLineSpy = vi.fn(() => [{ speaker: 'k04', line: 'Turn off the rain.' }]);
  const collapse = createCollapseController();
  const frame = createStoryFrame({
    testMode: true,
    persist: vi.fn(),
    sim: {},
    modules: {
      narrator: {
        ending: () => ending,
        update: () => [],
        conversation: () => null,
        collapse: collapseLineSpy,
      },
    },
    collapse,
    rig: { camera: { position: { set() {} }, updateProjectionMatrix() {}, lookAt() {} } },
    pipeline: { controls: {} },
    hudSync: { bark },
  } as unknown as Parameters<typeof createStoryFrame>[0]);

  const stepFrame = (dt = 1 / 60) => frame([], { x: 0, z: 0 }, dt);
  stepFrame();
  ending = 'audit';
  stepFrame(); // reached
  stepFrame(); // starts collapse -> 1st running frame emits line #1

  expect(collapse.phase).toBe('running');
  expect(collapseLineSpy).toHaveBeenCalledTimes(1);

  // Next 6 seconds at 60 FPS (360 frames): must NOT spam narrator.collapse()
  for (let i = 0; i < 360; i++) stepFrame();
  expect(collapseLineSpy).toHaveBeenCalledTimes(1);

  // Run through the rest of the 48s running phase + 0.55s snap + 11s hold + 5s prompt (~3,600 frames)
  const phasesSeen = new Set<string>();
  const callsDuringHoldOrPrompt: number[] = [];
  for (let i = 0; i < 3600; i++) {
    const before = collapseLineSpy.mock.calls.length;
    stepFrame();
    phasesSeen.add(collapse.phase);
    if (collapse.phase !== 'running' && collapseLineSpy.mock.calls.length > before) {
      callsDuringHoldOrPrompt.push(i);
    }
  }
  expect(phasesSeen.has('hold')).toBe(true);
  expect(phasesSeen.has('prompt')).toBe(true);
  expect(callsDuringHoldOrPrompt).toEqual([]);
  expect(collapseLineSpy.mock.calls.length).toBeGreaterThanOrEqual(2);
  expect(collapseLineSpy.mock.calls.length).toBeLessThanOrEqual(6);
  expect(bark.mock.calls.length).toBe(collapseLineSpy.mock.calls.length);
  collapse.dispose();
});

test('Collapse echo schedule resets when collapse phase returns to idle', () => {
  const collapseLineSpy = vi.fn(() => [{ speaker: 'k04', line: 'Close the book.' }]);
  const bark = vi.fn();
  const collapse = {
    phase: 'running' as 'idle' | 'running' | 'hold' | 'prompt',
    start: vi.fn(),
    update: vi.fn(),
  };
  const frame = createStoryFrame({
    testMode: true,
    persist: vi.fn(),
    sim: {},
    modules: {
      narrator: {
        ending: () => 'audit',
        update: () => [],
        conversation: () => null,
        collapse: collapseLineSpy,
      },
    },
    collapse,
    rig: {},
    pipeline: {},
    hudSync: { bark },
  } as unknown as Parameters<typeof createStoryFrame>[0]);

  // Emit all 6 echoes across 48s.
  for (let i = 0; i < 60; i++) frame([], { x: 0, z: 0 }, 1);
  expect(collapseLineSpy).toHaveBeenCalledTimes(6);

  // Return to idle -> schedule resets; re-entering running emits again.
  collapse.phase = 'idle';
  frame([], { x: 0, z: 0 }, 1 / 60);
  collapse.phase = 'running';
  frame([], { x: 0, z: 0 }, 1 / 60);
  expect(collapseLineSpy).toHaveBeenCalledTimes(7);
});
