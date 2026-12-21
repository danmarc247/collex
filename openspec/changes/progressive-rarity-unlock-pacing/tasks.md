# Tasks: Progressive Rarity Unlock Pacing

## 1. Campaign Rarity Gates, Pity & Boss Milestones (`src/sim/`)

- [ ] 1.1 Replace the ceiling functions in `src/sim/items/rarityPacing.ts` with one `rarityCeiling(progress)` and add `pacingLevel()`; test the progress table at several levels.
- [ ] 1.2 Pass ceiling and pacing level through `tierWeights()`, `rollTier()` and `rollDrops()`; test Common-only Zone 1, the 4 / 6.4 / 11.2 percent shares and that shares never fall with progress. (depends: 1.1)
- [ ] 1.3 Wire the saved pity counters, `bossMilestones` and `actVFinaleCleared` into the live simulation; derive the ceiling on load and ignore a stored `maxUnlockedTier`; add the `rarityUnlock` event and `snapshot()` fields; test save, reload and replay. (depends: 1.1)
- [ ] 1.4 Wire boss first-kill rewards and pity into `src/sim/systems/{combat,loot}.ts`, never above the ceiling after the kill; test first and repeat kills. (depends: 1.2, 1.3)

## 2. Vendor Gating & Escalating Drop Presentation (`src/sim/economy/`, `src/engine/`, `src/game/`)

- [ ] 2.1 Apply the ceiling to `restock()` and `gamble()` in `src/sim/economy/{index,tuning}.ts`, with tier 1 pulls and no gems at a low ceiling; test each ceiling. (depends: 1.1)
- [ ] 2.2 Scale drop beam height, core/glow radius, pulse rate, and gain (`BEAM_PER_TIER[1..6]`) in `src/game/view/fx/fx-tuning.ts` and `src/game/view/fx/drops.ts`, keeping polygon `TIER_RING_SIDES` decals and Tier 6 chromatic split; verify WebGL 2 beam scaling in browser tests.
- [ ] 2.3 Wire `rarityUnlock` and per-tier drop stingers (`drop:t1`..`drop:t6` plus tier-discovery fanfare) in `src/engine/audio/sounds.ts`; verify event-to-sound resolution in unit tests.
- [ ] 2.4 Extend `WorldTextLayer.spawnLootDrop()` and `src/game/hudSync.ts` / `src/game/hud/` to display escalating Tier 3+ callout banners and non-blocking WCAG-AA rarity discovery toasts without mutating ECS state; verify HUD sync and callouts in unit and browser tests.

## 3. Scenario Tests & Verification

- [ ] 3.1 Add a test for every scenario of the spec that no other task covers, and list them in `verification.md`. (depends: 1.4, 2.1, 4.1, 4.2)
- [ ] 3.2 Update the older rulebook, economy, bounty and rarity tests that assert Uncommon or better at the start; change each on purpose, with the rulebook text. (depends: 1.2, 2.1, 4.1)
- [ ] 3.3 Add Chromium browser integration tests verifying monotonic Tier 1–6 beam geometry and gain, distinct polygon `TIER_RING_SIDES` decals, Tier 6 chromatic split, read-only ECS state, and clean `?forceWebGL=1` rendering.
- [ ] 3.4 Run `npm run verify`, capture screenshots of Tier 1–6 drop beams and HUD rarity unlock callouts for owner review, and update `verification.md` with final test paths, beads, and run evidence.

## 4. Remaining early sources

- [ ] 4.1 Make bounty rewards, the bounty preview and the boss dossier use `rarityCeiling()` and delete `resolveProgressiveRarityStatus()`; test 200 first boards. (depends: 1.1)
- [ ] 4.2 Roll Foundry loot (`loot.ts`, `act2FoundryRoster.ts`) and Outpost II reforging under the ceiling; test a new character in the Foundry and a refused reforge. (depends: 1.2)
- [ ] 4.3 After the UI polish work lands: give comparison gains and claimed bounties a colour other than Uncommon green; test the scenario and get the owner's sign-off.
