# item-skill-bar Specification

## Purpose

Let players assign item-granted active skills to keys 1 through 4 and see which gear supplies each skill.

## Requirements

### Requirement: Hotbar Input and Action Mapping
The input layer (`src/engine/input.ts`) and simulation actions (`src/sim/world/actions.ts`) SHALL support active slots `1`–`4` (`skill1`..`skill4`) via keyboard `Digit1`–`Digit4`, clickable HUD buttons, and gamepad shoulder-face chords. Simulation systems SHALL read only `Actions.skill1`..`Actions.skill4` and never inspect raw input devices.

#### Scenario: Keyboard, HUD click, and gamepad chord map to skill1..skill4 actions
- **GIVEN** default input bindings in `src/engine/input.ts` and a running game HUD
- **WHEN** `Digit1`–`Digit4` are pressed, a `1`–`4` HUD slot is clicked, or a gamepad shoulder-face chord is polled
- **THEN** the corresponding `Actions.skill1`–`Actions.skill4` flag is set to `true` for the next simulation step
- **AND** `src/sim/` reads only `Actions` without touching DOM or keyboard APIs

### Requirement: Item-Granted Skills and Slot Loadout
Equipped items (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`) and socketed `lens`/`cue` modules SHALL carry `grantedSkills: SkillId[]` in `src/sim/items/types.ts`. Equipping or socketing SHALL auto-fill the first open slot in `1`–`4`, players MAY swap or rebind slots via commands, and unequipping SHALL remove the skill and cancel active channels.

#### Scenario: Equipping an item auto-assigns its granted skill to the first free slot
- **GIVEN** slots `1`–`4` are empty and the player holds an item granting a skill in the bag
- **WHEN** an `equip` command is processed by `step()`
- **THEN** `snapshot().player.skills[0].skillId` equals the item's granted skill
- **AND** `snapshot().player.skills[0].sourceItemId` equals the equipped item's `id`

#### Scenario: Player swaps granted skills between hotbar slots
- **GIVEN** two equipped items grant distinct skills in slot `1` and slot `2`
- **WHEN** a `swapSkillSlots` command for slots `0` and `1` is processed by `step()`
- **THEN** slot `1` holds the skill previously in slot `2` and slot `2` holds the skill previously in slot `1`

#### Scenario: Unequipping a granting item removes the skill and cancels active channeling
- **GIVEN** slot `1` holds a channeled skill granted by the equipped `gloves` item and that skill is actively channeling
- **WHEN** an `unequip` command for `gloves` is processed by `step()`
- **THEN** `snapshot().player.skills[0].skillId` becomes `null`
- **AND** the active channel is cancelled immediately with `phase === 'idle'`

#### Scenario: Socketing a lens or cue module grants its skill through the host item
- **GIVEN** an equipped Rig Frame with an open socket and a `lens` or `cue` module carrying `grantedSkills`
- **WHEN** a `socket` command inserts the module and `step()` runs
- **THEN** the module's granted skill populates an available `1`–`4` slot on `snapshot().player.skills`

### Requirement: Deterministic Skill Execution Engine
The fixed-step (`1/60 s`) skill engine (`src/sim/systems/skills.ts`) SHALL evaluate `SKILL_DEFS` for energy cost, cooldown steps, multi-charge stacks, `windup`/`active`/`recovery` phases, and dodge-cancelability. It SHALL emit `skillCast`, `skillHit`, and `skillReady` events, use zero `Math.random()` or wall-clock calls, and stay under `0.5 ms` per step.

#### Scenario: Skill cast spends energy, advances phases, and emits skill events
- **GIVEN** an equipped skill in slot `1` with `energy >= energyCost`, `charges >= 1`, and an enemy in range
- **WHEN** `Actions.skill1 = true` is stepped through `windupSteps`, `activeSteps`, `recoverySteps`, and `cooldownSteps`
- **THEN** energy decreases by `energyCost`, `sim.events` emits `skillCast` on start, `skillHit` on impact, and `skillReady` when off cooldown
- **AND** energy below `energyCost` or `charges === 0` blocks activation

#### Scenario: Multi-charge skill casts sequentially and recharges deterministically
- **GIVEN** a skill in slot `1` with `maxCharges: 2` and full charges
- **WHEN** `skill1` is cast twice and `step()` runs for `cooldownSteps` steps
- **THEN** charges drop from `2` to `1` to `0` across the two casts
- **AND** after `cooldownSteps` fixed steps, `snapshot().player.skills[0].charges` recovers to `1`

#### Scenario: Dodge cancels a dodge-cancelable skill and runs remain deterministic
- **GIVEN** two identical simulations at `seed = 7` with a dodge-cancelable skill active in `recovery`
- **WHEN** `Actions.dodge = true` is passed to both simulations
- **THEN** the active skill phase cancels to `idle` and the player enters `dodge`
- **AND** `snapshot().player.skills` is deeply identical between both simulations

### Requirement: HUD Active Skill Bar and Tooltips
The HUD (`src/game/hud/actionDock.ts`) SHALL display slots `1`–`4` over the canvas with a radial cooldown sweep, charge badges when `maxCharges > 1`, an energy-dim state when `energy < energyCost`, and accessible hover/focus tooltips showing the granting item name. HUD synchronization SHALL remain one-way read-only.

#### Scenario: HUD skill bar shows radial cooldown, charge badge, energy-dim, and granting tooltip
- **GIVEN** the game boots with `?test=1&seed=7&forceWebGL=1` with equipped items granting skills in slots `1`–`4`
- **WHEN** slot `1` is on cooldown, slot `2` has `maxCharges > 1`, and energy drops below slot `3`'s cost
- **THEN** slot `1` shows a radial cooldown sweep, slot `2` displays its charge count badge, and slot `3` carries the `dock-insufficient` class
- **AND** focusing or hovering a slot displays a tooltip naming the equipped item that grants that skill
