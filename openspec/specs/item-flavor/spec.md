# item-flavor Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Flavour is rolled with the item
An item SHALL receive its name and its flavour text when it is generated, drawing from the same seeded stream that rolls its tier and affixes, and SHALL keep both for life; they SHALL NOT change on load or on display.

#### Scenario: Same seed
- **WHEN** two runs with the same seed generate the same item list
- **THEN** names and flavour texts are identical

#### Scenario: Saved item
- **WHEN** an item is saved and loaded
- **THEN** its name and flavour text come back unchanged from the save

### Requirement: Name tables by tier
Tier 1 SHALL keep the base name; tier 2 SHALL prefix one of 8 words to the base name; tier 3 SHALL prefix one of 8 other words; tier 5 SHALL append a suffix chosen from 4 (Take, Cut, Reel, Slate, each with a take number); tier 6 SHALL use one of 6 name templates that contain the base name.

#### Scenario: Tier 2 name
- **WHEN** a tier 2 item is generated from base "Shock Baton"
- **THEN** its name is one of the 8 tier 2 prefixes, a space, then the base name

#### Scenario: Tier 5 name
- **WHEN** a tier 5 item is generated
- **THEN** its name is the base name, a comma, one of the 4 suffix words and a take number from 2 to 40

### Requirement: Relic table
Tier 4 items SHALL be one of 12 relics, each with a fixed name, a fixed base item, one effect (cardboard_decoy for 8, static_debt for 4) and one flavour sentence; a relic roll SHALL pick only relics of the requested slot and weapon class, falling back to any relic of the slot.

#### Scenario: Relic of a slot
- **WHEN** a tier 4 weapon of class baton is requested
- **THEN** the relic is Static Debt Collector or Apology Prod

#### Scenario: Relic effect
- **WHEN** Static Debt Collector is generated
- **THEN** the item has the effect static_debt and its base is shock_baton

### Requirement: Tell tables
Each tier SHALL have a pool of tell lines (tier 1: 8, 2: 8, 3: 8, 4: 6, 5: 5, 6: 6); a generated item SHALL receive one from the pool of its tier, and a relic SHALL show its own sentence followed by one tier 4 tell.

#### Scenario: Plain tell
- **WHEN** a tier 3 item is generated
- **THEN** its flavour is one tier 3 tell with placeholders filled

#### Scenario: Relic tell
- **WHEN** a relic is generated
- **THEN** its flavour is the relic sentence, a space, then one tier 4 tell

### Requirement: Placeholders
A template SHALL fill {n} and {n2} with a random 4 digit serial (1000 to 9999), {k} with one of 8 crew codes (K-04, K-11, G-02, M-17, S-03, A-09, F-21, R-06), {t} with a take number from 2 to 40 and {base} with the base name; an unknown placeholder SHALL stay as written.

#### Scenario: Serial
- **WHEN** a tell holds {n}
- **THEN** it shows four digits from 1000 to 9999

#### Scenario: Unknown key
- **WHEN** a template holds {zz}
- **THEN** the text keeps "{zz}"

### Requirement: Gems and bricks
Lens and cue gems SHALL take a flavour from their own pool (3 lens tells, 3 cue tells); a Prop Brick SHALL be named "Prop Brick" and take one of 3 brick tells.

#### Scenario: Lens
- **WHEN** a lens is generated
- **THEN** its flavour comes from the lens pool

#### Scenario: Brick
- **WHEN** a Prop Brick drops
- **THEN** its name is Prop Brick and its flavour is one of 3 brick tells

### Requirement: Where flavour is shown
The item tooltip SHALL show the flavour as the last paragraph under the stat lines, using effect text and stat labels from the same file; empty flavour SHALL add no paragraph.

#### Scenario: Tooltip
- **WHEN** an item with flavour is hovered
- **THEN** a paragraph with class tt-flavor holds the text

#### Scenario: No flavour
- **WHEN** an item has an empty flavour string
- **THEN** no tt-flavor paragraph is added
