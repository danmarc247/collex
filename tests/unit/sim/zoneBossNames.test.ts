import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sector2ProgressionOps } from '../../../src/sim/content/adapters/sector2Adapter';
import { ACT2_CAPSTONE_BOSS_SPEC } from '../../../src/sim/enemies/act2FoundryRoster';
import { TILESET_ECOLOGIES } from '../../../src/sim/enemies/ecology';
import { generateShiftBounties } from '../../../src/sim/systems/hubBounties';

describe('Zone boss names agree with the Zone data', () => {
  it('names only bosses of Sector I in the boss bounty', () => {
    const bounty = Array.from({ length: 40 }, (_, run) => generateShiftBounties(7, run))
      .flat()
      .find((b) => b.kind === 'defeat_boss');
    for (const zone of ['corroded_noir', 'subdeck_media', 'cyanotype_vault']) {
      expect(bounty?.description).toContain(TILESET_ECOLOGIES[zone]?.boss.name);
    }
    expect(JSON.stringify(bounty)).not.toMatch(/VULC-9|Wing/);
  });

  it('lists every boss in the campaign level table under its name in the game', () => {
    const table = readFileSync('docs/engineering/campaign-zone-level-table.md', 'utf8');
    const rows = [
      ...table.matchAll(/^\| \*\*\d+\*\* \|.*?\| `(\w+)` \|.*\| \**([^|(*]+) \(Lv \d+\)\** \|$/gm),
    ];
    expect(rows).toHaveLength(16);
    // The table names each Zone's final encounter. Amber Manifold belongs to
    // the local roster, while the last Foundry floor summons the capstone.
    const capstone = sector2ProgressionOps.buildBossMetadata('amber_dew', 1, 14);
    expect(capstone.bossId).toBe(ACT2_CAPSTONE_BOSS_SPEC.id);
    for (const [, zone = '', boss] of rows) {
      const expected =
        zone === capstone.zoneId
          ? ACT2_CAPSTONE_BOSS_SPEC.name.toUpperCase()
          : TILESET_ECOLOGIES[zone]?.boss.name;
      expect(boss, zone).toBe(expected);
    }
  });
});
