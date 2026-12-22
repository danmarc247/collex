import { afterEach, expect, test, vi } from 'vitest';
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
