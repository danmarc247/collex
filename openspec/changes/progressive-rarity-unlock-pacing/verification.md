# Verification Traceability: progressive-rarity-unlock-pacing

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit suite: `tests/unit/sim/progressiveRarityPacing.test.ts` (level gates, pity counters, boss first-kill milestones, save migration, vendor/gamble tier caps, audio/HUD event mapping)
- Browser suite: `progressiveRarityDrops.browser.test.ts` (Tier 1–6 beam scaling, polygon decals, chromatic split, read-only render sync, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Ceiling by character level | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.1 | Passes |
| Enemy level does not raise the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| Entering a later sector early gives no better loot | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.14 | Passes |
| Reforge stops at the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.14 | Passes |
| Early drops are Common | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| First shop visit is Common | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Passes |
| First bounty board is Common | `tests/unit/sim/hubBounties.test.ts` | Collex-sejq.13 | Passes |
| Old saves keep their items | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| First Uncommon items are rare | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| Shares never fall with level | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| Slow rise from zone to zone | `tests/unit/sim/rarityByZone.test.ts` | Collex-sejq | Passes |
| Slow rise through Sectors 4 and 5 | `tests/unit/sim/rarityByLateZone.test.ts` | Collex-sejq | Passes |
| Better Common item shows no green | `tests/browser/hud.browser.test.ts` | Collex-sejq.15 | Passes |
| Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.3 | Passes |
| Pity counter resets on chase tier drop and replays identically per seed | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.3 | Passes |
| First kill of a sector boss guarantees its milestone tier | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.4 | Passes |
| First kill below the level gate | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.4 | Passes |
| Subsequent kills of the same boss use normal boss drop weights and pity | `tests/unit/sim/rarityProgress.test.ts` | Collex-sejq.4 | Passes |
| Shops follow the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Passes |
| Vending gamble cannot roll locked tiers | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Passes |
| Drop beams and polygon ground rings escalate monotonically across Tiers 1 to 6 | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
| Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio | `tests/unit/hud/rarityUnlockNotice.test.ts` | Collex-sejq.7 | Passes |
| WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
