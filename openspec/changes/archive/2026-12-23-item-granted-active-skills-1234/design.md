# Design: Item-Granted Active Skills (1-2-3-4 Hotbar)

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../../AGENTS.md) (`1/60 s` fixed step, deterministic simulation, no `three`/DOM in `src/sim/`, `?forceWebGL=1` parity).
- Applicable skills in `.agents/skills/`:
  - `game-systems` (ECS traits, deterministic fixed-step ordering, inventory/slot sync, `SimEvent` contract)
  - `game-feel` (windup/active/recovery timing, dodge-cancel responsiveness, multi-channel feedback)
  - `ui-input-accessibility` (input action mapping, clickable `1`–`4` HUD slots, gamepad chords, tooltips, WCAG AA contrast)
  - `threejs-webgpu-tsl` (read-only FX rendering for `skillCast`/`skillHit` events on WebGPU and `?forceWebGL=1`)
  - `test-strategy` & `verify-game` (unit determinism tests, Chromium browser HUD/render tests)

## Architecture & File Map

### 1. Input & Action Layer (`src/engine/` & `src/game/`)
- **`src/engine/input.ts`**:
  - Extend `ActionName` and `DEFAULT_BINDINGS` with `skill1: ['Digit1']`, `skill2: ['Digit2']`, `skill3: ['Digit3']`, `skill4: ['Digit4']`.
  - Extend `InputState.pad` with `skillPressed: [boolean, boolean, boolean, boolean]` polled from a gamepad shoulder-face chord (e.g., `LB` held + `X`/`Y`/`B`/`A`).
- **`src/game/game.ts`**:
  - Latch `skill1`..`skill4` from keyboard `input.pressed('skill1'..'skill4')`, `pad.skillPressed`, and HUD slot clicks (`HudIntents`), forwarding them into `Actions.skill1`..`Actions.skill4` for the next simulation step.

### 2. Simulation Data & Loadout (`src/sim/`)
- **`src/sim/actions.ts`**:
  - Add `skill1`, `skill2`, `skill3`, `skill4` booleans to `Actions` (default `false` in `noActions()`).
  - Add deterministic `Command` variants `{ type: 'assignSkill'; slot: 0 | 1 | 2 | 3; skillId: SkillId | null }` and `{ type: 'swapSkillSlots'; a: 0 | 1 | 2 | 3; b: 0 | 1 | 2 | 3 }`.
- **`src/sim/items/types.ts`**, **`src/sim/items/bases.ts`**, **`src/sim/items/generate.ts`**:
  - Define `SkillId` union and add `grantedSkills: SkillId[]` to `Item` across `weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`, plus `lens`/`cue` modules (`GEMS`).
- **`src/sim/traits.ts`** & **`src/sim/create.ts`**:
  - Add `SkillSlotState` and `SkillLoadout` trait on the player entity (4 slots holding `{ skillId, sourceItemId, sourceSlot, charges, maxCharges, cooldownSteps, rechargeSteps, phase, phaseSteps, channeling }`), reset on respawn in `src/sim/systems/flow.ts`.
- **`src/sim/systems/flow.ts`** & **`src/sim/economy.ts`**:
  - Sync `SkillLoadout` whenever `equip`, `unequip`, `socket`, or `respawn` completes: equipping/socketing populates the first empty slot in `1`–`4` (if not already bound); unequipping removes skills whose `sourceItemId` is no longer equipped and cancels any active channel immediately.

### 3. Deterministic Skill Execution (`src/sim/systems/skills.ts`)
- **`src/sim/systems/skills.ts`** (new, zero `three`/DOM imports):
  - Define pure-data `SKILL_DEFS: Record<SkillId, SkillDef>` specifying `id`, `name`, `energyCost`, `cooldownSteps`, `maxCharges`, `windupSteps`, `activeSteps`, `recoverySteps`, `dodgeCancelable`, `channeled`, and combat/movement payload.
  - Run `skillsStep(sim, actions)` inside `src/sim/step.ts`:
    1. Tick down `cooldownSteps` and recharge multi-charge stacks deterministically; emit `skillReady` when a slot transitions from empty/cooling to castable.
    2. Advance active skill phases (`windup` -> `active` -> `recovery` -> `idle`), applying deterministic area/projectile/buff effects and emitting `skillHit` on target impact.
    3. On `actions.skill1`..`skill4` when `Player.state` permits and `energy >= energyCost` and `charges >= 1`: deduct energy and one charge, enter `windup`, and emit `skillCast`.
  - Expose `cancelSkillOnDodge(sim)` called by `playerStep` (`src/sim/systems/player.ts`) so dodge-cancelable skills abort cleanly into dodge movement.
- **`src/sim/events.ts`** & **`src/sim/summary.ts`**:
  - Add `skillCast`, `skillHit`, `skillReady` variants to `SimEvent`.
  - Expose `skills` slot summaries in `SimSummary.player` for `window.__game.snapshot()`.

### 4. HUD & View Integration (`src/game/hud/` & `src/game/hudSync.ts`)
- **`src/game/hud/state.ts`** & **`src/game/hudSync.ts`**:
  - Copy a fixed 4-element `HudSkillSlot[]` array (`skillId`, `name`, `sourceItemName`, `sourceSlot`, `charges`, `maxCharges`, `cooldownPct`, `energyCost`, `ready`, `activePhase`) once per frame into `HudState` without mutating ECS state.
- **`src/game/hud/actionDock.ts`** & **`src/game/hud/actionDock.css`**:
  - Render clickable `1`–`4` skill slots with a CSS `conic-gradient` radial cooldown sweep, charge badge (`hidden` when `maxCharges <= 1`), `ad-insufficient` energy-insufficient state, and accessible hover/focus tooltip naming the skill, cost, and granting item.
- **`src/game/hud/inventory.ts`** & **`src/game/hud/character/characterScreen.ts`**:
  - Provide slot assignment/swap controls issuing `assignSkill` / `swapSkillSlots` commands across `1`–`4`.
