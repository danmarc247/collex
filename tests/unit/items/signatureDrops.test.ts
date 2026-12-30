/** Spec boss-signature-relics, requirement "Known source": the rule on its own. */
import { describe, expect, test } from 'vitest';
import { SECTOR_CATALOG } from '../../../src/shared/sectorCatalog';
import { createRng } from '../../../src/sim/core';
import { generateItem, ITEM_SLOTS } from '../../../src/sim/items';
import { BASE_BY_ID } from '../../../src/sim/items/bases';
import { RELICS } from '../../../src/sim/items/flavor';
import {
  recordSignatureKill,
  type SignatureState,
  signatureChance,
  signatureRelicsOf,
} from '../../../src/sim/items/signatureDrops';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';

const zonesOf = (id: 1 | 2 | 3 | 4 | 5) => SECTOR_CATALOG[id].zoneTilesets;

// Scenario: Three bosses, three relics
test('two relics per boss in Sector I, one in Sectors II to V, on real bases with effects of their own', () => {
  for (const zone of zonesOf(1)) expect(signatureRelicsOf(zone)).toHaveLength(2);
  for (const zone of ([2, 3, 4, 5] as const).flatMap((id) => [...zonesOf(id)]))
    expect(signatureRelicsOf(zone), zone).toHaveLength(1);
  for (const key of ['id', 'effect', 'name'] as const)
    expect(new Set(SIGNATURE_RELICS.map((r) => r[key])).size).toBe(18);
  for (const r of SIGNATURE_RELICS) {
    expect(BASE_BY_ID.has(r.base)).toBe(true);
    expect(RELICS.some((o) => o.effect === r.effect || o.name === r.name)).toBe(false);
  }
});

describe('chance', () => {
  test('Chance rises', () => {
    expect(signatureChance(undefined)).toBe(0.2);
    expect(signatureChance({ misses: 1 })).toBe(0.3);
    expect(signatureChance({ misses: 3 })).toBe(0.5);
    expect(signatureChance({ misses: 40 })).toBe(1);
  });

  test('the share of first kills that drop one is 20 %, and of fourth kills 50 %', () => {
    const share = (misses: number) => {
      const state: SignatureState = { corroded_noir: { kills: misses, misses, found: [] } };
      let n = 0;
      for (let seed = 0; seed < 4000; seed++)
        if (recordSignatureKill(state, 'corroded_noir', seed, true).relic) n++;
      return n / 4000;
    };
    expect(share(0)).toBeCloseTo(0.2, 1);
    expect(share(3)).toBeCloseTo(0.5, 1);
  });

  test('Never more than nine', () => {
    for (let seed = 0; seed < 500; seed++) {
      let state: SignatureState = {};
      let dry = 0;
      for (let kill = 0; kill < 30; kill++) {
        const r = recordSignatureKill(state, 'subdeck_media', seed, true);
        state = r.state;
        dry = r.relic ? 0 : dry + 1;
        expect(dry).toBeLessThan(9);
        expect(state.subdeck_media?.misses).toBe(dry);
      }
    }
  });

  test('Below level 12: ten kills drop nothing, the first one that can drop does', () => {
    let state: SignatureState = {};
    for (let i = 0; i < 10; i++) {
      const r = recordSignatureKill(state, 'cyanotype_vault', 5, false);
      expect(r.relic).toBeNull();
      state = r.state;
    }
    expect(recordSignatureKill(state, 'cyanotype_vault', 5, true).relic?.zone).toBe('cyanotype_vault');
  });

  test('the relic that was never found comes first', () => {
    for (let seed = 0; seed < 200; seed++) {
      const state = { corroded_noir: { kills: 9, misses: 9, found: ['mirror_clause'] } };
      const r = recordSignatureKill(state, 'corroded_noir', seed, true);
      expect(r.relic?.id).toBe('blot_treads');
      expect(r.state.corroded_noir).toEqual({
        kills: 10,
        misses: 0,
        found: ['mirror_clause', 'blot_treads'],
      });
    }
  });
});

test('Only this boss: 10,000 items from the normal generator hold no signature relic', () => {
  const own = new Set<string>(SIGNATURE_RELICS.map((r) => r.effect));
  const rng = createRng(3);
  const ids = { nextId: 1 };
  for (let i = 0; i < 10_000; i++) {
    const item = generateItem(rng, ids, { level: 30, tier: 4, kind: rng.pick(ITEM_SLOTS) });
    expect(item.effects.filter((e) => own.has(e))).toEqual([]);
  }
});
