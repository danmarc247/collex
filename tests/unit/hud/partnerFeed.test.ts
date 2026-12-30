/** What the HUD reads of the operator on the line: the offer in an outpost, the call in a replay. */
import { afterEach, expect, test } from 'vitest';
import { partners } from '../../../src/game/contracts/strings/partners';
import { rimAngle } from '../../../src/game/hud/minimap/geometry';
import { createPartnerFeed, screenSide } from '../../../src/game/hudSync/partner';
import { step } from '../../../src/sim/step';
import { PARTNER_IDS } from '../../../src/sim/systems/relayPartners';
import { noActions } from '../../../src/sim/world/actions';
import { saveAt } from '../fixtures/campaignRoute';
import { player } from '../sim/helpers';
import {
  callOf,
  choose,
  cleared,
  clearStage,
  closeAll,
  deploy,
  group,
  start,
  until,
} from '../sim/relayPartners/stage';

afterEach(closeAll);
const HERE = { x: 0, z: 0 };

test('the offer appears after 15 clears, follows the choice and keeps its object while nothing changes', () => {
  const early = start(saveAt(4, { cleared: 2, level: 26 }));
  expect(createPartnerFeed().read(early, HERE, 0, true)).toBeNull();
  const sim = cleared();
  const feed = createPartnerFeed();
  const first = feed.read(sim, HERE, 0, true);
  expect(first?.desk?.rows.map((row) => row.id)).toEqual([...PARTNER_IDS]);
  expect(first?.desk).toMatchObject({ chosen: null, boundTo: null });
  step(sim, noActions());
  expect(feed.read(sim, HERE, 0, true)).toBe(first);
  choose(sim, 'pell');
  expect(feed.read(sim, HERE, 0, true)?.desk).toMatchObject({ chosen: 'pell', boundTo: null });
  deploy(sim, 'splintered_web');
  expect(feed.read(sim, HERE, 0, false)).toBeNull();
});

test('the call carries its side of the screen and goes with the call of the simulation', () => {
  const sim = cleared();
  choose(sim, 'kroll');
  deploy(sim, 'splintered_web');
  const at = clearStage(sim, 14);
  const pack = group(sim, at, -12);
  expect(until(sim, 90, () => callOf(sim) !== null)).toBeGreaterThan(0);
  const feed = createPartnerFeed();
  const call = feed.read(sim, at, 0, false)?.call;
  expect(call).toMatchObject({ operator: 'kroll', kind: 'flank', count: 3, cast: null });
  for (const e of pack) e.destroy();
  step(sim, noActions());
  expect(feed.read(sim, at, 0, false)).toBeNull();
  expect(player(sim)).toBeDefined();
});

test('arrow and words agree with the radar at every camera angle', () => {
  for (const azimuth of [0, 0.7, -2, 3])
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.2;
      const at = { x: Math.sin(a) * 9, z: Math.cos(a) * 9 };
      const rim = rimAngle(at.x, at.z, azimuth);
      expect(screenSide(at, HERE, azimuth)).toBe((Math.round(rim / (Math.PI / 4)) + 8) % 8);
    }
  expect(screenSide({ x: 0, z: 5 }, HERE, 0)).toBe(2);
  expect(partners.call('flank', 2, 3, null)).toBe('3 FROM BELOW');
  expect(partners.arrow(2)).toBe('↓');
  expect(partners.call('cast', 0, 0, 'beam')).toBe('LONG BEAM');
});
