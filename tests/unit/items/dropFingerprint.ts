/**
 * Facts of a long run of drops that the tier roles must not move: the loot stream and everything but the role.
 * Names are not part of it: they were made plain in build 131.
 */
import { createHash } from 'node:crypto';
import { createRng } from '../../../src/sim/core';
import { generateItem, type Item, rollDrops, starterInventory, type Tier } from '../../../src/sim/items';

const plain = (it: Item) => [
  it.id,
  it.kind,
  it.base,
  it.tier,
  it.level,
  it.stats,
  it.effects,
  it.grantedSkills,
  it.value,
  it.flavor,
  // Peak rolls change one value of Tier 2 and pairs swap affixes of Tier 4: only their count is fixed.
  it.tier === 2 || it.tier === 4 ? it.affixes.length : it.affixes,
];

export function dropFingerprint(seed: number): string {
  const rng = createRng(seed);
  const inv = starterInventory(rng);
  const hash = createHash('sha256');
  for (let i = 0; i < 1500; i++) {
    const tier = ((i % 6) + 1) as Tier;
    hash.update(JSON.stringify(plain(generateItem(rng, inv, { tier, level: 1 + (i % 30) }))));
    const drops = rollDrops(rng, inv, {
      enemyKind: 'heretic',
      elite: i % 3 === 0,
      level: 1 + (i % 30),
      characterLevel: 1 + (i % 30),
      friction: i % 50,
      compliance: 0,
      scripPct: 0,
    });
    for (const d of drops) hash.update(JSON.stringify([d.what, d.amount, d.tier, d.item && plain(d.item)]));
  }
  hash.update(String(rng.int(0, 1e9)));
  return hash.digest('hex').slice(0, 16);
}
