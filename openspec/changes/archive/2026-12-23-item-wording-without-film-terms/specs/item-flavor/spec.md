## ADDED Requirements

### Requirement: No film wording in item texts
Item names, flavour, effect texts, socket pair texts and stat labels SHALL NOT use film-set wording such as take, cut, reel, slate, director, audience, scene, script or prop, in any Sector. Internal ids are exempt.

#### Scenario: Item text tables
- **WHEN** every text of the shared item tables is checked against the word list
- **THEN** none of them holds a listed word

## MODIFIED Requirements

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
Tier 1 SHALL keep the base name; tier 2 SHALL prefix one of 8 words to the base name; tier 3 SHALL prefix one of 8 other words; tier 5 SHALL append a suffix chosen from 4 (Batch, Lot, Series, Unit, each with a batch number); tier 6 SHALL use one of 6 name templates that contain the base name.

#### Scenario: Tier 2 name
- **WHEN** a tier 2 item is generated from base "Shock Baton"
- **THEN** its name is one of the 8 tier 2 prefixes, a space, then the base name

#### Scenario: Tier 5 name
- **WHEN** a tier 5 item is generated
- **THEN** its name is the base name, a comma, one of the 4 suffix words and a batch number from 2 to 40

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
