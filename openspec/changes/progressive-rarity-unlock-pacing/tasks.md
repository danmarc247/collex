# Tasks: Progressive Rarity Unlock Pacing

## 1. Campaign Rarity Gates, Pity & Boss Milestones (`src/sim/`)

- [ ] 1.1 Add `TIER_DESIGNATIONS`, Installment I–V and Endless Stacks rarity gate constants (`PITY_THRESHOLD`, `STACKS_T6_MIN_DEPTH`, `STACKS_T6_MIN_FRICTION`, `BOSS_MILESTONE_TIER`), and `DropSource` / `BossMilestoneId` types in `src/sim/items/types.ts` and `src/sim/items/tuning.ts`; verify with `npm run typecheck`.
- [ ] 1.2 Implement `tierUnlockMask()`, campaign-gated `tierWeights()`, `rollTier()`, and pity-aware `rollDrops()` in `src/sim/items/tier.ts` and `src/sim/items/drops.ts`; verify Installment I–V and Stacks gating in `progressiveRarityPacing` unit tests.
- [ ] 1.3 Add ECS rarity progression state (`maxUnlockedTier`, `pityMisses`, `bossMilestones`, `actVFinaleCleared`), `rarityUnlock` `SimEvent`, `SaveSchema` v2-to-v3 migration, `snapshot()` fields, and debug commands in `src/sim/{traits,events,save,summary,debugSandbox,create}.ts`; verify save migration and seed determinism in unit tests.
- [ ] 1.4 Wire drop sources (`elite`, `boss`, `capstone`, `rare_chest`, `stacks`), boss first-kill guaranteed tier milestones, and rare chest Tier 4 unlocks into `src/sim/systems/{combat,props,flow,loot}.ts`; verify boss milestone and rare chest scenarios pass in unit tests.

## 2. Vendor Gating & Escalating Drop Presentation (`src/sim/economy/`, `src/engine/`, `src/game/`)

- [ ] 2.1 Enforce `maxUnlockedTier` and Tier 6 unlock rules inside `restock()` (`merchant`, `gaffer`, `supervisor`) and `gamble()` (`vending`) in `src/sim/economy/{index,tuning}.ts` and `src/sim/step.ts`; verify Outpost restock and 100-pull gamble caps in unit tests.
- [ ] 2.2 Scale drop beam height, core/glow radius, pulse rate, and gain (`BEAM_PER_TIER[1..6]`) in `src/game/view/fx/fx-tuning.ts` and `src/game/view/fx/drops.ts`, keeping polygon `TIER_RING_SIDES` decals and Tier 6 chromatic split; verify WebGL 2 beam scaling in browser tests.
- [ ] 2.3 Wire `rarityUnlock` and per-tier drop stingers (`drop:t1`..`drop:t6` plus tier-discovery fanfare) in `src/engine/audio/sounds.ts`; verify event-to-sound resolution in unit tests.
- [ ] 2.4 Extend `WorldTextLayer.spawnLootDrop()` and `src/game/hudSync.ts` / `src/game/hud/` to display escalating Tier 3+ callout banners and non-blocking WCAG-AA rarity discovery toasts without mutating ECS state; verify HUD sync and callouts in unit and browser tests.

## 3. Scenario Tests & Verification

- [ ] 3.1 Add unit tests covering all campaign gate scenarios (Installments I–IV, Endless Stacks, Act V finale), deterministic dry-spell pity and reset, boss first-kill vs repeat kills, save/load replay determinism, vendor/gamble caps, and audio/HUD callouts.
- [ ] 3.2 Update superseded ungated Level 1 drop/vendor assertions in `tests/unit/rulebook/loot-tiers.test.ts` and economy tests so `npm test` passes cleanly under progressive rarity pacing.
- [ ] 3.3 Add Chromium browser integration tests verifying monotonic Tier 1–6 beam geometry and gain, distinct polygon `TIER_RING_SIDES` decals, Tier 6 chromatic split, read-only ECS state, and clean `?forceWebGL=1` rendering.
- [ ] 3.4 Run `npm run verify`, capture screenshots of Tier 1–6 drop beams and HUD rarity unlock callouts for owner review, and update `verification.md` with final test paths, beads, and run evidence.
