# Verification

Recorded on 30 December 2026. The rows replace the planning checks.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Cancelling a preview | `tests/unit/workshop/preview.test.ts`, "looking at every order and leaving changes neither item, wallet nor the random stream"; `tests/browser/workshop.browser.test.ts`, "cancel leads back and changes nothing" | Collex-307j.3 | Passed 2026-12-30 |
| Deterministic transfer in play | `tests/unit/workshop/transfer.test.ts`, "extract, imprint, protect, then reroll another affix" through `step()` | Collex-307j.4 | Passed 2026-12-30 |
| Overclock risk in play | `tests/unit/workshop/overclock.test.ts`, "one key buys one benefit and its penalty, and both survive a reload" | Collex-307j.5 | Passed 2026-12-30 |
| Reroll guarantee in play | `tests/unit/workshop/reroll.test.ts`, "after the fifth rejection a reload shows the same three choices" with another page seed | Collex-307j.6 | Passed 2026-12-30 |
| Scrubbing a fixed affix | `tests/unit/workshop/otherBenches.test.ts` | Collex-307j.4 | Passed 2026-12-30 |
| Raised to a higher tier | `tests/unit/workshop/otherBenches.test.ts` | Collex-307j.4 | Passed 2026-12-30 |
| Chains of orders and exchanges | `tests/unit/workshop/currency.test.ts`, 300 random chains | Collex-307j.6 | Passed 2026-12-30 |
| Full use over a campaign | `tests/unit/workshop/campaign.test.ts`, seed 7, drops of all 15 Zones | Collex-307j.6 | Passed 2026-12-30 |
| Cost, gain and loss first | `tests/browser/workshop.browser.test.ts`: mouse, keyboard and pad | Collex-307j.3 | Passed 2026-12-30 |
| Refused order | `tests/browser/workshop.browser.test.ts`, "locked, fixed and unaffordable say why" | Collex-307j.3 | Passed 2026-12-30 |
| Station in range | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Out of range | `tests/unit/economy/economy.test.ts`, `tests/unit/worldUi/cameraAndFlagIntegration.test.ts`, `tests/unit/engine/tslTextures.test.ts` | Collex-307j | Passed 2026-12-30 |
| Nearest wins | `tests/unit/rulebook/economy-stations.test.ts`, `tests/unit/sim/rulebook-economy-progression.test.ts` | Collex-307j | Passed 2026-12-30 |
| Denied changes nothing | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Crate Scrip | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Alloy from scrap | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Cipher Keys only through Friction | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Starting purse | `tests/unit/rulebook/economy-stations.test.ts`, `tests/unit/sim/rulebook-economy-progression.test.ts` | Collex-307j | Passed 2026-12-30 |
| Reroll keeps count | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| New affix differs | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Fixed affix | `tests/unit/workshop/otherBenches.test.ts` | Collex-307j | Passed 2026-12-30 |
| Out of range index | `tests/unit/rulebook/economy-stations.test.ts` | Collex-307j | Passed 2026-12-30 |
| Not enough Scrip | `tests/unit/rulebook/economy-stations.test.ts`, `tests/unit/sim/outpostRestockPrice.test.ts` | Collex-307j | Passed 2026-12-30 |
| Paradox count | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-307j | Passed 2026-12-30 |
| Paradox ranges at level 1 | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-307j | Passed 2026-12-30 |
| Paradox beats the ordinary cap | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-307j | Passed 2026-12-30 |
| Ordinary affixes stay capped | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-307j | Passed 2026-12-30 |
| Paradox survives a reroll | `tests/unit/rulebook/loot-tiers.test.ts` | Collex-307j | Passed 2026-12-30 |
| An Artifact states its drawback | `tests/unit/items/rarityRoles.test.ts` | Collex-307j | Passed 2026-12-30 |

## Runtime acceptance

Invalid recipes, duplicate confirmation, locked items and atomic save recovery: `preview.test.ts`, `transfer.test.ts` and `saves.test.ts` in `tests/unit/workshop`. Passed.

## ARPG proposal coverage

REVIEW jump: `workshop-bench`. Pictures: `review/2026-12-30/build131/workshop-bench-1.png` to `-9.png`.

## Scenarios of changed requirements

