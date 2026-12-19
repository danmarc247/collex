# Verification Traceability: progressive-rarity-unlock-pacing

Planned test targets (created when implementation begins — see `tasks.md` 3.1–3.3):
- Unit suite: `progressiveRarityPacing.test.ts` (Installment I–V & Stacks gates, pity counters, boss first-kill milestones, save migration, vendor/gamble tier caps, audio/HUD event mapping)
- Browser suite: `progressiveRarityDrops.browser.test.ts` (Tier 1–6 beam scaling, polygon decals, chromatic split, read-only render sync, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Installment I normal mobs drop only Tiers 1 and 2 | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Installment I elites and Sector 01 boss can drop Tier 3 Contraband | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Installment II promotes Tier 3 to standard elite and boss drops | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Foundry Capstone Boss and rare chests unlock Tier 4 Auteur Relic | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Installment III makes Tier 4 common on elites and bosses while blocking Tier 5 on mobs | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Installment III boss and Installment IV unlock Tier 5 Socketed Rig Frame | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Tier 6 Unredacted Paradox stays locked before Act V finale or deep Stacks | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Act V finale clear or high-Entropy deep Stacks unlock Tier 6 cap-breaking items | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Dry-spell counter increments on missed chase tier and triggers guaranteed pity drop | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Pity counter resets on chase tier drop and replays identically per seed | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| First kill of an installment boss guarantees its milestone rarity tier | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Subsequent kills of the same boss use normal boss drop weights and pity | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Outpost shops cap stocked item and gem tiers to current campaign unlock | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Vending gamble cannot roll locked late-game tiers early | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| Drop beams and polygon ground rings escalate monotonically across Tiers 1 to 6 | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
| Tier 3 plus drops and first tier unlocks trigger world callouts, HUD toast, and tier audio | Planned unit test (progressiveRarityPacing) | TBD | Pending implementation |
| WebGL 2 fallback renders escalating drop beams cleanly without mutating ECS state | Planned browser test (progressiveRarityDrops) | TBD | Pending implementation |
