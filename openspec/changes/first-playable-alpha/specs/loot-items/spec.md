## ADDED Requirements

### Requirement: Seeded item generation
Items SHALL be generated from the loot RNG domain only, in six tiers (Common, Uncommon, Rare, Epic, Legendary, Artifact) with tier-dependent affix counts and a narrative tell per tier.

#### Scenario: Same roll, same item
- **WHEN** an item is generated twice from equal RNG state and parameters
- **THEN** both items are deeply equal

#### Scenario: Tier shapes the item
- **WHEN** items of tiers 1 to 6 are generated
- **THEN** Common has no affixes and Uncommon has one or two flat or plain affixes, Legendary and Artifact are Rig Frames with a lens and a cue socket, and only Artifact carries paradox affixes

#### Scenario: Artifact unlocks at level 25
- **WHEN** a level 25 character has zero Friction
- **THEN** the non-elite Artifact weight is 0.0004

### Requirement: Drops and pickup
Slain enemies SHALL drop scrip and sometimes items; nearby currency is collected automatically and gear requires a pickup command and free space.

#### Scenario: Kill drops loot
- **WHEN** an elite enemy dies
- **THEN** at least one drop entity appears and a drop event is emitted

#### Scenario: Pickup
- **WHEN** the player requests pickup near an item drop with free inventory space
- **THEN** the item is in the inventory, the drop is gone and a pickup event is emitted

#### Scenario: Full inventory
- **WHEN** the inventory holds its capacity of items
- **THEN** item drops stay on the floor

### Requirement: Equipment and stats
Equipping SHALL move an item into its slot, return the previous one to the inventory, and change the derived stats.

#### Scenario: Equip swaps
- **WHEN** an equip command names a weapon in the inventory
- **THEN** it is the equipped weapon and the former weapon is in the inventory

#### Scenario: Stats follow equipment
- **WHEN** a chest piece with retention is equipped
- **THEN** maximum health rises by that amount

### Requirement: Stims
A stim SHALL restore health over a short time and use one charge.

#### Scenario: Use a stim
- **WHEN** useStim is commanded at half health with one stim
- **THEN** stims become zero and health rises
