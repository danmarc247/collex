# Proposal review

Replace each planning check with a gameplay test before closing its bead.

## ARPG proposal coverage

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Calibrated weapon | `tests/unit/hud/relicTradeoffs.test.ts`, `tests/unit/hud/itemComparison.test.ts`, `tests/browser/relicComparison.browser.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Conditional affix | `tests/unit/items/conditionalAffixes.test.ts`, `tests/unit/hud/itemComparison.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Comparison is true | `tests/unit/hud/itemComparison.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Drawback and loss on the card | `tests/browser/tierRoles.browser.test.ts`: "an Artifact beside a worn Epic shows its drawback and the lost pair without a click" | Collex-h2sh.2 | Passed 2026-12-30. |
| Affix ranges at level 1 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Flat damage growth | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Conditional and refund ranges | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Value of a plain item | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Gems and brick | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Paradox count | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Paradox ranges at level 1 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Paradox beats the ordinary cap | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Ordinary affixes stay capped | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| Paradox survives a reroll | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-h2sh | Passed 2026-12-30 |
| An Artifact states its drawback | `tests/unit/items/rarityRoles.test.ts`: "every Artifact drop states at least one drawback"; its effect in play `tests/unit/sim/rarity-roles-live.test.ts`: "damage taken, energy regeneration, move speed and crits" | Collex-h2sh.2 | Passed 2026-12-30. |
| A tier 2 peak roll beats the best tier 3 value | `tests/unit/items/rarityRoles.test.ts`: "some drops carry one affix above the best Rare roll of the same affix, never two", "no other rarity rolls one" | Collex-h2sh.2 | Passed 2026-12-30. |
| Lower tier utility in play | `tests/unit/sim/rarity-roles-live.test.ts`: "a level 30 player has a legal use for a Common, an Uncommon and a Rare drop" | Collex-h2sh.2 | Passed 2026-12-30. |
| Upper tier tradeoffs in play | `tests/unit/sim/rarity-roles-live.test.ts`: "the comparison of a calibrated Epic with an Artifact names the drawback and what is lost"; on the real card `tests/browser/tierRoles.browser.test.ts`: "an Artifact beside a worn Epic shows its drawback and the lost pair without a click" | Collex-h2sh.2 | Passed 2026-12-30, both. |
| Campaign budget in play | `tests/unit/sim/campaignPacing.test.ts`: "Campaign in order and push to the cap before the finale"; unmoved drops `tests/unit/items/rarityRoles.test.ts`: "the loot stream, tiers, names, stats, skills and values are those from before the roles" | Collex-h2sh.4 | Passed 2026-12-30, both. The compressed table is measured in `design.md` and not active; its boss time gate at +7 fails. |
