# ui-skill-loadout-configurator Specification

## Purpose

Let players inspect skill effects and change their active skill slots from the keyboard or action dock, retaining choices across saves.

## Requirements

### Requirement: Configurator overlay toggle and HUD entry point
The HUD SHALL provide a Skill Loadout Configurator modal overlay registered in `overlayMachine` under `'skillLoadout'`, toggled by pressing `[K]` during `'playing'` flow or clicking a `[K] SKILLS` button on `actionDock.ts`, with mutual exclusion against all other overlays, `Escape` and backdrop dismissal, and `capturesInput()` parity.

#### Scenario: Toggle configurator via hotkey and HUD button
- **WHEN** the game is in `'playing'` flow with no overlay open and the player presses `KeyK` or clicks the `[K] SKILLS` hotbar button
- **THEN** the HUD sets `data-overlay="skillLoadout"`, mounts the visible configurator dialog, and `hud.capturesInput()` returns `true`; pressing `KeyK` again closes it back to `data-overlay="none"` and `hud.capturesInput()` returns `false`

#### Scenario: Dismiss configurator via Escape or mutually exclusive overlay
- **WHEN** the `skillLoadout` overlay is open and the player presses `Escape`, clicks the modal backdrop, or toggles `inventory` (`[I]`)
- **THEN** the `skillLoadout` dialog closes cleanly without overlapping overlays (`data-overlay="none"` on Escape/backdrop, or `data-overlay="inventory"` on `[I]`)

### Requirement: Active skill bar mirror and Primary/Dash display
The Skill Loadout Configurator SHALL mirror the active hotbar slots `1`–`4` beside read-only Primary (`LMB`), Secondary (`RMB`) and Dash tiles that reflect the equipped weapon class and the dodge. The Dash tile and the four slots SHALL show the keys bound to `dodge` and `skill1` to `skill4`, by default `SPC` and `1`–`4`.

#### Scenario: Render active slots 1 to 4 alongside Primary and Dash slots
- **WHEN** the configurator opens while the player has an equipped weapon and active skills in slots `1`–`4`
- **THEN** the configurator displays read-only `LMB` (current weapon class name), `RMB`, and `SPC` (Dodge) tiles alongside four interactive slot buttons labeled `1`–`4` matching the live `SkillLoadoutState`

#### Scenario: Rebound skill
- **WHEN** `skill2` is bound to `KeyT` and the configurator is open
- **THEN** its second slot shows T

### Requirement: Assign, swap, clear, and duplicate-prevent active skills
The configurator and simulation SHALL allow assigning any unlocked active skill (Chassis Profile skill or item-granted skill) to slots `1`–`4`, swapping any two slots `1`–`4`, and clearing a slot to `null`; assigning a skill already bound to another slot SHALL automatically swap the two slots so duplicate bindings never occur.

#### Scenario: Assign unlocked skill and clear slot
- **WHEN** the player selects slot `2`, assigns an unlocked active skill via `assign_skill`, and then clears slot `2` (`skillId: null`) in a subsequent step
- **THEN** after the assign step `getSkillLoadout(sim).slots[1].skillId` equals that skill id, and after the clear step `slots[1].skillId` equals `null`

#### Scenario: Auto-swap prevents duplicate assignment across slots 1 to 4
- **WHEN** skill `A` is bound in slot `1` and skill `B` is bound in slot `3`, and the player dispatches `assign_skill` for skill `A` into slot `3`
- **THEN** within one simulation step skill `A` moves to slot `3`, skill `B` moves to slot `1`, and no skill id appears in more than one slot

#### Scenario: Swap two occupied slots directly
- **WHEN** the player swaps slot `1` and slot `4` via the configurator (`swap_skill_slots`)
- **THEN** within one simulation step slot `1` and slot `4` exchange their `skillId`, cooldown, and charge states deterministically

### Requirement: Locked and unowned skill gating
Both the simulation (`assign_skill`) and the configurator UI SHALL prevent assigning locked Chassis Profile skills or unowned item-granted skills, while keeping them inspectable with clear unlock-level or item-source messaging.

#### Scenario: Block assigning locked chassis skill with unlock level message
- **WHEN** the player's character level is below a Chassis Profile skill's unlock level and an `assign_skill` command or UI assignment is attempted for that skill
- **THEN** the simulation leaves `getSkillLoadout(sim).slots` unchanged and the configurator displays the required unlock level message while disabling assignment

#### Scenario: Block assigning unowned item-granted skill with source message
- **WHEN** no equipped item or socketed lens/cue grants a given item-granted skill and an `assign_skill` command or UI assignment is attempted for that skill
- **THEN** the simulation leaves `getSkillLoadout(sim).slots` unchanged and the configurator displays the required item/equipment source message while disabling assignment

### Requirement: Skill inspector and augmentation modifier nodes
Selecting any skill in the configurator (locked or unlocked) SHALL render its icon/glyph, damage/ailment/paint tags, cooldown, Energy cost, range/AoE radius, and active Skill Modifier / Augmentation nodes from registered modifier providers.

#### Scenario: Inspect skill telemetry, tags, and active augmentation modifiers
- **WHEN** the player selects a skill in the configurator catalog or active bar mirror
- **THEN** the inspector displays the skill's icon/glyph, Energy cost, cooldown, range/AoE, damage and ailment/paint tags, and all active augmentation modifier nodes (including active Chassis Profile perks/keystones and an extensible hook for future passive/rune modifiers)

### Requirement: Live hotbar sync, save persistence, skinning, and provider extensibility
Changes made in the configurator SHALL immediately update the live action dock and `Sim` active skill slots on the next frame, SHALL persist across `toSave()` and `applySave()` reloads, SHALL style via `skinTokens.css` CSS custom properties with noir fallbacks, and SHALL support registering new skill categories and modifier providers without modifying core panel code.

#### Scenario: Live hotbar updates immediately and persists across save and reload
- **WHEN** the player rebinds slots `1`–`4` in the configurator, advances one frame, exports save JSON via `toSave(sim)`, and hydrates a fresh `Sim` via `applySave()`
- **THEN** the live action dock immediately reflects the new slot order on the next frame, and the reloaded `Sim` restores the exact same `1`–`4` slot bindings for all still-eligible skills

#### Scenario: Configurator respects skinTokens CSS variables and custom skill category provider
- **WHEN** custom `--ui-*` CSS custom properties are defined on `:root` and a third-party skill category provider is registered via `registerSkillCategoryProvider`
- **THEN** the configurator panel consumes the `--ui-*` token values and renders the custom category tab/section and its skills without modifying `skillLoadoutPanel.ts`
