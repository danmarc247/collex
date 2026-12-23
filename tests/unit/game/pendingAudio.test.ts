import { expect, test, vi } from 'vitest';
import { guardPendingAudio } from '../../../src/game/boot/pendingAudio';

test('renderer failure before module load disposes a late audio context once', async () => {
  const boot = new AbortController();
  const audio = { dispose: vi.fn() };
  let finish!: (value: { audio: typeof audio }) => void;
  const loading = new Promise<{ audio: typeof audio }>((resolve) => {
    finish = resolve;
  });
  guardPendingAudio(loading, boot.signal);
  boot.abort();
  boot.abort();
  expect(audio.dispose).not.toHaveBeenCalled();
  finish({ audio });
  await loading;
  expect(audio.dispose).toHaveBeenCalledOnce();
});

test('after handoff the game owns its audio context', async () => {
  const boot = new AbortController();
  const audio = { dispose: vi.fn() };
  const loading = Promise.resolve({ audio });
  const handOver = guardPendingAudio(loading, boot.signal);
  await loading;
  handOver();
  boot.abort();
  await loading;
  expect(audio.dispose).not.toHaveBeenCalled();
});
