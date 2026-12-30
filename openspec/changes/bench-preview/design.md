## Approach

Specify eligible affixes and fixed prices against salvage yields. Prototype a one-step reversible preview inside the current workshop.

## Verification

Test invalid recipes, duplicate confirmation, locked items and atomic save recovery. Keep all state local to the character.

## Bounded crafting progress

Consume Alloy & Bolts to extract one compatible affix and destroy its unlocked donor. Spend Scrip and the extracted affix to imprint one slot per item. Spend Alloy & Bolts to protect one affix during rerolls. Offer one unstable modifier with a drawback per overclock for one Cipher Key. Preview the opportunity cost of using a key. Persist consecutive paid rerolls per item slot, clearing on acceptance or replacement. Never advance on cancelled previews. Show one operation per screen. Validate wallet, item ID, lock and eligible pool again on commit.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- The five operations are extract, imprint, protect, overclock and assisted reroll. All sit in the existing bench panel, one at a time.
- A preview is a pure function of item, wallet and seed. It reads no live random stream. The commit repeats every check and carries a one-time token, so a second confirmation does nothing.
- An extracted affix is one stored entry per character, with affix id, value, item kind and level. A new extraction asks before replacing it.
- Prices come from salvage yields at the item's level. A commit never pays more than it costs.
- Reroll progress is stored on the item. The three offers are derived from item id and attempt, so reloading shows the same ones.

## As built

The workshop is a section of the Reforge Terminal, which every outpost has and which changed affixes before. It replaces the old immediate reroll there and in the item card.

### Which affixes

| Order | Item | Affix |
|---|---|---|
| Extract | gear in the bag, unlocked, no Lens or Cue inside | any ordinary affix, never a paradox one |
| Imprint | same slot, craft slot left | Common: added, two at most. Others: in place of a flexible, unprotected affix |
| Protect | any gear | one flexible affix; protecting another one is paid again |
| Overclock | any gear without one | none; the modifier belongs to the item |
| Reroll | any gear | one flexible, unprotected affix |

Flexible, legal and craft slots come from `src/sim/items/rarityRoles.ts`. An imprinted value is limited to the best ordinary value at the level of the target; a peak roll is limited to the best peak roll there.

### Prices

`salvage(level, tier)` is what plain gear pays at the Calibration Bench (`salvageYield`).

| Order | Price | Level 1 | Level 10 | Level 20 | Level 30 |
|---|---|---|---|---|---|
| Extract | salvage of a Common, in Alloy & Bolts | 4 | 17 | 32 | 47 |
| Imprint | the same in Scrip, 10 per Alloy like the Foundry press | 40 | 170 | 320 | 470 |
| Protect | salvage of an Uncommon, in Alloy & Bolts | 7 | 34 | 64 | 94 |
| Overclock | Cipher Keys | 1 | 1 | 1 | 1 |
| Reroll of a Rare | Scrip, the price it always had | 29 | 94 | 166 | 238 |

The donor pays nothing back. An imprint on a Common fixes its returns first, because one more affix would raise its value.

### Decisions

- Every roll follows from item id, base, level and the number of the paid roll. The page seed is left out: a player can change it in the address, and that would be a way to reroll by reloading.
- Each possible affix has its own place in line. If another affix of the item changes, an offer can only drop out or come back.
- The confirmation token covers the number of orders so far, the order, the item, the store and the price.
- With today's affix tables at least four affixes are left to roll, so the smaller pool of the guarantee is a safety net. It is tested with an overfull item.
- A gem is never destroyed with a donor. It has to be taken out first.

### Order of archiving

`rarity-roles` changes the same `loot-tiers` requirement and has to be archived first.
