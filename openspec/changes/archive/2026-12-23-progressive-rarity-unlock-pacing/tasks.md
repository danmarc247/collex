# Tasks: Progressive Rarity Unlock Pacing

## 1. Campaign Rarity Gates, Pity & Boss Milestones (`src/sim/`)

- [x] 1.1 Make `maxEligibleTierForLevel()` the only ceiling: remove the campaign gates from `src/sim/items/rarityPacing.ts` and keep its pity, milestone and save parts; test the level table.
- [x] 1.2 Pass the character level (not the enemy level) for the tier through `rollDrops()` and `combat.ts`; test Common-only levels 1 and 2, elites above the player, the 1.2 / 1.92 / 3.36 percent shares and that shares never fall with level. (depends: 1.1)
- [x] 1.3 Wire the saved pity counters and `bossMilestones` into the live simulation; ignore a stored `maxUnlockedTier`; emit `rarityUnlock` when a level-up raises the ceiling; add `snapshot()` fields; test save, reload and replay. (depends: 1.1)
- [x] 1.4 Wire boss first-kill rewards and pity into `src/sim/systems/{combat,loot}.ts`, never above the level ceiling; test first, repeat and under-levelled kills. (depends: 1.2, 1.3)

## 2. Vendor Gating & Escalating Drop Presentation (`src/sim/economy/`, `src/engine/`, `src/game/`)

- [x] 2.1 Apply the ceiling to `restock()` and `gamble()` in `src/sim/economy/{index,tuning}.ts`, with tier 1 pulls and no gems at a low ceiling; test each ceiling. (depends: 1.1)
- [x] 2.2 Scale drop beam height, core/glow radius, pulse rate, and gain (`BEAM_PER_TIER[1..6]`) in `src/game/view/fx/fx-tuning.ts` and `src/game/view/fx/drops.ts`, keeping polygon `TIER_RING_SIDES` decals and Tier 6 chromatic split; verify WebGL 2 beam scaling in browser tests.
- [x] 2.3 Wire `rarityUnlock` and per-tier drop stingers (`drop:t1`..`drop:t6` plus tier-discovery fanfare) in `src/engine/audio/sounds.ts`; verify event-to-sound resolution in unit tests.
- [x] 2.4 Extend `WorldTextLayer.spawnLootDrop()` and `src/game/hudSync.ts` / `src/game/hud/` to display escalating Tier 3+ callout banners and non-blocking WCAG-AA rarity discovery toasts without mutating ECS state; verify HUD sync and callouts in unit and browser tests.

## 3. Scenario Tests & Verification

- [x] 3.1 Add a test for every scenario of the spec that no other task covers, and list them in `verification.md`. (depends: 1.4, 2.1, 4.1, 4.2)
- [x] 3.2 Update the older rulebook, economy, bounty and rarity tests that assert Uncommon or better at the start; change each on purpose, with the rulebook text. (depends: 1.2, 2.1, 4.1)
- [x] 3.3 Add Chromium browser integration tests verifying monotonic Tier 1–6 beam geometry and gain, distinct polygon `TIER_RING_SIDES` decals, Tier 6 chromatic split, read-only ECS state, and clean `?forceWebGL=1` rendering.
- [x] 3.4 Run `npm run verify`, capture screenshots of Tier 1–6 drop beams and HUD rarity unlock callouts for owner review, and update `verification.md` with final test paths, beads, and run evidence. (verified at 5072002c, 23 Dec 2026: 5,378 unit and 1,045 Chromium tests, build, 97 of 98 E2E in shards with the last one passing alone, OpenSpec validation; look approved by the owner on 23 Dec 2026 as built)

## 4. Remaining early sources

- [x] 4.1 Make bounty rewards, the bounty preview and the boss dossier use the level ceiling and delete `resolveProgressiveRarityStatus()`; test 200 first boards. (depends: 1.1)
- [x] 4.2 Roll Foundry loot (`loot.ts`, `act2FoundryRoster.ts`) and Outpost II reforging under the ceiling; test a new character in the Foundry and a refused reforge. (depends: 1.2)
- [x] 4.3 After the UI polish work lands: give comparison gains and claimed bounties a colour other than Uncommon green; test the scenario and get the owner's sign-off. (item gains use their own colour; approved by the owner on 23 Dec 2026 as built)
- [x] 4.4 Flatten the start of the Uncommon curve and keep the share per zone as a test (`tests/unit/sim/rarityByZone.test.ts`).
- [x] 4.5 Add the six zones of Sectors 4 and 5 to that test, up to about 65 percent, once they can be entered.
