# Verification Traceability: progressive-rarity-unlock-pacing

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit suite: `progressiveRarityPacing.test.ts` (Sector I–V & Stacks gates, pity counters, boss first-kill milestones, save migration, vendor/gamble tier caps, audio/HUD event mapping)
- Browser suite: `progressiveRarityDrops.browser.test.ts` (Tier 1–6 beam scaling, polygon decals, chromatic split, read-only render sync, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Ceiling follows progress | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Entering a later sector early gives no better loot | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Reforge stops at the ceiling | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Zone 1 drops are Common | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First shop visit is Common | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First bounty board is Common | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Old saves keep their items | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First Uncommon items are rare | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Elites and bosses stay modest | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Shares never fall with progress | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Better Common item shows no green | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Tier 6 Unredacted Paradox stays locked before Act V finale or deep Stacks | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Act V finale clear or high-Entropy deep Stacks unlock Tier 6 cap-breaking items | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Pity counter resets on chase tier drop and replays identically per seed | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First kill of an sector boss guarantees its milestone rarity tier | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Subsequent kills of the same boss use normal boss drop weights and pity | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Shops follow the ceiling | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Vending gamble cannot roll locked tiers | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Drop beams and polygon ground rings escalate monotonically across Tiers 1 to 6 | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
| Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
