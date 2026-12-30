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
- **THEN** it loads as "Prototype Rubber Boots" with its saved flavour text

### Requirement: Plain item names
Every item name SHALL end with the plain word for the thing: a weapon with Hammer, Baton, Shotgun, Rifle, Floodlight or Megaphone, head gear with Visor or Goggles, chest gear with Coat or Vest, gloves with Gloves, boots with Boots or Waders, a badge with Badge, a lens with Lens and a cue with Cue.

#### Scenario: A name says what the thing is
- **WHEN** the names of every base, relic, named piece and boss trophy are read
- **THEN** each ends with a word of its slot

### Requirement: Names that tell designs apart
The name of a relic or of named action gear SHALL also say what it does, or on Artifact tier SHALL refer to a person, group, place or rule of the story. No two item designs SHALL share a name. The bag and the equipment slots SHALL show the whole name.

#### Scenario: Whole name in the bag
- **WHEN** the bag holds a "Smuggled Speaker Hammer"
- **THEN** its cell shows those three words, not letters or a cut word

### Requirement: Name tables by tier
Named action gear SHALL keep its authored name. For other gear, tier 1 SHALL keep the base name; tier 2 SHALL prefix one of 8 words to the base name; tier 3 SHALL prefix one of 8 other words; tier 5 SHALL prefix one of 4 words (Prototype, Precision, Masterwork, Experimental); tier 6 SHALL prefix one of 6 references to the story (K-03’s, Cell Seven’s, Ordinance 114, Anselm Tern’s, Low Tide, Quarters 4-K).

#### Scenario: Tier 2 name
- **WHEN** a tier 2 item is generated from base "Shock Baton"
- **THEN** its name is one of the 8 tier 2 prefixes, a space, then the base name

#### Scenario: Tier 5 name
- **WHEN** an ordinary tier 5 item is generated
- **THEN** its name is one of the 4 tier 5 words, a space, then the base name

#### Scenario: Artifact name
- **WHEN** an ordinary tier 6 item is generated
- **THEN** its name is one of the 6 story references, a space, then the base name

### Requirement: Relic table
Tier 4 items SHALL be one of 12 relics, each with a fixed name, a fixed base item, one effect (cardboard_decoy for 8, static_debt for 4) and one flavour sentence; a relic roll SHALL pick only relics of the requested slot and weapon class, falling back to any relic of the slot.

#### Scenario: Relic of a slot
- **WHEN** a tier 4 weapon of class baton is requested
- **THEN** the relic is Static Baton or Spark Baton

#### Scenario: Relic effect
- **WHEN** Static Baton is generated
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
Each Sector V boss SHALL award its named Legendary and eligible Artifacts SHALL use the catalog friction thresholds. Each of the seven items SHALL grant an action of its own while equipped, which no other item grants. Blood Orbit is also a skill of every chassis from level 3.
#### Scenario: Zone trophies
- **WHEN** a paying Sector V zone boss dies
- **THEN** its Legendary drops and Parallax also drops its Artifact from 50 friction
#### Scenario: Finale trophies
- **WHEN** the Sovereign pays its first victory reward
- **THEN** the pole-cannon drops and Artifact rolls give Singularity from 1 friction or Shroud from 25 without duplicate names
#### Scenario: Bind trophy
- **WHEN** a player equips any of the seven trophies
- **THEN** its distinct action can be cast from the hotbar and is removed on unequip, except that Blood Orbit stays usable from level 3
