import { expect, test } from 'vitest';
import { createHubSoundscape } from '../../src/engine/audio/hubSoundscape';

test('a hub soundscape disposed while it unlocks stays locked and reports no success', async () => {
  const ctx = new AudioContext();
  let resume!: () => void;
  Object.defineProperty(ctx, 'state', { get: () => 'suspended' });
  ctx.resume = () => new Promise<void>((done) => (resume = done));
  const hub = createHubSoundscape({ context: ctx, testMode: false });
  const unlocking = hub.unlock();
  hub.dispose();
  resume();
  try {
    expect(await unlocking).toBe(false);
    expect(hub.unlocked).toBe(false);
  } finally {
    await ctx.close();
  }
});
