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
| Hidden label | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Compact label | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Beam off | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Sound none | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Sim is unchanged | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Same snapshot after 3600 steps with the filter off and strict |
| Hidden item is still picked up | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Strict preset | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Custom after edit | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 |
| Default | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Default hides nothing |
| Reorder by keyboard | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Back closes | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Live counts | Planned check in `tests/unit/lootFilter.test.ts` | Collex-7jn | Pending |
| Round trip | `tests/browser/saveSettings.browser.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at b21d3e5b — a three-rule filter retains its order after reload from local storage or IndexedDB |
| Old settings | `tests/browser/saveSettings.browser.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at b21d3e5b — legacy settings keep volumes and quality while defaulting the filter |
| Malformed filter | `tests/browser/saveSettings.browser.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at b21d3e5b — an invalid tier resets only the filter in either storage backend |
| Evaluation count | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Once per drop, and once more each when the rules change |
| Rules change | `tests/unit/lootFilter.test.ts` | Collex-7jn | Vitest passed 2026-12-22 at 80c6db36 — Once per drop, and once more each when the rules change |
