# Capability: Character Sheet and Inventory UI

## ADDED Requirements

### Requirement: Three-Column Editorial Shell and Typography Floor
The inventory overlay SHALL render a responsive 3-column editorial layout across `1280x720` to `3840x2160` viewports using `Bodoni Moda` headers and `IBM Plex Mono` tabular numerals. Every text element, badge, and label SHALL compute to at least `12px` (`13px` minimum for Combat Profile and Comparison values) with WCAG AA contrast (`>= 4.5:1`) and zero layout overflow.

#### Scenario: 3-column layout fits 1280x720 and 4K without overflow or microscopic text
- **GIVEN** the game renders the inventory overlay at `1280x720` and `3840x2160` viewports
- **WHEN** computed typography and container geometry are inspected across all three columns
- **THEN** all three columns display side-by-side with `scrollWidth <= clientWidth` and `scrollHeight <= clientHeight`
- **AND** every visible text node has computed `fontSize >= 12px` (`>= 13px` in Combat Profile and Comparison readouts)

#### Scenario: Text scale 0.85 and 1.3 preserve minimum 12px floor and zero overflow
- **GIVEN** HUD `textScale` is set to `0.85` and then `1.3`
- **WHEN** the inventory overlay opens at `1280x720`
- **THEN** no visible label drops below `12px` and no horizontal overflow occurs

### Requirement: Interactive 3D K-04 Rig Viewport
The left column SHALL mount an interactive 3D K-04 Rig Viewport using `three/webgpu` and `three/tsl` (`?forceWebGL=1` compatible) supporting pointer drag-rotate and keyboard/gamepad yaw. The rig SHALL preview equipped weapon and armor silhouettes plus live ailment or suit accent glow read-only from HUD state, and SHALL halt rendering when closed.

#### Scenario: Rig viewport orbits on drag and updates weapon silhouette on equip
- **GIVEN** the inventory overlay is open with an armed K-04 loadout
- **WHEN** the player drags across the 3D rig viewport and equips a different weapon class
- **THEN** viewport camera yaw updates smoothly and the displayed weapon silhouette switches to the equipped class
- **AND** simulation state remains unmutated by viewport interaction

#### Scenario: Active ailment state updates rig viewport glow without mutating ECS
- **GIVEN** the player has an active `burn` or `shock` ailment in HUD state
- **WHEN** the 3D rig viewport renders with the inventory open
- **THEN** K-04's preview accent glow reflects the active ailment hue
- **AND** `snapshot().player.ailments` remains identical before and after rendering

#### Scenario: Rig viewport halts rendering when inventory closes
- **GIVEN** the inventory overlay is open and the 3D rig viewport loop is active
- **WHEN** the player closes the inventory overlay
- **THEN** the rig viewport stops scheduling render frames immediately

### Requirement: Magnetic Equipment Slots, Socket Badges, and 1-2-3-4 Skill Strip
Six magnetic equipment slots (`weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`) SHALL flank the rig viewport, displaying tier color bars, calibration badges, and socketed Lens/Cue badges. Below the viewport, a `1-2-3-4` Granted Skill Preview Strip SHALL display the four active skill slots derived from equipped gear and modules.

#### Scenario: Equipped gear renders socketed Lens and Cue badges in slot cells
- **GIVEN** an equipped Tier 5 chest frame socketed with a Lens gem and a Cue core
- **WHEN** the inventory overlay renders the magnetic equipment slots
- **THEN** the `chest` slot displays its tier color bar, calibration badge, and distinct Lens and Cue socket badges

#### Scenario: Granted Skill Preview Strip displays 1-2-3-4 skills from equipped loadout
- **GIVEN** K-04 has equipped gear and modules granting active skills in slots `1` through `4`
- **WHEN** the left column renders the Granted Skill Preview Strip
- **THEN** slots `[1]`, `[2]`, `[3]`, and `[4]` display each granted skill name, key badge, and cost or empty-slot indicator

### Requirement: 40-Cell Tactical Bag Grid with Filters, Sort, and Lock
The bag column SHALL render a 40-cell tactical bag grid with tier color bars (Tiers 1-6), item glyphs, calibration badges, and lock icons. Filter pills (`ALL`, `GEAR`, `AUGMENTATIONS`, `JUNK`) and a sort toggle (`RARITY`, `POWER`, `SLOT`) SHALL reorder visible cells deterministically without mutating ECS bag order.

#### Scenario: Filter pills narrow bag cells without mutating simulation inventory
- **GIVEN** a bag containing weapons, armor, Lens/Cue modules, and skill-granting items
- **WHEN** the player cycles through `GEAR`, `AUGMENTATIONS`, `JUNK` and `ALL`
- **THEN** only matching items appear in the grid while `snapshot().inventory.items` order and count stay unchanged

