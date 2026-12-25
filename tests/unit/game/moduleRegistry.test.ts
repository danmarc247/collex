import { afterEach, describe, expect, test, vi } from 'vitest';
import { loadModules, loadViews } from '../../../src/game/boot/registry';

const fail = vi.hoisted(() => ({ audio: false }));

vi.mock('../../../src/engine/audio', () => ({
  createAudioEngine: () => {
    if (fail.audio) throw new Error('no audio');
    return { kind: 'audio' };
  },
}));
const levels = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../../../src/game/view/level', () => ({
  createLevelView: levels.create,
}));
const actors = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('../../../src/game/view/actors', () => ({ createActorsView: actors.create }));
vi.mock('../../../src/game/story/narrator', () => ({
  createNarrator: (json: string, seed: number, saved: string | null) => ({ json, seed, saved }),
}));

const options = (warn = vi.fn()) => ({ testMode: true, seed: 7, story: 'saved', base: '/x/', warn });
const respond = (ok: boolean) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok, status: ok ? 200 : 404, text: async () => '{}' })),
  );

afterEach(() => {
  fail.audio = false;
  vi.unstubAllGlobals();
});

describe('loadModules', () => {
  test('wires story with seed and save, fetched relative to the base URL', async () => {
    respond(true);
    const m = await loadModules(options());
    expect(fetch).toHaveBeenCalledWith('/x/story/collex.json');
    expect(m.narrator).toEqual({ json: '{}', seed: 7, saved: 'saved' });
    expect(m.views).toHaveLength(2);
    expect(m.createParticles).toBe((await import('../../../src/game/view/fx/quarks')).createQuarksFx);
  });

  test('a view reload leaves audio, story and saves alone', async () => {
    respond(true);
    fail.audio = true;
    const warn = vi.fn();
    const next = await loadViews({ warn });
    expect(next).toHaveLength(2);
    expect(fetch).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  test('a module that fails is reported and left out, the rest still load', async () => {
    respond(false);
    fail.audio = true;
    const warn = vi.fn();
    const m = await loadModules(options(warn));
    expect(m.audio).toBeNull();
    expect(m.narrator).toBeNull();
    expect(m.views).toHaveLength(2);
    expect(warn.mock.calls.map((c) => c[0]).sort()).toEqual(['audio', 'story']);
  });

  test('the actors view is created once, survives level changes and prepares the boss and the kits of each level', async () => {
    respond(true);
    const dispose = vi.fn();
    const prepareBoss = vi.fn(async () => {});
    const prepare = vi.fn(async () => {});
    actors.create.mockReturnValue({
      ready: Promise.resolve(),
      prepareBoss,
      prepare,
      update: vi.fn(),
      dispose,
    });
    const m = await loadModules(options());
    const factory = m.views[1];
    if (!factory) throw new Error('no actors factory');
    const first = await factory({} as never, {} as never);
    first.dispose();
    await factory({} as never, {} as never);
    expect(actors.create).toHaveBeenCalledTimes(1);
    expect(prepareBoss).toHaveBeenCalledTimes(2);
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(dispose).not.toHaveBeenCalled();
    factory.release?.();
    factory.release?.();
    expect(dispose).toHaveBeenCalledTimes(1);
  });
});

test('aborting a level factory releases its view while the sector chunk is still pending', async () => {
  const dispose = vi.fn();
  let resolve!: () => void;
  const ready = new Promise<void>((finish) => {
    resolve = finish;
  });
  levels.create.mockReturnValueOnce({ ready, dispose });
  const [make] = await loadViews({ warn: vi.fn() });
  if (!make) throw new Error('missing level factory');
  const controller = new AbortController();
  const preparing = make({} as never, {} as never, controller.signal);
  controller.abort();
  const count = dispose.mock.calls.length;
  resolve();
  await expect(preparing).rejects.toMatchObject({ name: 'AbortError' });
  expect(count).toBe(1);
  expect(dispose).toHaveBeenCalledOnce();
});
