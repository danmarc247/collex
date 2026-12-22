import { expect, test } from 'vitest';
import { slots } from '../../../public/music/manifest.json';
import { initialScore, nextMusicState, slotFor } from '../../../src/game/musicDirector';

const facts = { scene: 'tenement', combat: 0, unlocked: true, available: true, collapse: false };
const calm = nextMusicState(initialScore, facts, 0);
const combat = nextMusicState(calm, { ...facts, combat: 0.5 }, 0.5);

test('Corroded Noir tries tileset before Sector I, scene and default', () => {
  expect(slotFor(slots, 'tenement', 'corroded_noir')).toMatchObject({
    name: 'sector_1',
    calm: ['corroded_noir.calm.mp3', 'sector_1.calm.mp3', 'tenement.calm.mp3', 'default.mp3'],
  });
});
test('hub variant has no combat requests', () => {
  const hub = slotFor(slots, 'hub', 'hub_foundry');
  expect(hub.name).toBe('hub');
  expect(hub.calm[0]).toBe('hub_foundry.calm.mp3');
  expect(hub.combat).toEqual([]);
});
test('finale and later sectors override the shared stacks fallback', () => {
  expect(slotFor(slots, 'stacks', 'wet_room_finale').name).toBe('finale');
  expect(slotFor(slots, 'stacks', 'white_void').name).toBe('sector_4');
  expect(slotFor(slots, 'stacks', 'synaptic_cortex').name).toBe('sector_5');
});
test('walking into a fight requires half a second including at the threshold', () => {
  expect(combat).toMatchObject({ state: 'combat', gains: [0.3, 1, 0] });
  let s = calm;
  for (let i = 0; i < 29; i++) s = nextMusicState(s, { ...facts, combat: 0.35 }, 1 / 60);
  expect(s.state).toBe('calm');
  expect(nextMusicState(s, { ...facts, combat: 0.35 }, 1 / 60)).toEqual(combat);
});
test('only an awake boss within 30 metres overrides combat', () => {
  const fight = { ...facts, combat: 0.9, awakeBossDistance: 30 };
  expect(nextMusicState(combat, fight, 1)).toMatchObject({ state: 'boss', gains: [0, 0, 1] });
  expect(nextMusicState(combat, { ...fight, awakeBossDistance: 30.01 }, 1).state).toBe('combat');
});
test('flicker never triggers combat in ten seconds', () => {
  let s = calm;
  for (let i = 0; i < 600; i++) {
    s = nextMusicState(s, { ...facts, combat: i % 36 < 18 ? 0.4 : 0.1 }, 1 / 60);
    expect(s.state).toBe('calm');
  }
});
test('leaving combat takes three seconds', () => {
  let s = combat;
  for (let i = 0; i < 179; i++) s = nextMusicState(s, facts, 1 / 60);
  expect(s.state).toBe('combat');
  expect(nextMusicState(s, facts, 1 / 60)).toEqual(calm);
});
test('a dip pauses in the hold band without resetting progress', () => {
  const dip = nextMusicState(combat, { ...facts, combat: 0.1 }, 2);
  const held = nextMusicState(dip, { ...facts, combat: 0.2 }, 20);
  expect(held).toEqual(dip);
  expect(held.state).toBe('combat');
  expect(nextMusicState(held, facts, 1)).toEqual(calm);
});
test('unlock and files gate playback, collapse permanently silences the session', () => {
  for (const flag of [{ unlocked: false }, { available: false }])
    expect(nextMusicState(combat, { ...facts, ...flag }, 1).state).toBe('silent');
  for (const scene of ['title', 'hub'])
    expect(nextMusicState(combat, { ...facts, scene }, 1).state).toBe(scene);
  const end = nextMusicState(combat, { ...facts, collapse: true }, 0);
  expect(nextMusicState(end, facts, 10)).toMatchObject({ state: 'silent', gains: [0, 0, 0] });
});
