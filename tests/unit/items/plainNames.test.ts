/** Every name says what the thing is. Spec: item-flavor. */
import { describe, expect, test } from 'vitest';
import { compactLabel } from '../../../src/game/lootFilter';
import { ACT2_TIER4_RELIC_CATALOG, ACT5_RELIC_CATALOG } from '../../../src/sim/enemies';
import { ACTION_GEAR } from '../../../src/sim/items/actionGear';
import { BASE_BY_ID, BASES, GEMS } from '../../../src/sim/items/bases';
import { RELICS, T2_PREFIXES, T3_PREFIXES, T5_PREFIXES, T6_PREFIXES } from '../../../src/sim/items/flavor';
import { presentItemName } from '../../../src/sim/items/renamedItems';
import { RENAMED_BASES, RENAMED_ITEMS } from '../../../src/sim/items/renamedItems.data';
import { SIGNATURE_RELICS } from '../../../src/sim/items/signatureRelics.data';

/** The last word of a name, by slot. */
const PLAIN = {
  weapon: /(Hammer|Baton|Shotgun|Rifle|Floodlight|Megaphone)$/,
  head: /(Visor|Goggles)$/,
  chest: /(Coat|Vest)$/,
  gloves: /Gloves$/,
  boots: /(Boots|Waders)$/,
  lanyard: /Badge$/,
};
const slotOf = (base: string) => {
  const def = BASE_BY_ID.get(base);
  if (!def) throw Error(base);
  return def.kind;
};

describe('plain item names', () => {
  // Scenario: A name says what the thing is
  test.each([
    ...BASES.map((b) => [b.name, b.kind] as const),
    ...[...RELICS, ...SIGNATURE_RELICS, ...ACTION_GEAR, ...ACT5_RELIC_CATALOG].map(
      (r) => [r.name, slotOf(r.base)] as const,
    ),
    ...ACT2_TIER4_RELIC_CATALOG.map((r) => [r.name, r.slot] as const),
  ])('%s ends with the kind of thing it is', (name, slot) => {
    expect(name).toMatch(PLAIN[slot]);
  });

  test('a weapon is called by its class', () => {
    const word = { halberd: 'Hammer', baton: 'Baton', shotgun: 'Shotgun', rifle: 'Rifle', proptool: null };
    for (const b of BASES) {
      const plain = b.weaponClass && word[b.weaponClass];
      if (plain) expect(b.name.endsWith(plain), b.name).toBe(true);
    }
  });

  test('lenses and cues say lens or cue', () => {
    for (const g of GEMS) expect(g.name).toMatch(g.kind === 'lens' ? /Lens$/ : /Cue$/);
  });

  test('no two things share a name', () => {
    const names = [
      ...BASES,
      ...GEMS,
      ...RELICS,
      ...SIGNATURE_RELICS,
      ...ACTION_GEAR,
      ...ACT5_RELIC_CATALOG,
    ].map((d) => d.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  // Scenario: Compact label
  test('a compact label keeps the end of the name', () => {
    expect(compactLabel('Smuggled Speaker Hammer')).toBe('Speaker Hammer');
    expect(compactLabel('Work Coat')).toBe('Work Coat');
    for (const b of BASES) expect(compactLabel(`Contraband ${b.name}`)).toMatch(PLAIN[b.kind]);
  });
});

describe('items saved under an earlier name', () => {
  test('every earlier name leads to a present one, and present names stay', () => {
    const present = new Set(
      [
        ...BASES,
        ...GEMS,
        ...RELICS,
        ...SIGNATURE_RELICS,
        ...ACTION_GEAR,
        ...ACT5_RELIC_CATALOG,
        ...ACT2_TIER4_RELIC_CATALOG,
      ]
        .map((d) => d.name)
        .concat('Foam Brick'),
    );
    for (const [before, now] of [...RENAMED_ITEMS, ...RENAMED_BASES]) {
      expect(presentItemName(before)).toBe(now);
      expect(present, now).toContain(now);
    }
    for (const name of present) expect(presentItemName(name)).toBe(name);
    for (const prefix of [...T2_PREFIXES, ...T3_PREFIXES, ...T5_PREFIXES, ...T6_PREFIXES])
      for (const b of BASES) expect(presentItemName(`${prefix} ${b.name}`)).toBe(`${prefix} ${b.name}`);
  });

  test.each([
    ['Contraband Taped Shocker', 'Contraband Stun Baton'],
    ['Rubber Treads, Batch 12', 'Prototype Rubber Boots'],
    ['Rubber Treads, Slate 40', 'Experimental Rubber Boots'],
    ['Unpaid Intern Badge of the Unpaid Intern', 'K-03\u2019s Intern Badge'],
    ['Kevlar Rig [REDACTED]', 'Cell Seven\u2019s Kevlar Vest'],
    ['Null Index: Telephoto Rifle', 'Anselm Tern\u2019s Scoped Rifle'],
    ['Off-Grid Foam Mitts', 'Low Tide Padded Gloves'],
    ['Visitor Pass of No Fixed Address', 'Quarters 4-K Visitor Badge'],
  ])('%s is now %s', (before, now) => {
    expect(presentItemName(before)).toBe(now);
  });
});
