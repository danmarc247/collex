# Verification Traceability: progressive-rarity-unlock-pacing

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit suite: `tests/unit/sim/progressiveRarityPacing.test.ts` (level gates, pity counters, boss first-kill milestones, save migration, vendor/gamble tier caps, audio/HUD event mapping)
- Browser suite: `progressiveRarityDrops.browser.test.ts` (Tier 1–6 beam scaling, polygon decals, chromatic split, read-only render sync, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Ceiling by character level | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.1 | Vitest passed 2026-12-22 |
| Enemy level does not raise the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Vitest passed 2026-12-22 |
| Entering a later sector early gives no better loot | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.14 | Vitest passed 2026-12-22 |
| Reforge stops at the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.14 | Vitest passed 2026-12-22 |
| Early drops are Common | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Vitest passed 2026-12-22 |
| First shop visit is Common | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Vitest passed 2026-12-22 |
| First bounty board is Common | `tests/unit/sim/hubBounties.test.ts` | Collex-sejq.13 | Vitest passed 2026-12-22 |
| Old saves keep their items | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Vitest passed 2026-12-22 |
| First Uncommon items are rare | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Vitest passed 2026-12-22 |
| Shares never fall with level | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Vitest passed 2026-12-22 |
| Slow rise from zone to zone | `tests/unit/sim/rarityByZone.test.ts` | Collex-sejq | Passes (suite passed 2026-12-22) |
| Slow rise through Sectors 4 and 5 | `tests/unit/sim/rarityByLateZone.test.ts` | Collex-sejq | Passes (suite passed 2026-12-22) |
| Better Common item shows no green | `tests/browser/hud.browser.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Chromium verified the signed +7 damage gain and excluded Uncommon green from the inspector. |
| Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.3 | Vitest passed 2026-12-22 |
| Pity counter resets on chase tier drop and replays identically per seed | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.3 | Vitest passed 2026-12-22 |
| First kill of a sector boss guarantees its milestone tier | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.4 | Vitest passed 2026-12-22 |
| First kill below the level gate | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.4 | Vitest passed 2026-12-22 |
| Subsequent kills of the same boss use normal boss drop weights and pity | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.4 | Vitest passed 2026-12-22 |
| Shops follow the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Vitest passed 2026-12-22 |
| Vending gamble cannot roll locked tiers | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Vitest passed 2026-12-22 |
| Drop beams and polygon ground rings escalate monotonically across Tiers 1 to 6 | `tests/unit/fx/dropGlow.test.ts` | Collex-sejq.6 | Passes (suite passed 2026-12-22) |
| Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio | `tests/unit/hud/rarityUnlockNotice.test.ts`, `tests/unit/fx/worldText.test.ts` | Collex-vj0o | Vitest passed 2026-12-23. Separate checks for the HUD unlock notice, unlock and tier sound resolution, and tier 3–6 banner text and colours. |
| WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state | `tests/browser/dropBeams.browser.test.ts` | Collex-sejq.11 | Vitest passed 2026-12-22 |
