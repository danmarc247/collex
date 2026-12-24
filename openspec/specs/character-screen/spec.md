# character-screen Specification

## Purpose

Show equipment, character statistics and the effect of a gear swap together in the inventory.

## Requirements

### Requirement: Character tab
The inventory panel SHALL open with CHARACTER & GEAR selected, showing stats, paper doll and bag together. Registered extensions SHALL appear as additional tabs. Switching tabs SHALL NOT change the panel size or move other HUD elements.

#### Scenario: Open on CHARACTER & GEAR
- **WHEN** the inventory opens for the first time
- **THEN** CHARACTER & GEAR is selected with stats, paper doll and bag visible together

#### Scenario: Return to CHARACTER & GEAR
- **WHEN** a registered extension is selected and the player returns to CHARACTER & GEAR
- **THEN** the bag hidden by the extension is visible again alongside the paper doll and character stats

#### Scenario: Keyboard
- **WHEN** focus is on CHARACTER & GEAR with an extension registered and ArrowRight is pressed
- **THEN** the extension is selected and focused, ArrowLeft returns to the primary tab, and Enter or Space activates a focused tab

### Requirement: Numbers come from the simulation
Every number on the character screen SHALL be computed by the simulation's own exported functions and constants (`buildSheet`, `weaponDamage`, `xpForLevel`, `maxHpFor`, `affixCap`, `levelScale`, `PLAYER`, `WEAPONS`). The stats SHALL be the ones combat uses: equipment, chassis profile and unlocked passives together. The HUD SHALL read only the store and SHALL NOT write game state.

#### Scenario: Chassis bonuses
- **WHEN** any chassis profile is active at any level
- **THEN** every stat on the screen equals the stat combat uses, and changing the profile changes the screen

#### Scenario: Read-only store block
- **WHEN** the game copies the HUD state
- **THEN** it includes `character` with level, XP, XP needed, weapon class, whether a weapon is equipped and the active chassis profile, and nothing the HUD sends changes them

### Requirement: Damage waterfall
The waterfall SHALL show, per hit before combo multipliers, the weapon base damage, flat damage affixes, level scaling, percentage damage affixes and crit expectation as consecutive segments with exact numbers to one decimal, and the expected hit as total. Crit expectation SHALL be the hit times crit chance times (crit multiplier minus 1), with the chance capped at 100 %.

#### Scenario: Worked example
- **WHEN** a weapon of base damage 20 with a +4 damage affix, +25 % damage, +8 % crit chance and +25 % crit damage is equipped at level 11 and no other bonus applies
- **THEN** the segments read 20.0, +4.0, +19.2, +10.8 and +10.8, and the expected hit reads 64.8

#### Scenario: Level 1
- **WHEN** the same build is shown at level 1
- **THEN** the level segment reads +0.0 and the expected hit reads 36.0

### Requirement: Stat radar
The radar SHALL have six axes: expected hit, crit chance, attack speed, mitigation (1 minus 100 over (100 plus armour)), maximum health and move speed. It SHALL draw the base character (level only, no items) as a dashed outline and the equipped build as a filled shape, and a third outline for the previewed swap when one is active. Each axis SHALL share one scale across the three shapes.

#### Scenario: Mitigation axis
- **WHEN** the build has 100 armour
- **THEN** the mitigation axis reads 50 %

#### Scenario: Health axis
- **WHEN** the character is level 6 with +40 retention
- **THEN** the base health reads 160 and the build health reads 200

### Requirement: Slot cards
Each of the six slots SHALL have a card with the slot name, the item name, item level, item picture and tier pips, and the tier name for screen readers, so tier is never shown by colour alone. The details of the inspected item SHALL show for each affix its value, its lowest and highest roll at the item's level and a range bar with a mark at the rolled value. An empty slot SHALL read EMPTY.

#### Scenario: Range bar
- **WHEN** a level 11 chest has a retention affix (8 to 20, growth 0.15) rolled at 35
- **THEN** its bar in the item details spans 20 to 50 and the mark sits at 50 % of the bar

#### Scenario: Paradox affix
- **WHEN** a paradox affix is shown
- **THEN** its bar spans 2 to 3.5 times the scaled maximum and the row is marked PARADOX

### Requirement: Compare on hover and focus
When a bag item is hovered or focused, the screen SHALL show, for every stat that would change, the delta between the build with that item swapped in and the current build, with an up marker for a gain and a down marker for a loss, the radar SHALL draw the swapped build, and the waterfall SHALL show the swapped expected hit next to the current one.

#### Scenario: Weapon swap
- **WHEN** the equipped weapon has 24 damage and the hovered weapon has 30 damage and +10 % crit chance
- **THEN** the compare chart lists ▲ +6 Damage and ▲ +10 Crit chance %, and nothing else

#### Scenario: Nothing equipped in the slot
- **WHEN** a pair of boots with +5 armour is hovered and no boots are equipped
- **THEN** the chart lists ▲ +5 Armor

#### Scenario: Leaving the item
- **WHEN** hover and focus leave the bag item
- **THEN** the compare chart is empty and the radar shows two shapes

### Requirement: XP bar
The screen SHALL show the character level and a bar with the XP and the XP needed for the next level. The bar SHALL be filled by whole percent, rounded down.

#### Scenario: Partial level
- **WHEN** the character is level 3 with 78 of 149 XP
- **THEN** the bar is 52 % full and reads UNIT LV 3 and 78 / 149 XP

#### Scenario: Level cap
- **WHEN** the character is level 30
- **THEN** the bar is full and reads MAX

### Requirement: Posable avatar
The avatar SHALL be an abstract 2D figure of named joints and segments placed by forward kinematics from joint angles, with the poses idle, aim, strike and guard. Segments that carry an equipped slot SHALL be highlighted. Hovering or focusing a slot card or a bag item SHALL ease the figure to that slot's pose and mark the slot's segments.

#### Scenario: Forward kinematics
- **WHEN** a two-segment chain of lengths 10 and 10 has angles 0 and 90 degrees from a root at (0, 0)
- **THEN** the end joint is at (10, 10) in screen coordinates (y down)

#### Scenario: Slot pose
- **WHEN** the weapon card is focused
- **THEN** the figure moves to the strike pose and the weapon arm segments are marked

### Requirement: Motion
Value changes on the screen SHALL animate with D3 interpolators driven by one animation-frame loop that runs only while the screen is open. Under reduced motion or in test mode every value SHALL take its end state at once.

#### Scenario: Loop stops when closed
- **WHEN** the inventory closes
- **THEN** no animation frame of the character screen is pending

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and an item is equipped
- **THEN** the radar and waterfall show the new values in the same frame

### Requirement: Reach and readability
Every control on the character screen SHALL be a focusable button reachable by Tab, arrow keys and the gamepad focus order of the inventory. Text SHALL stay readable at text size 0.85 and 1.3, and the screen SHALL fit without horizontal scrolling at 640 by 360 and at 3840 by 2160.

#### Scenario: Small viewport
- **WHEN** the CHARACTER & GEAR tab is shown at 640 by 360
- **THEN** the panel has no horizontal scrollbar and its content scrolls vertically inside the panel
