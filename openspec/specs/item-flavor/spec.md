# item-flavor Specification

## Purpose

Give generated items reproducible flavour text when they drop.

## Requirements

### Requirement: Flavour is rolled with the item
An item SHALL receive its name and its flavour text when it is generated, drawing from the same seeded stream that rolls its tier and affixes, and SHALL keep both for life; they SHALL NOT change on load or on display, except that an item saved under a name that has since been replaced SHALL show the present name.

#### Scenario: Same seed
- **WHEN** two runs with the same seed generate the same item list
- **THEN** names and flavour texts are identical

#### Scenario: Saved item
- **WHEN** an item is saved and loaded
- **THEN** its name and flavour text come back unchanged from the save

#### Scenario: Saved under an earlier name
- **WHEN** a saved item is called "Rubber Treads, Take 12"
- **THEN** it loads as "Rubber Treads, Batch 12" with its saved flavour text

### Requirement: Name tables by tier
Named action gear SHALL keep its authored name. For other gear, tier 1 SHALL keep the base name; tier 2 SHALL prefix one of 8 words to the base name; tier 3 SHALL prefix one of 8 other words; tier 5 SHALL append a suffix chosen from 4 (Batch, Lot, Series, Unit, each with a batch number); tier 6 SHALL use one of 6 name templates that contain the base name.

#### Scenario: Tier 2 name
- **WHEN** a tier 2 item is generated from base "Shock Baton"
- **THEN** its name is one of the 8 tier 2 prefixes, a space, then the base name

#### Scenario: Tier 5 name
- **WHEN** an ordinary tier 5 item is generated
- **THEN** its name is the base name, a comma, one of the 4 suffix words and a batch number from 2 to 40

### Requirement: Relic table
Tier 4 items SHALL be one of 12 relics, each with a fixed name, a fixed base item, one effect (cardboard_decoy for 8, static_debt for 4) and one flavour sentence; a relic roll SHALL pick only relics of the requested slot and weapon class, falling back to any relic of the slot.

#### Scenario: Relic of a slot
- **WHEN** a tier 4 weapon of class baton is requested
- **THEN** the relic is Static Debt Collector or Apology Prod

#### Scenario: Relic effect
- **WHEN** Static Debt Collector is generated
- **THEN** the item has the effect static_debt and its base is shock_baton

### Requirement: Tell tables
Each tier SHALL retain its tell pool (8, 8, 8, 6, 5 and 6 lines respectively for tiers 1 through 6). Each generated item SHALL receive one tell from its tier. Named gear SHALL place its own sentence before the rolled tell.

#### Scenario: Plain tell
- **WHEN** an ordinary tier 3 item is generated
- **THEN** its flavour is one tier 3 tell with placeholders filled

#### Scenario: Relic tell
- **WHEN** a relic is generated
- **THEN** its flavour is the relic sentence, a space, then one tier 4 tell

### Requirement: Placeholders
A template SHALL fill {n} and {n2} with a random 4 digit serial (1000 to 9999), {k} with one of 8 crew codes (K-04, K-11, G-02, M-17, S-03, A-09, F-21, R-06), {t} with a batch number from 2 to 40 and {base} with the base name; an unknown placeholder SHALL stay as written.

#### Scenario: Serial
- **WHEN** a tell holds {n}
- **THEN** it shows four digits from 1000 to 9999

#### Scenario: Unknown key
- **WHEN** a template holds {zz}
- **THEN** the text keeps "{zz}"

### Requirement: Gems and bricks
Lens and cue gems SHALL take a flavour from their own pool (3 lens tells, 3 cue tells); a Foam Brick SHALL be named "Foam Brick" and take one of 3 brick tells.

#### Scenario: Lens
- **WHEN** a lens is generated
- **THEN** its flavour comes from the lens pool

#### Scenario: Brick
- **WHEN** a Foam Brick drops
- **THEN** its name is Foam Brick and its flavour is one of 3 brick tells

### Requirement: Where flavour is shown
The item tooltip SHALL show the flavour as the last paragraph under the stat lines, using effect text and stat labels from the same file; empty flavour SHALL add no paragraph.

#### Scenario: Tooltip
- **WHEN** an item with flavour is hovered
- **THEN** a paragraph with class tt-flavor holds the text

#### Scenario: No flavour
- **WHEN** an item has an empty flavour string
- **THEN** no tt-flavor paragraph is added

### Requirement: No film wording in item texts
Item names, flavour, effect texts, socket pair texts and stat labels SHALL NOT use film-set wording such as take, cut, reel, slate, director, audience, scene, script or prop, in any Sector. Internal ids are exempt.

#### Scenario: Item text tables
- **WHEN** every text of the shared item tables is checked against the word list
- **THEN** none of them holds a listed word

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

### Requirement: Sector V boss actions
Each Sector V boss SHALL award its named Legendary and eligible Artifacts SHALL use the catalog friction thresholds. Each of the seven items SHALL grant an exclusive action while equipped.
#### Scenario: Zone trophies
- **WHEN** a paying Sector V zone boss dies
- **THEN** its Legendary drops and Parallax also drops its Artifact from 50 friction
#### Scenario: Finale trophies
- **WHEN** the Sovereign pays its first victory reward
- **THEN** the pole-cannon drops and Artifact rolls give Singularity from 1 friction or Shroud from 25 without duplicate names
#### Scenario: Bind trophy
- **WHEN** a player equips any of the seven trophies
- **THEN** its distinct action can be cast from the hotbar and is removed on unequip
