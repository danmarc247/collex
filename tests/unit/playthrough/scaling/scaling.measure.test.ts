/** Set SCALING_INPUT to a directory of completed campaign JSON records. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'vitest';
import type { CampaignResult } from '../campaign/campaign';
import { encounter } from './encounter';

const directory = process.env.SCALING_INPUT;
test.skipIf(!directory)('compare earned gear with empty and outdated kits', { timeout: 600000 }, () => {
  if (!directory) return;
  for (const [seed, weapon] of [
    [7, 'shotgun'],
    [11, 'halberd'],
    [23, 'rifle'],
  ] as const) {
    const run: CampaignResult = JSON.parse(readFileSync(join(directory, `${seed}-${weapon}.json`), 'utf8'));
    const last = run.rows.at(-1);
    const meeting = last?.tries.at(-1)?.bosses.find((b) => b.zoneBoss)?.meeting;
    if (run.stopped || !meeting || meeting.playerLevel !== 30 || last?.zone !== 'wet_room_finale')
      throw new Error('Expected completed level 30 campaign');
    for (const kind of ['pack', 'elite', 'boss', 'finale'] as const) {
      if (process.env.SCALING_KIND && kind !== process.env.SCALING_KIND) continue;
      for (const profile of ['empty', 'old', 'earned'] as const) {
        const result = encounter({ seed, weapon, profile, kind, level: 30, earned: meeting.equipped });
        console.log('TRIAL', JSON.stringify(result));
        if (profile === 'earned' && (kind === 'boss' || kind === 'finale')) {
          const control = encounter({
            seed,
            weapon,
            profile,
            kind,
            level: 30,
            earned: meeting.equipped,
            reactToMarks: false,
          });
          console.log('CONTROL', JSON.stringify(control));
        }
      }
    }
  }
});
