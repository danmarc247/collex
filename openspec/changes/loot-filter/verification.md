# Verification for loot-filter

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Rule limit | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Matching | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Empty conditions | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Empty conditions match every item, also empty value lists |
| Affix condition | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Affix condition, by id and by group |
| Order decides | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Reordered | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| No rule matches | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Disabled | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Artifact is never hidden | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Paradox affix | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| First of a base | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Hidden label | `tests/browser/lootPresentation.browser.test.ts` | Collex-7jn | PASS 2026-12-22 at f669cc33 — Chromium found no HUD loot entry for known tier 1 boots under strict rules. Removing the rule restored the same entity and name. |
| Compact label | `tests/browser/lootPresentation.browser.test.ts` | Collex-7jn | PASS 2026-12-22 at f669cc33 — the pooled label showed Boom-Pole So with the tier shape and returned to the full name after clearing the rules. |
| Beam off | `tests/browser/lootPresentation.browser.test.ts` | Collex-7jn | PASS 2026-12-22 at f669cc33 — A tier 3 drop retained one box with zero beam and decal instances. Clearing the rules restored two beams and a ring. |
| Sound none | `tests/browser/lootPresentation.browser.test.ts` | Collex-7jn | PASS 2026-12-22 at f669cc33 — Chromium unlocked the sound engine and measured zero busy voices for silent tier 1 drop and pickup events on separate frames and on the same frame. The tier 5 alert control started a voice. |
| Sim is unchanged | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Same snapshot after 3600 steps with the filter off and strict |
| Hidden item is still picked up | `tests/browser/lootPresentation.browser.test.ts`, `tests/unit/sim/manual-gear-pickup.test.ts` | Collex-7jn | PASS 2026-12-22 at f669cc33 — The in-range interact action collected the hidden boots with the same item data and pickup entity. The manual gear suite verified range, bag and command requirements. |
| Strict preset | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Custom after edit | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Default | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Default hides nothing |
| Reorder by keyboard | `tests/browser/lootFilter.browser.test.ts` | Collex-7jn | Chromium passed 2026-12-23 — Enter on Move up of rule 2 made it rule 1, focus on the same button of the moved rule |
| Back closes | `tests/browser/lootFilter.browser.test.ts` | Collex-7jn | Chromium passed 2026-12-23 — Escape hid Options, the pause menu was on top, the added rule was in the settings |
| Preset over own rules | `tests/browser/lootFilter.browser.test.ts` | Collex-7jn | Chromium passed 2026-12-23 — the first press kept the own rule, the second replaced it |
| Live counts | `tests/browser/lootFilter.browser.test.ts` | Collex-7jn | Chromium passed 2026-12-23 — the row showed the tier 1 share of the 100 seed 7 drops and "2 of 3" of the bag, and followed an edit and a changed bag |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at b21d3e5b — a three-rule filter retains its order after reload from local storage or IndexedDB |
| Old settings | `tests/browser/saveSettings.browser.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at b21d3e5b — legacy settings keep volumes and quality while defaulting the filter |
| Malformed filter | `tests/browser/saveSettings.browser.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at b21d3e5b — an invalid tier resets only the filter in either storage backend |
| Evaluation count | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Once per drop, and once more each when the rules change |
| Rules change | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Once per drop, and once more each when the rules change |
