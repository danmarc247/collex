# loot-filter Specification

## Purpose

Rules the player sets to decide which dropped items are shown, dimmed or hidden, and the screen to edit them.

## Requirements

### Requirement: Rule model
A loot filter SHALL be an ordered list of at most 32 rules. A rule SHALL have a name (up to 24 characters), an enabled flag, conditions and an action, with the fields of the reference below.

#### Scenario: Rule limit
- **WHEN** a 33rd rule is added
- **THEN** it is refused and the list stays at 32 rules

#### Reference: Rule model

| Part | Field | Values |
|---|---|---|
| condition | `tierMin`, `tierMax` | 1 to 6 |
| condition | `kinds` | any of `weapon`, `head`, `chest`, `gloves`, `boots`, `lanyard`, `lens`, `cue`, `prop` |
| condition | `weaponClasses` | weapon classes |
| condition | `bases` | base ids |
| condition | `affixGroups` | `flat`, `plain`, `conditional`, `refund`, `paradox` |
| condition | `affixIds` | affix ids |
| action | `label` | `full`, `compact` or `hidden` |
| action | `beam` | boolean |
| action | `sound` | `default`, `none` or `alert` |

### Requirement: Rule matching
An empty condition list SHALL match everything. Several conditions of different types SHALL all have to match; several values of one type SHALL match if any value matches.

#### Scenario: Matching
- **WHEN** a rule has `tierMax 2` and `kinds [boots, gloves]` and a tier 2 boots item and a tier 3 boots item are tested
- **THEN** the first matches and the second does not

#### Scenario: Empty conditions
- **WHEN** a rule has no conditions
- **THEN** it matches every item

#### Scenario: Affix condition
- **WHEN** a rule has `affixIds [flat_damage]` and an item has the affixes `flat_damage` and `plain_crit`
- **THEN** the rule matches the item

### Requirement: First match wins
The filter SHALL give the action of the first enabled rule whose conditions match the item. An item that no rule matches SHALL get `label: full`, `beam: true`, `sound: default`. A disabled rule SHALL be skipped.

#### Scenario: Order decides
- **WHEN** rule 1 hides tier 1 and tier 2, rule 2 shows `shotgun` class with `alert`, and a tier 2 shotgun drops
- **THEN** the result is `hidden`, because rule 1 matched first

#### Scenario: Reordered
- **WHEN** the same two rules swap places
- **THEN** the tier 2 shotgun gets `label full`, `sound alert`

#### Scenario: No rule matches
- **WHEN** the list is empty
- **THEN** every item gets `full`, beam on, sound `default`

#### Scenario: Disabled
- **WHEN** rule 1 is disabled
- **THEN** the result for the tier 2 shotgun is as if rule 1 did not exist

### Requirement: Safety rules
An item of tier 6, an item with at least one paradox affix, and an item of a base the player has not owned or seen in this save yet SHALL always get `label full` and `beam true`, whatever the rules say. Their `sound` MAY be `none` only if a matching rule says so.

#### Scenario: Artifact is never hidden
- **WHEN** a rule hides every item (no conditions, `label hidden`) and a tier 6 item drops
- **THEN** the result for that item is `label full`, `beam true`

#### Scenario: Paradox affix
- **WHEN** the same rule is active and a tier 5 item with a paradox affix drops
- **THEN** it is shown in full

#### Scenario: First of a base
- **WHEN** the same rule is active, the player has never had a `kevlar_rig`, and a tier 1 `kevlar_rig` drops
- **THEN** it is shown in full; a second tier 1 `kevlar_rig` is hidden

### Requirement: Effect on labels, beams and sounds
`label hidden` SHALL remove the item's name label; `compact` SHALL show the tier shape and the first 12 characters of the name; `full` SHALL show the name as today. `beam false` SHALL remove that drop's light beam and ground ring but keep the box. `sound none` SHALL silence the drop sound and the pickup sound of that item; `alert` SHALL play the existing tier 5 pickup sound for it. The filter SHALL NOT change the drop's existence, position, pickup range or what the inventory receives.

#### Scenario: Hidden label
- **WHEN** a tier 1 item drops and the active rule says `label hidden`
- **THEN** `HudState.loot` has no entry for it

#### Scenario: Compact label
- **WHEN** a "Boom-Pole Sonic Cannon" drops under a `compact` rule
- **THEN** its label text is "Boom-Pole So" (12 characters) with its tier shape

#### Scenario: Beam off
- **WHEN** a drop's rule has `beam false`
- **THEN** the beam instance count for that drop is 0 and its box instance is still present

#### Scenario: Sound none
- **WHEN** a tier 1 drop's rule has `sound none`
- **THEN** the drop and pickup events for it start no audio voice

#### Scenario: Sim is unchanged
- **WHEN** the same seed and input list is run with the filter off and with a strict filter
- **THEN** the simulation snapshots are identical after 3600 steps

