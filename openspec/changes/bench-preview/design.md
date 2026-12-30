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
