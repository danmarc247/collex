import { expect, test, vi } from 'vitest';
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

test('owner music waits for unlock, reports one mismatch, and routes through the shared master', async () => {
  const { createScoreSession } = await import('../../src/game/game/scoreSession');
  const ctx = new OfflineAudioContext(1, rate * 4, rate);
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const read = vi.fn(async (name: string) => {
    const buffer = ctx.createBuffer(1, rate * (name.includes('combat') ? 40 : 45), rate);
    buffer.getChannelData(0).fill(1);
    return buffer;
  });
  const session = createScoreSession(master, slots, ['sector_2.calm.mp3', 'sector_2.combat.mp3'], read);
  try {
    const frame = {
      scene: 'foundry',
      tileset: '',
      combat: 0,
      unlocked: false,
      collapse: false,
      menu: false,
      dialogue: false,
      volume: 1,
      bossDistance: Infinity,
    };
    await session.update(frame, 1);
    expect(read).not.toHaveBeenCalled();
    frame.unlocked = true;
    await session.update(frame, 1);
    expect(read).toHaveBeenCalledTimes(2);
    frame.combat = 1;
    await session.update(frame, 0.5);
    await session.update(frame, 0.5);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('sector_2'));
    expect(session.status()).toMatch(/sector_2.*combat.*0.3.*1.*0.*16.32 MB.*mismatch/);
    const output = await ctx.startRendering();
    expect(output.getChannelData(0)[rate * 3]).toBeCloseTo(0.65, 2);
  } finally {
    session.dispose();
    warn.mockRestore();
  }
});

test('empty music folder creates no sources and reads no files across scenes', async () => {
  const { createScoreSession } = await import('../../src/game/game/scoreSession');
  const ctx = new OfflineAudioContext(1, rate, rate);
  const create = vi.spyOn(ctx, 'createBufferSource');
  const read = vi.fn(async () => null);
  const session = createScoreSession(ctx.destination, slots, [], read);
  for (const scene of ['hub', 'tenement', 'foundry', 'stacks']) {
    await session.update(
      {
        scene,
        tileset: '',
        combat: 1,
        unlocked: true,
        collapse: false,
        menu: false,
        dialogue: false,
        volume: 1,
        bossDistance: Infinity,
      },
      1,
    );
  }
  expect(create).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
  session.dispose();
});
