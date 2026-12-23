import { expect, test } from 'vitest';
import { FINALE_ZONE, ROUTE } from '../../fixtures/campaignRoute';
import { playCampaign } from './campaign';

function replay() {
  let tick = 0;
  let hash = 2166136261;
  const checkpoints: { zone: string; tick: number; hash: number }[] = [];
  const result = playCampaign(
    7,
    'rifle',
    ({ zone, tries }) => {
      checkpoints.push({ zone, tick, hash });
      process.stdout.write(
        `Campaign checkpoint ${zone} ${tick} ${hash} ${tries.map((t) => t.end).join(',')}\n`,
      );
    },
    {
      reloadAfter: 3,
      onTick(events) {
        tick++;
        for (const event of events) {
          for (const c of event.type) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
          hash = Math.imul(hash ^ tick, 16777619);
        }
      },
    },
  );
  expect(result.stopped).toBeNull();
  expect(checkpoints.slice(0, 15).map((c) => c.zone)).toEqual(ROUTE.flatMap((s) => s.zones.map((z) => z.id)));
  expect(checkpoints.at(-1)?.zone).toBe(FINALE_ZONE);
  return checkpoints;
}

test.runIf(process.env.CAMPAIGN_REPLAY === '1')('Headless campaign replay', { timeout: 10800000 }, () => {
  expect(replay()).toEqual(replay());
});
