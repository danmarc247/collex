import * as THREE from 'three/webgpu';
import { expect, test, vi } from 'vitest';
import { createGame } from '../../src/game/game';
import type { ViewFactory } from '../../src/game/game/modules';
import { DEFAULT_SETTINGS } from '../../src/game/hud/state';
import { ensureBuiltInSectorsRegistered } from '../../src/sim/sectors/registerBuiltInSectors';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test.each(['abort', 'reject'])('initial view %s releases pending startup and late results', async (mode) => {
  ensureBuiltInSectorsRegistered();
  const canvas = document.createElement('canvas');
  const hudRoot = document.createElement('div');
  document.body.append(canvas, hudRoot);
  const renderer = new THREE.WebGPURenderer({ canvas, forceWebGL: true });
  await renderer.init();
  const lifetime = new AbortController();
  const started = deferred<AbortSignal | undefined>();
  const pending = deferred<void>();
  const failure = new Error('initial build ended');
  const dispose = vi.fn();
  const release = vi.fn();
  const factory: ViewFactory = Object.assign(
    async (_ctx: unknown, _sim: unknown, signal?: AbortSignal) => {
      started.resolve(signal);
      await pending.promise;
      return { update: vi.fn(), dispose };
    },
    { release },
  );
  const game = createGame({
    canvas,
    hudRoot,
    renderer,
    backend: 'webgl2',
    testMode: true,
    seed: 7,
    scene: 'hub',
    settings: { ...DEFAULT_SETTINGS },
    rawSave: undefined,
    recovery: { kind: 'restored', level: 3, savedAt: 0 },
    modules: { audio: null, narrator: null, views: [factory] },
    showFps: false,
    quality: 'low',
    onFatal: vi.fn(),
    fatalSignal: lifetime.signal,
  });
  try {
    const signal = await Promise.race([
      started.promise,
      game.then(() => {
        throw Error('missing view');
      }),
    ]);
    expect(hudRoot.childElementCount).toBeGreaterThan(0);
    expect(document.querySelector('[data-testid=save-notice]')).not.toBeNull();
    if (mode === 'abort') {
      lifetime.abort(failure);
      expect(signal?.aborted).toBe(true);
      expect(hudRoot.childElementCount).toBe(0);
      pending.resolve();
    } else pending.reject(failure);
    await expect(game).rejects.toBe(failure);
    expect(hudRoot.childElementCount).toBe(0);
    expect(document.querySelector('[data-testid=save-notice]')).toBeNull();
    expect(release).toHaveBeenCalledOnce();
    expect(dispose).toHaveBeenCalledTimes(mode === 'abort' ? 1 : 0);
  } finally {
    pending.resolve();
    await game.then(
      (g) => g.dispose(),
      () => {},
    );
    await renderer.dispose();
    canvas.remove();
    hudRoot.remove();
  }
});
