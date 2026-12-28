import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Flow } from '../../../src/game/flow';
import { watchPage } from '../../../src/game/game/pageEvents';

let page: EventTarget;
beforeEach(() => {
  page = new EventTarget();
  vi.stubGlobal('window', page);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
});
afterEach(() => vi.unstubAllGlobals());

function watch(state: string, testMode = false) {
  const send = vi.fn();
  const stop = watchPage({
    flow: { state, send } as unknown as Flow,
    audio: null,
    collapse: { phase: 'idle' },
    testMode,
    persist: () => {},
  });
  return { send, stop };
}

test('Another window takes the keyboard: a running game pauses, a menu stays as it is', () => {
  const playing = watch('playing');
  const title = watch('title');
  const automated = watch('playing', true);
  page.dispatchEvent(new Event('blur'));
  expect(playing.send.mock.calls).toEqual([[{ type: 'PAUSE' }]]);
  expect(title.send).not.toHaveBeenCalled();
  expect(automated.send).not.toHaveBeenCalled();
  playing.stop();
  page.dispatchEvent(new Event('blur'));
  expect(playing.send).toHaveBeenCalledTimes(1);
});

test('Tab visibility pauses and resumes Collapse standalone audio during running phase without waking game audio', () => {
  const doc = document as unknown as EventTarget & { visibilityState: DocumentVisibilityState };
  const audio = { setPaused: vi.fn() };
  const collapse = { phase: 'running' as const, setPaused: vi.fn() };
  const stop = watchPage({
    flow: { state: 'playing', send: vi.fn() } as unknown as Flow,
    audio: audio as never,
    collapse,
    testMode: false,
    persist: () => {},
  });

  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(collapse.setPaused).toHaveBeenLastCalledWith(true);
  expect(audio.setPaused).not.toHaveBeenCalled();

  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(collapse.setPaused).toHaveBeenLastCalledWith(false);
  expect(audio.setPaused).not.toHaveBeenCalled();

  stop();
});
