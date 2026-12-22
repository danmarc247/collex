import { expect, test } from 'vitest';
import { createStemPlayer } from '../../src/engine/audio/musicPlayer';
import { initialScore, nextMusicState, slotFor } from '../../src/game/musicDirector';

const facts = { scene: 'tenement', combat: 0, unlocked: true, available: true, collapse: false };
const calm = nextMusicState(initialScore, facts, 0);
const combat = nextMusicState(calm, { ...facts, combat: 0.5 }, 0.5);
const { slots } = await (await fetch('/music/manifest.json')).json();
const slot = slotFor(slots, 'tenement', 'corroded_noir');
const rate = 48000;
async function setup(stem: string) {
  const ctx = new OfflineAudioContext(1, 14 * rate, rate);
  const player = createStemPlayer(ctx, async (file) => {
    const b = ctx.createBuffer(1, rate, rate);
    if (file.includes(stem)) b.getChannelData(0).fill(1);
    return b;
  });
  player.setVolume(1, 1);
  await player.playSlot(slot, calm);
  const paused = ctx.suspend(10);
  const rendered = ctx.startRendering();
  await paused;
  return {
    player,
    async finish() {
      await ctx.resume();
      const samples = (await rendered).getChannelData(0);
      return (offset: number) => samples[Math.round((10 + offset) * rate)];
    },
  };
}
test('combat stem rises linearly from silence in 1.5 seconds', async () => {
  const { player, finish } = await setup('.combat.');
  player.setState(combat);
  const sample = await finish();
  expect(sample(-0.1)).toBeCloseTo(0);
  expect(sample(0.75)).toBeCloseTo(0.5);
  expect(sample(1.5)).toBeCloseTo(1);
});
test('collapse reaches silence in 350 ms and cannot restart', async () => {
  const { player, finish } = await setup('.calm.');
  player.setState(nextMusicState(calm, { ...facts, collapse: true }, 0));
  player.setState(combat);
  const sample = await finish();
  expect(sample(-0.1)).toBeCloseTo(1);
  expect(sample(0.175)).toBeCloseTo(0.5);
  expect(sample(0.35)).toBeCloseTo(0);
  expect(sample(3)).toBeCloseTo(0);
});
test('dialogue duck covers 63 percent of the change in 250 ms', async () => {
  const { player, finish } = await setup('.calm.');
  player.setDuck(true, false);
  const sample = await finish();
  expect(sample(0.25)).toBeCloseTo(0.4 + 0.6 / Math.E);
  expect(sample(3)).toBeCloseTo(0.4);
});