#### Scenario: Hidden item is still picked up
- **WHEN** the player uses the normal pickup command within range of a hidden gear drop with room in the bag
- **THEN** the item enters the bag as it would without the filter

### Requirement: Presets
There SHALL be four presets: `all` (no rules; the default), `tier2` (hide tier 1 labels, beams and sounds), `tier3` (hide tiers 1 and 2) and `strict` (hide tiers 1 to 3, show tier 4 compact without sound, show tier 5 in full with `alert`). Choosing a preset SHALL replace the rule list with the preset's rules, which are then editable. The editor SHALL show which preset the list still equals, or "Custom".

#### Scenario: Strict preset
- **WHEN** the `strict` preset is active and tier 1, 3, 4 and 5 items drop
- **THEN** tiers 1 and 3 are hidden, tier 4 is compact with sound none, tier 5 is full with alert

#### Scenario: Custom after edit
- **WHEN** the `tier2` preset is chosen and a rule is edited
- **THEN** the editor shows "Custom"

#### Scenario: Default
- **WHEN** a new save loads
- **THEN** the preset is `all` and nothing is hidden

### Requirement: Editor screen
Options SHALL have a "Loot filter" tab that holds the editor. Every edit SHALL be saved at once. The editor SHALL describe each rule by its conditions and action and list the rules in order, allow add, delete, move up, move down, enable and disable, and edit of every condition and action, using only buttons and checkboxes reachable by keyboard and gamepad. It SHALL show the safety rules as a fixed note at the end of the list.

#### Scenario: Reorder by keyboard
- **WHEN** focus is on "Move up" of rule 2 and Enter is pressed
- **THEN** rule 2 becomes rule 1 and focus stays on that rule's "Move up" button

#### Scenario: Back closes
- **WHEN** Escape is pressed in the editor
- **THEN** Options closes, the menu below it is the top screen, and the rules were saved

### Requirement: Presets keep own rules safe
Choosing a preset SHALL ask once before it replaces the player's own rules.

#### Scenario: Preset over own rules
- **WHEN** the list is "Custom" and a preset is pressed once
- **THEN** the rules stay and the button asks; a second press replaces them

### Requirement: Match counts in the editor
Beside each rule the editor SHALL show how many of the 100 sample drops (generated from seed 7 at the player's level) and of the bag's items it matches.

#### Scenario: Live counts
- **WHEN** a rule `tierMax 1` is added and the 100 sample drops of seed 7 contain 41 tier 1 items
- **THEN** the rule row shows "41 of 100"

### Requirement: Persistence
The filter SHALL be saved with the settings under the key `lootFilter` as `{ v: 1, preset, rules }`, validated with zod, with the default `{ v: 1, preset: 'all', rules: [] }`. A settings object without `lootFilter` SHALL load with the default. A malformed filter SHALL be replaced by the default and SHALL NOT discard the other settings.

#### Scenario: Round trip
- **WHEN** a 3-rule filter is saved and the game is reloaded
- **THEN** the same 3 rules load in the same order

#### Scenario: Old settings
- **WHEN** settings saved before this change are loaded
- **THEN** `lootFilter` is the default and volumes and quality are unchanged

#### Scenario: Malformed filter
- **WHEN** the stored filter has a rule with `tierMin 9`
- **THEN** the filter is the default and the other settings load unchanged

### Requirement: Budget
Evaluating the filter SHALL cost no allocation per call and at most 20 microseconds for a 32-rule list on the mid tier. Evaluation SHALL happen once per drop when it appears and again only when the rules change, not once per frame.

#### Scenario: Evaluation count
- **WHEN** 10 drops lie in range for 300 frames and the rules do not change
- **THEN** the filter has been evaluated 10 times

#### Scenario: Rules change
- **WHEN** the rules change while 10 drops are in range
- **THEN** the filter is evaluated 10 more times, once each

### Requirement: Compare gear before pickup
During campaign combat a full equipment label SHALL indicate an empty slot or a gain in projected DPS, integrity or armor. Hover and focus SHALL expose the signed differences including tradeoffs. Comparable drops SHALL remain individually selectable after combat. Comparisons SHALL leave inventory, filter decisions, skills and pickup behavior unchanged. When more labels qualify than fit, visible tier 4–6 gear, empty slots and projected gains SHALL take precedence over ordinary duplicates.

#### Scenario: Compare a replacement
- **WHEN** a player hovers or focuses a full label for wearable gear
- **THEN** the comparison shows projected combat changes against current equipment and refreshes after a swap

#### Scenario: A late relic in a crowded room
- **WHEN** fourteen ordinary duplicate labels already qualify and a relic is visible
- **THEN** the relic receives a label while the cap stays at fourteen and hidden drops stay hidden
