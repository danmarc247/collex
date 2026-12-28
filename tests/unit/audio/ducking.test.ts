/** When the ambience ducks and when the sound wakes up (openspec/specs/audio-ducking). */
import { afterEach, expect, test, vi } from 'vitest';
import { AudioEngineCore } from '../../../src/engine/audio/engine';
import { createHubSoundscape } from '../../../src/engine/audio/hubSoundscape';
import { createFlow } from '../../../src/game/flow';
import { bindUiAudio, menuOpen } from '../../../src/game/game/audioMix';
import { createFlowIntents } from '../../../src/game/game/intents/flow';
import { createOverlayController } from '../../../src/game/hud/overlayMachine';
import { createSim, destroySim } from '../../../src/sim/create';

afterEach(() => vi.unstubAllGlobals());

/** The real unlock() over a context that browsers have not let start yet. */
function suspendedEngine() {
  const context = {
    state: 'suspended',
    suspend: async () => {},
    resume: vi.fn(async () => {
      context.state = 'running';
    }),
  };
  const engine = Object.assign(Object.create(AudioEngineCore.prototype), {
    context,
    disposed: false,
    paused: false,
    _unlocked: false,
    unlocking: null,
  }) as AudioEngineCore;
  return { engine, context };
}

test('Plain play: playing with no panel open is not a menu', () => {
  const overlay = createOverlayController();
  expect(menuOpen(overlay.capturesInput('playing'), 'playing')).toBe(false);
  expect(menuOpen(overlay.capturesInput('paused'), 'paused')).toBe(true);
  overlay.send({ type: 'OPEN', overlay: 'inventory' });
  expect(menuOpen(overlay.capturesInput('playing'), 'playing')).toBe(true);
});

test('Click on title: a click anywhere unlocks the audio and the context resumes', async () => {
  vi.stubGlobal('window', new EventTarget());
  const { engine, context } = suspendedEngine();
  const unbind = bindUiAudio(engine, false);
  expect(context.resume).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('pointerdown'));
  await vi.waitFor(() => expect(engine.unlocked).toBe(true));
  expect(context.state).toBe('running');
  unbind();
});

test('Start from a slot: starting or resuming play unlocks a suspended context', async () => {
  const sim = createSim({ seed: 7 });
  const { engine, context } = suspendedEngine();
  const flow = createFlow(false);
  expect(flow.state).toBe('title');
  createFlowIntents({
    sim,
    flow,
    testMode: true,
    audio: engine,
    session: { hasProgress: () => true },
    saving: { begin: () => true, persist: async () => true },
    levels: () => ({ built: true, travel: async () => {} }),
  } as unknown as Parameters<typeof createFlowIntents>[0]).flow('start');
  await vi.waitFor(() => expect(engine.unlocked).toBe(true));
  expect(context.resume).toHaveBeenCalledOnce();
  destroySim(sim);
});

test('Disposed during unlock: the hub soundscape stays locked', async () => {
  /** A context whose resume() is answered only when the test says so. */
  const anything = (): unknown =>
    new Proxy(
      Object.assign(() => {}, {} as Record<string | symbol, unknown>),
      {
        get: (t, p) => {
          if (p === 'then') return undefined;
          t[p as never] ??= anything() as never;
          return t[p as never];
        },
        apply: () => anything(),
      },
    );
  for (const node of [
    'AudioBufferSource',
    'BiquadFilter',
    'Convolver',
    'Delay',
    'DynamicsCompressor',
    'Gain',
    'Oscillator',
    'StereoPanner',
  ])
    vi.stubGlobal(
      `${node}Node`,
      class {
        constructor() {
          // biome-ignore lint/correctness/noConstructorReturn: every property and method of it answers
          return anything() as object;
        }
      },
    );
  let resumed = () => {};
  const ctx = new Proxy(
    {
      state: 'suspended',
      sampleRate: 8000,
      currentTime: 0,
      resume: () => new Promise<void>((done) => (resumed = done)),
      createBuffer: (_c: number, length: number) => {
        const data = new Float32Array(length);
        return { length, getChannelData: () => data };
      },
    } as Record<string | symbol, unknown>,
    {
      get: (t, p) => {
        t[p] ??= anything();
        return t[p];
      },
    },
  ) as unknown as AudioContext;
  const ctrl = createHubSoundscape({ context: ctx, testMode: false });
  const unlocking = ctrl.unlock();
  ctrl.dispose();
  resumed();
  await expect(unlocking).resolves.toBe(false);
  expect(ctrl.unlocked).toBe(false);
});

test('AudioEngineCore.unlock() deduplicates concurrent resume() calls and suspends back if paused mid-unlock', async () => {
  let resolveResume!: () => void;
  const context = {
    state: 'suspended',
    suspend: vi.fn(async () => {
      context.state = 'suspended';
    }),
    resume: vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveResume = () => {
            context.state = 'running';
            resolve();
          };
        }),
    ),
  };
  const engine = Object.assign(Object.create(AudioEngineCore.prototype), {
    context,
    disposed: false,
    paused: false,
    _unlocked: false,
    unlocking: null,
    errors: 0,
  }) as AudioEngineCore;

  // Concurrent unlock() calls while first resume() is in flight must call context.resume() only once.
  const p1 = engine.unlock();
  const p2 = engine.unlock();
  expect(context.resume).toHaveBeenCalledTimes(1);

  // Tab hidden / collapse starts while resume() is in flight.
  engine.setPaused(true);
  expect(context.suspend).toHaveBeenCalledTimes(1);

  // Now the earlier resume() finishes and flips context.state to 'running' despite paused === true.
  resolveResume();
  await Promise.all([p1, p2]);

  // Engine must suspend the context back so background audio does not keep playing while paused.
  expect(context.suspend).toHaveBeenCalledTimes(2);
  expect(context.state).toBe('suspended');
});
