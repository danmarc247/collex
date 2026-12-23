/** Use a completed campaign file to isolate the value of reacting to warnings. */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FINALE_ZONE, ROUTE } from '../../fixtures/campaignRoute';
import type { CampaignResult } from '../campaign/campaign';
import { encounter } from './encounter';

const path = process.env.SCALING_ROUTE;
test.skipIf(!path)('compare warning reactions on every first-clear loadout', { timeout: 600000 }, () => {
  if (!path) return;
  const { seed, weapon, rows, stopped }: CampaignResult = JSON.parse(readFileSync(path, 'utf8'));
  expect(stopped).toBeNull();
  for (const zone of [...ROUTE.flatMap((s) => s.zones.map((z) => z.id)), FINALE_ZONE]) {
    const row = rows.find((r) => r.zone === zone);
    const meeting = row?.tries.at(-1)?.bosses.findLast((b) => b.zoneBoss && b.dead)?.meeting;
    if (!meeting) throw Error(`No recorded clear for ${zone}`);
    for (const reactToMarks of [true, false]) {
      const result = encounter({
        seed,
        weapon,
        level: meeting.playerLevel,
        profile: 'earned',
        earned: meeting.equipped,
        reactToMarks,
        ...(zone === FINALE_ZONE
          ? { kind: 'finale' }
          : { kind: 'boss', recorded: { ...meeting, zoneId: zone } }),
      });
      if (zone !== FINALE_ZONE)
        expect(result.enemies).toEqual([['understudy', meeting.bossLevel, meeting.bossHealth]]);
      console.log('ROUTE', JSON.stringify({ zone, ...result }));
    }
  }
});
