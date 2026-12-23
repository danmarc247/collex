# Tasks: Item-Granted Active Skills (1-2-3-4 Hotbar)

## 1. Input, Item Data & Skill Engine (`src/engine/` & `src/sim/`)
- [x] 1.1 Wire `skill1`–`skill4` bindings (`Digit1`–`Digit4` and gamepad shoulder-face chords) in `src/engine/input.ts`, add `skill1`..`skill4` booleans and `assignSkill`/`swapSkillSlots` commands to `src/sim/actions.ts`, and forward intents in `src/game/game.ts`.
- [x] 1.2 Add `SkillId` and `grantedSkills: SkillId[]` to `Item` in `src/sim/items/types.ts`, populate base/gem definitions in `src/sim/items/bases.ts` and `src/sim/items/generate.ts`, and add `SkillLoadout` trait in `src/sim/traits.ts` and `src/sim/create.ts`.
- [x] 1.3 Implement `src/sim/systems/skills.ts` (`SKILL_DEFS`, energy cost, cooldown steps, multi-charge stacks, `windup`/`active`/`recovery` phases, dodge-cancelability, channel cancel on unequip) and wire into `src/sim/step.ts`, `src/sim/systems/player.ts`, `src/sim/systems/flow.ts`, `src/sim/events.ts` (`skillCast`, `skillHit`, `skillReady`), and `src/sim/summary.ts`.

## 2. HUD 1-2-3-4 Skill Bar & Rebinding (`src/game/hud/`)
- [x] 2.1 Extend `HudState` in `src/game/hud/state.ts` and one-way frame projection in `src/game/hudSync.ts` with the 4-slot skill view model (cooldown fraction, charges, energy readiness, granting item name).
- [x] 2.2 Render clickable `1`–`4` skill slots in `src/game/hud/actionDock.ts` and `src/game/hud/actionDock.css` (radial cooldown sweep, charge badges, `ad-insufficient` energy state, accessible granting-item tooltips) and add slot rebind/swap UI in `src/game/hud/inventory.ts` and `src/game/hud/character/characterScreen.ts`.

## 3. Scenario Tests & Verification (`tests/` & `verification.md`)
- [x] 3.1 Unit & browser test: verify `Digit1`–`Digit4`, clickable HUD slots, and gamepad chords map to `Actions.skill1`..`Actions.skill4` without raw key reads in `src/sim/`.
- [x] 3.2 Unit test: verify equipping an item auto-assigns its granted skill to the first free slot in `1`–`4`.
- [x] 3.3 Unit test: verify `swapSkillSlots` and `assignSkill` rebind granted skills cleanly across slots `1`–`4`.
- [x] 3.4 Unit test: verify unequipping a granting item removes its skill from the hotbar and cancels active channeling immediately.
- [x] 3.5 Unit test: verify socketing a `lens` or `cue` module grants its skill through the host Rig Frame.
- [x] 3.6 Unit test: verify `skillsStep` enforces energy cost, advances `windup`/`active`/`recovery` phases in `1/60 s` steps, and emits `skillCast`, `skillHit`, and `skillReady`.
- [x] 3.7 Unit test: verify multi-charge skills spend stacks across consecutive casts and recharge deterministically per fixed step.
- [x] 3.8 Unit test: verify dodge cancels dodge-cancelable skills cleanly and identical seeds/action lists produce identical skill snapshots.
- [x] 3.9 Browser test (`?forceWebGL=1`): verify HUD `1`–`4` slots render radial cooldown sweeps, charge badges, `ad-insufficient` energy state, and hover/focus tooltips naming the granting item.
- [ ] 3.10 Run `npm run verify`, attach screenshots of the `1-2-3-4` skill bar and granting-item tooltip for owner review, and update `verification.md`.
