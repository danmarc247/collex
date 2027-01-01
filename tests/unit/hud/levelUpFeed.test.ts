import { expect, test } from 'vitest';
import { resolveSound, SOUNDS } from '../../../src/engine/audio/sounds';
import { createLevelUpFeed, LEVEL_UP_LINE_SECONDS } from '../../../src/game/hudSync/levelUp';
import { noticeLine } from '../../../src/game/hudSync/noticeLine';
import { describeUnlock } from '../../../src/game/hudSync/unlockText';
import { TIER_NAMES } from '../../../src/sim/items';
import { CHASSIS_PROFILES } from '../../../src/sim/systems/chassisProfiles';
import { CHASSIS_SKILL_UNLOCKS, SKILL_DEFS } from '../../../src/sim/systems/skills';
import { PASSIVE_DEFS } from '../../../src/sim/systems/survivalPassives';
import type { SimEvent } from '../../../src/sim/world/events';

const up = (from: number, to: number, ...unlocks: string[]): SimEvent => ({
  type: 'levelUp',
  from,
  to,
  unlocks,
});
const run = {};

test('the line shows the new level and ends within 2.5 seconds', () => {
  const feed = createLevelUpFeed();
  expect(feed.read(run, [], 1 / 60).line).toBeNull();
  expect(feed.read(run, [up(2, 3, 'reinforced_bulkhead')], 1 / 60).line).toMatchObject({ level: 3 });
  expect(LEVEL_UP_LINE_SECONDS).toBeLessThanOrEqual(2.5);
  let left = LEVEL_UP_LINE_SECONDS;
  while (left > 0) {
    feed.read(run, [], 1 / 60);
    left -= 1 / 60;
  }
  expect(feed.read(run, [], 1 / 60).line).toBeNull();
});

test('a second level-up replaces the line and restarts its time', () => {
  const feed = createLevelUpFeed();
  const first = feed.read(run, [up(2, 3)], 1 / 60).line;
  feed.read(run, [], LEVEL_UP_LINE_SECONDS - 0.1);
  const second = feed.read(run, [up(3, 4)], 1 / 60).line;
  expect(second?.level).toBe(4);
  expect(second?.id).not.toBe(first?.id);
  expect(feed.read(run, [], 1).line?.level).toBe(4);
});

test('unlocks outlive the line and a new floor, but not the character', () => {
  const feed = createLevelUpFeed();
  feed.read(run, [up(2, 3, 'reinforced_bulkhead')], 1 / 60);
  feed.read(run, [up(4, 5, 'kinetic_siphon')], 10);
  expect(feed.read(run, [], 60).unlocks.map((u) => u.id)).toEqual(['reinforced_bulkhead', 'kinetic_siphon']);
  expect(feed.read({}, [], 1 / 60)).toEqual({ line: null, unlocks: [] });
});

test('nothing changes identity while nothing happens', () => {
  const feed = createLevelUpFeed();
  const a = feed.read(run, [up(2, 3, 'reinforced_bulkhead')], 1 / 60);
  const b = feed.read(run, [], 1 / 60);
  expect(b.line).toBe(a.line);
  expect(b.unlocks).toBe(a.unlocks);
});

test('every id the simulation can unlock has a name and an effect', () => {
  const ids = [
    ...Object.values(PASSIVE_DEFS).flatMap((p) => (p.unlockLevel === null ? [] : [p.id])),
    ...Object.values(CHASSIS_PROFILES).flatMap((p) => [p.midPerk.id, p.endgameKeystone.id]),
    ...Object.values(CHASSIS_SKILL_UNLOCKS).flatMap((list) => list.map((g) => g.skillId)),
    ...([2, 3, 4, 5, 6] as const).map((t) => `tier:${t}`),
  ];
  for (const id of ids) {
    const text = describeUnlock(id);
    expect(text, id).not.toBeNull();
    expect(text?.name.length, id).toBeGreaterThan(2);
    expect(text?.effect.length, id).toBeGreaterThan(10);
  }
  expect(describeUnlock('rebar_sweep')?.name).toBe(SKILL_DEFS.rebar_sweep.name);
  expect(describeUnlock('tier:3')?.name).toContain(TIER_NAMES[3]);
  expect(describeUnlock('not_a_thing')).toBeNull();
});

test('a level-up has a sound of its own', () => {
  expect(resolveSound(up(2, 3))).toBe('level_up');
  expect(SOUNDS.level_up).toBeDefined();
});

// Scenario: Several levels at once
test('a jump from level two to four shows both levels of health and relative weapon damage', () => {
  const feed = createLevelUpFeed();
  expect(feed.read(run, [up(2, 4)], 1 / 60).line).toMatchObject({ level: 4, hp: 24, damagePct: 14.8 });
});

test('clearance names the highest tier and uses the singular for one item', () => {
  expect(noticeLine({ type: 'zoneFinds', count: 1, best: 4 }, undefined)).toEqual([
    'Zone cleared',
    '1 item dropped · Best Epic',
  ]);
  expect(noticeLine({ type: 'zoneFinds', count: 13, best: 6 }, undefined)).toEqual([
    'Zone cleared',
    '13 items dropped · Best Artifact',
  ]);
});
