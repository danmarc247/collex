/** The four boss relics of Sector II say only what they do. Bead: Collex-byni. */
import { describe, expect, test } from 'vitest';
import { ACT2_TIER4_RELIC_CATALOG } from '../../../src/sim/enemies/act2FoundryRoster';
import type { Item } from '../../../src/sim/items';
import { RELICS } from '../../../src/sim/items/flavor';
import { rollSector2Drops } from '../../../src/sim/systems/loot';
import { Run } from '../../../src/sim/world/traits';
import { makeSim, runState } from './helpers';

const PROMISES =
  /\b(reveal|boost|maintain|regenerat|convert|discharg|refund|build-up|barrier|arcs?|cooldown)/i;

function relicDrops(): Map<string, Item> {
  const sim = makeSim({ seed: 7, scene: 'foundry' });
  sim.world.set(Run, { ...runState(sim), level: 14 });
  const found = new Map<string, Item>();
  for (const { id, sourceBossId } of ACT2_TIER4_RELIC_CATALOG) {
    const name = ACT2_TIER4_RELIC_CATALOG.find((r) => r.id === id)?.name;
    for (let i = 0; i < 40 && !found.has(id); i++) {
      const drops = rollSector2Drops(sim, {
        meta: {
          entity: 0,
          zoneId: 'amber_dew',
          archetypeId: sourceBossId,
          isBoss: true,
          isCapstone: sourceBossId === 'cobalt_leviathan',
          affixes: [],
          act2Affixes: [],
          spawnLevel: 14,
        } as Parameters<typeof rollSector2Drops>[1]['meta'],
        elite: true,
        level: 14,
        friction: 0,
      });
      const item = drops.find((d) => d.item?.name === name)?.item;
      if (item) found.set(id, item);
    }
  }
  return found;
}

describe('Sector II boss relics', () => {
  const drops = relicDrops();

  test.each(ACT2_TIER4_RELIC_CATALOG)('$name shows its own sentence and no other', (relic) => {
    const item = drops.get(relic.id);
    expect(item?.flavor.startsWith(relic.flavor)).toBe(true);
    for (const other of RELICS) expect(item?.flavor).not.toContain(other.flavor);
  });

  test.each(ACT2_TIER4_RELIC_CATALOG)('$name promises nothing beyond its listed effect', (relic) => {
    expect(relic.flavor).not.toMatch(PROMISES);
    expect(drops.get(relic.id)?.effects).toEqual(['cardboard_decoy']);
  });

  test('a halberd is not called a cannon', () => {
    const item = drops.get('cobalt_leviathan_polearm');
    expect(item?.weaponClass).toBe('halberd');
    expect(item?.name).not.toMatch(/cannon/i);
  });
});
