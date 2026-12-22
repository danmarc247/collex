import { afterEach, expect, test, vi } from 'vitest';
import { createStoryFrame } from '../../../src/game/game/storyFrame';

afterEach(() => vi.unstubAllGlobals());

function session(testMode = false) {
  let ending = '';
  const persist = vi.fn();
  const start = vi.fn();
  const frame = createStoryFrame({
    testMode,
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
test('loaded endings and renewal leave refusal history alone', () => {
  const data = storage();
  const { tell, persist, start } = session();
  tell('quiet');
  tell('renewal');
  expect(data.size).toBe(0);
  expect(persist).not.toHaveBeenCalled();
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
