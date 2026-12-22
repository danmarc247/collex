import { expect, test } from 'vitest';
import { createItemCards } from '../../src/game/hud/character/itemCards';
import { generateItem, ITEM_SLOTS, starterInventory, type Tier } from '../../src/sim/items';
import { createRng } from '../../src/sim/rng';

test('all displayed roll ranges contain the affix on 1,000 seeded items', () => {
  const cards = createItemCards(() => {});
  const rng = createRng(4242);
  const bag = starterInventory(rng);
  let seen = 0;
  for (let i = 0; i < 1000; i++) {
    const kind = ITEM_SLOTS[Math.floor(i / 6) % ITEM_SLOTS.length] ?? 'weapon';
    const item = generateItem(rng, bag, {
      kind,
      level: 1 + (Math.floor(i / 6) % 30),
      tier: (1 + (i % 6)) as Tier,
      friction: 50,
    });
    const equipped = {
      weapon: null,
      head: null,
      chest: null,
      gloves: null,
      boots: null,
      lanyard: null,
      [kind]: item,
    };
    cards.update(equipped);
    const rows = cards.el.querySelectorAll('.cs-affix');
    expect(rows.length).toBe(item.affixes.length);
    for (const [index, row] of Array.from(rows).entries()) {
      const value = item.affixes[index]?.value;
      const number = (selector: string) => Number(row.querySelector(selector)?.textContent);
      if (
        value === undefined ||
        value !== number('.cs-affix-val') ||
        !(number('.cs-range-min') <= value && value <= number('.cs-range-max'))
      )
        throw Error(`Invalid roll for ${item.name}: ${row.textContent}`);
      seen++;
    }
  }
  expect(seen).toBeGreaterThan(1000);
});
