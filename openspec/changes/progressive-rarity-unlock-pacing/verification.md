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
| First bounty board is Common | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Old saves keep their items | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| First Uncommon items are rare | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| Shares never fall with level | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.2 | Passes |
| Slow rise from zone to zone | `tests/unit/sim/rarityByZone.test.ts` | Collex-sejq | Passes |
| Better Common item shows no green | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Pity counter resets on chase tier drop and replays identically per seed | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First kill of a sector boss guarantees its milestone tier | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First kill below the level gate | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Subsequent kills of the same boss use normal boss drop weights and pity | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Shops follow the ceiling | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Passes |
| Vending gamble cannot roll locked tiers | `tests/unit/sim/progressiveRarityPacing.test.ts` | Collex-sejq.5 | Passes |
| Drop beams and polygon ground rings escalate monotonically across Tiers 1 to 6 | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
| Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
