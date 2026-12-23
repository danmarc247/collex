## MODIFIED Requirements

### Requirement: Name tables by tier
Named action gear SHALL keep its authored name. For other gear, tier 1 SHALL keep the base name; tier 2 SHALL prefix one of 8 words to the base name; tier 3 SHALL prefix one of 8 other words; tier 5 SHALL append a suffix chosen from 4 (Batch, Lot, Series, Unit, each with a batch number); tier 6 SHALL use one of 6 name templates that contain the base name.

#### Scenario: Tier 2 name
- **WHEN** a tier 2 item is generated from base "Shock Baton"
- **THEN** its name is one of the 8 tier 2 prefixes, a space, then the base name

#### Scenario: Tier 5 name
- **WHEN** an ordinary tier 5 item is generated
- **THEN** its name is the base name, a comma, one of the 4 suffix words and a batch number from 2 to 40

### Requirement: Tell tables
Each tier SHALL retain its tell pool (8, 8, 8, 6, 5 and 6 lines respectively for tiers 1 through 6). Each generated item SHALL receive one tell from its tier. Named gear SHALL place its own sentence before the rolled tell.

#### Scenario: Plain tell
- **WHEN** an ordinary tier 3 item is generated
- **THEN** its flavour is one tier 3 tell with placeholders filled

#### Scenario: Relic tell
- **WHEN** a relic is generated
- **THEN** its flavour is the relic sentence, a space, then one tier 4 tell

## ADDED Requirements

### Requirement: Equipment actions
New Rare and higher equipment, including gear promoted to Rare, SHALL grant at least one usable action. A Rare armor or lanyard roll without an automatic action SHALL provide a reserve action assignable in Skills. Socket gems SHALL remain passive. The inspector SHALL show granted actions separately from passive effects.

#### Scenario: Rare gear
- **WHEN** a Rare item rolls in any equipment slot
- **THEN** it grants a valid action for keys 1–4

#### Scenario: Named builds
- **WHEN** a named action piece rolls
- **THEN** its action and passive stats or effects persist on save and the action can fill an empty key

#### Scenario: Inspect gear
- **WHEN** a player inspects an action item or a passive gem
- **THEN** only an action item lists a bindable action
