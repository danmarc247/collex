/** Replay long first clears with the original weapon, then the weapon worn for the next Zone. */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { test } from 'vitest';
import { campaignBatch } from './batch';
import { arenaTiming } from './bossGear';
import type { ZoneRow } from './visit';

const directory = process.env.CAMPAIGN_REPLAY;
const boss = (row: ZoneRow) => row.tries.at(-1)?.bosses.findLast((b) => b.dead && b.zoneBoss);

test.skipIf(!directory)('measure long first passes with earned weapons', { timeout: 600_000 }, () => {
  if (!directory) return;
  const runs: Parameters<typeof campaignBatch>[0] = readdirSync(directory)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(readFileSync(join(directory, file), 'utf8')));
  campaignBatch(runs);
  for (const { rows, seed, weapon } of runs) {
    for (const [index, row] of rows.entries()) {
      if (row.zone.endsWith(' again') || row.zone === 'wet_room_finale') continue;
      const fight = boss(row);
      if (!fight || fight.steps <= 180 * 60) continue;
      const original = { ...fight.meeting, zoneId: row.zone };
      const timing = arenaTiming(original, seed, weapon, true);
      if (!timing) throw new Error(`Arena timeout in ${row.zone}`);
      const next = rows[index + 1];
      const replacement =
        next && !next.zone.endsWith(' again') && next.zone !== 'wet_room_finale'
          ? boss(next)?.meeting.equipped.weapon
          : null;
      const later = structuredClone(original);
      if (replacement) later.equipped.weapon = structuredClone(replacement);
      const changed = replacement && !isDeepStrictEqual(original.equipped.weapon, replacement);
      const swap = changed ? arenaTiming(later, seed, weapon, true) : null;
      if (changed && !swap) throw new Error(`Swap timeout in ${row.zone}`);
      const seconds = (n: number) => (n / 60).toFixed(1);
      console.log(
        '| ' +
          [
            seed,
            weapon,
            row.zone,
            seconds(fight.steps),
            seconds(timing.steps),
            timing.firstHitStep ?? '—',
            timing.firstDamageStep,
            seconds(timing.immuneSteps),
            swap ? seconds(swap.steps) : '—',
          ].join(' | ') +
          ' |',
      );
    }
  }
});
