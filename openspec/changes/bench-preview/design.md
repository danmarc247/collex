## Approach

Specify eligible affixes and fixed prices against salvage yields. Prototype a one-step reversible preview inside the current workshop.

## Verification

Test invalid recipes, duplicate confirmation, locked items and atomic save recovery. Keep all state local to the character.

## Bounded crafting progress

Consume Alloy & Bolts to extract one compatible affix and destroy its unlocked donor. Spend Scrip and the extracted affix to imprint one slot per item. Spend Alloy & Bolts to protect one affix during rerolls. Offer one unstable modifier with a drawback per overclock for one Cipher Key. Preview the opportunity cost of using a key. Persist consecutive paid rerolls per item slot, clearing on acceptance or replacement. Never advance on cancelled previews. Show one operation per screen. Validate wallet, item ID, lock and eligible pool again on commit.