#### Scenario: Sort cycle orders bag items deterministically by Rarity, Power, and Slot
- **GIVEN** bag items spanning multiple tiers, levels, and scrip values
- **WHEN** the player cycles the sort button through `RARITY`, `POWER`, and `SLOT`
- **THEN** cells sort by descending tier then level, descending power, or slot order then descending tier respectively, breaking ties by ascending `item.id`

#### Scenario: Lock toggle protects bag items from scrap, sell, and drop commands
- **GIVEN** an item in the bag with lock toggled on via `{ type: 'toggle_lock', itemId }`
- **WHEN** `scrap`, `sell`, or `drop` is issued for that `itemId`
- **THEN** the simulation rejects the command cleanly and the item remains in `snapshot().inventory.items`

### Requirement: Dual-Mode D3 Combat Profile and Formula Tooltips
The right column SHALL display a D3 Combat Profile breaking down Offense (DPS, Hit, Crit), Survival (EHP, Armor, Shield, Resistances), Mobility (Move, Dodge), Active Survival Passives, and Ailment Mastery with `>= 13px` tabular numbers. Hovering or focusing any stat row SHALL reveal its live simulation formula derived from `src/sim/` helpers.

#### Scenario: Combat Profile renders Offense, Survival, Mobility, Passives, and Ailment Mastery
- **GIVEN** an armed K-04 character with equipment, resistances, and survival passives
- **WHEN** the right column is in D3 Combat Profile mode
- **THEN** Offense DPS/Crit, Survival EHP/Armor/Shield/Resistances, Mobility/Dodge, Active Survival Passives, and Ailment Mastery render with `>= 13px` tabular numerals

#### Scenario: Hovering or focusing a stat row reveals its live simulation formula
- **GIVEN** the right column displays the D3 Combat Profile
- **WHEN** the player hovers or focuses the Expected Hit or Mitigation stat row
- **THEN** a formula breakdown tooltip displays the exact simulation equation and current contributing terms

### Requirement: Side-by-Side Item Comparison Card
Inspecting or comparing an item SHALL switch the right column seamlessly to a Side-by-Side Item Comparison Card against the equipped slot item. The card SHALL display signed green/red stat deltas with directional glyphs, granted active/passive skill preview, affix roll range bars, `0..15` calibration pips, and one-click action buttons.

#### Scenario: Hovering or focusing a bag item switches right column to Side-by-Side Comparison
- **GIVEN** a weapon is equipped and a different weapon sits in the bag
- **WHEN** the player hovers or focuses the bag weapon
- **THEN** the right column switches to Side-by-Side Comparison showing signed `▲`/`▼` green/red stat deltas, calibration pips, affix roll bars, and Equip/Lock/Scrap actions

#### Scenario: Exiting item focus restores the D3 Combat Profile mode
- **GIVEN** the right column is showing a Side-by-Side Comparison card for a hovered bag item without pin-lock
- **WHEN** pointer hover and keyboard focus leave the bag item
- **THEN** the right column returns smoothly to the D3 Combat Profile view

### Requirement: Smooth GSAP Reveal, Full Input Navigation, and 60 FPS Budget
Opening the sheet SHALL run a logarithmic GSAP reveal (`expo.out`) while keeping close buttons and `Escape` immediately interactive on frame 0, skipping motion under `?test=1` or reduced motion. Every slot, filter, sort, bag cell, and inspector control SHALL be reachable by keyboard and gamepad within a `60 FPS` (`<= 16.6 ms`) frame budget.

#### Scenario: Close button and Escape work immediately during GSAP reveal
- **GIVEN** reduced motion is off and the inventory overlay just opened
- **WHEN** the player clicks the close button or presses `Escape` within `50 ms` of opening
- **THEN** running GSAP tweens cancel cleanly and the overlay closes without stuck opacity or lingering transforms

#### Scenario: Keyboard and gamepad traverse slots, bag cells, filters, and inspector controls
- **GIVEN** the inventory overlay is open with items in slots and bag
- **WHEN** the player navigates using `Tab` / arrow keys or gamepad D-pad / stick and presses `Enter` or gamepad `A`
- **THEN** focus traverses slots, filter pills, sort button, 40-cell bag, and inspector actions, and `B` / `Escape` closes the sheet

#### Scenario: Open sheet maintains 60 FPS frame budget under ?forceWebGL=1
- **GIVEN** Chromium runs `/?test=1&seed=7&scene=hub&forceWebGL=1` with the 3-column inventory open
- **WHEN** `window.__game.bench(60)` executes while orbiting and hovering bag cells
- **THEN** median frame time stays within `16.6 ms` (`>= 60 FPS`) with zero uncaught page or WebGL errors
