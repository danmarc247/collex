/**
 * Plays the whole campaign without help (Collex-zm63). Opt-in, minutes per run:
 * `CAMPAIGN_RUN=7:halberd CAMPAIGN_OUT=<folder> CAMPAIGN_COMMIT=<hash> npx vitest run <this file>`.
 * Only measures: it writes the table and the raw rows, and has no pass or fail.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, test } from 'vitest';
import { WEAPON_CLASSES, type WeaponClass } from '../../../../src/sim/items';
import { type CampaignResult, playCampaign } from './campaign';
import { campaignTable } from './report';

const [seed, weapon] = (process.env.CAMPAIGN_RUN ?? '').split(':');

describe.skipIf(!seed)('the whole campaign without help', () => {
  test(`seed ${seed}, ${weapon}`, { timeout: 3 * 3600_000 }, () => {
    if (!WEAPON_CLASSES.includes(weapon as WeaponClass)) throw new Error(`unknown weapon class ${weapon}`);
    const out = resolve(process.env.CAMPAIGN_OUT ?? 'test-results/campaign');
    const commit = process.env.CAMPAIGN_COMMIT ?? 'unknown';
    const file = resolve(out, `${seed}-${weapon}`);
    mkdirSync(out, { recursive: true });
    const save = (result: CampaignResult) => {
      writeFileSync(`${file}.json`, JSON.stringify({ commit, ...result }, null, 1));
      writeFileSync(`${file}.md`, `${campaignTable(result, commit)}\n`);
    };
    const rows: CampaignResult['rows'] = [];
    const result = playCampaign(Number(seed), weapon as WeaponClass, (row) => {
      rows.push(row);
      save({ seed: Number(seed), weapon: weapon as WeaponClass, rows, stopped: 'still running' });
    });
    save(result);
  });
});
