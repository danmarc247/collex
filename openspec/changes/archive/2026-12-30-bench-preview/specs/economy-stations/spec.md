## MODIFIED Requirements

### Requirement: Stations, range and refusals
The hub SHALL hold seven stations, identified by kind id (merchant, gaffer, supervisor, vending, proptable, dubbing, gate), and every sector an exit station. A station command SHALL work only while the nearest station within 3.5 m of the player is of the matching kind. A refused command SHALL change nothing, spend nothing and emit a vendor event with action denied.

#### Scenario: Station in range
- **WHEN** the player stands 2.0 m from the Calibration Bench
- **THEN** the near-station value is proptable and scrap commands work

#### Scenario: Out of range
- **WHEN** the player stands 4.0 m from every station
- **THEN** the near-station value is empty and a buy command is denied

#### Scenario: Nearest wins
- **WHEN** two stations are within 3.5 m of the player
- **THEN** the nearer one is the active station

#### Scenario: Denied changes nothing
- **WHEN** a buy command is denied for lack of Scrip
- **THEN** Scrip, bag and stock are unchanged and exactly one vendor event with action denied is emitted

#### Reference: Stations, range and refusals

| Station (kind id) | Commands it serves | Currency used |
|---|---|---|
| Merchant-09 (merchant) | buy (stock index, or -1 for a stim), sell | Scrip |
| The Optics Lab | buy lens gems | Scrip |
| The Telemetry Archive | buy cue cores; shows the telemetry log | Cipher Keys |
| Fabricator | gamble | Scrip |
| Calibration Bench | scrap, calibrate, socket | Alloy & Bolts (calibrate) |
| Reforge Terminal | workshop orders: extract, imprint, protect, overclock, reroll (`bench-preview`) | Scrip, Alloy & Bolts, Cipher Keys |
| Gate | travel to tenement, foundry and the campaign Zones | none |
| Exit (in sectors) | interact, onward travel | none |

Reasons for refusal, shared by all stations:

| Reason | Example |
|---|---|
| Not near the matching station | scrap pressed 4.0 m from the Calibration Bench |
| Not enough of the currency | 40 Scrip against a 63 Scrip item |
| Bag full (40 items) for any command that adds an item | buy, gamble |
| Item id not found where the command needs it | sell of an equipped item |
| Rule limit reached | calibrate at 15, stim at 5, reroll with no alternative affix |
| Flow is dead | any command but respawn |

The panel titles are QUARTERMASTER-09 // SUPPLY, OPTICS LAB // MODULES, TELEMETRY ARCHIVE // LOGS, FABRICATOR // SUPPLY CACHE, CALIBRATION BENCH // UPGRADES, REFORGE TERMINAL // RECALIBRATION and TRANSIT GATE // ZONES. The kind ids are older than the names and stay as they are. This Outpost has no station that strips paint. Taking a module out of a frame and putting another in is offered at Outpost III (`outpost-trade-and-bench-access`).

### Requirement: Currencies, sources and sinks
The game SHALL use three currencies with ids scrip, tape and redactions, shown as Scrip, Alloy & Bolts and Cipher Keys. Each SHALL have named sources and named sinks.

#### Scenario: Crate Scrip
- **WHEN** a crate breaks
- **THEN** it drops between 2 and 6 Scrip

#### Scenario: Alloy from scrap
- **WHEN** an item is scrapped
- **THEN** Alloy & Bolts rise and no Scrip changes

#### Scenario: Cipher Keys only through Friction
- **WHEN** a run is played at Friction 0 without breaking camera posts
- **THEN** the player's Cipher Keys stay 0

#### Scenario: Starting purse
- **WHEN** a new run starts
- **THEN** Scrip, Alloy & Bolts and Cipher Keys are 0

#### Reference: Currencies, sources and sinks

| Currency | Sources | Sinks |
|---|---|---|
| Scrip | enemy drops, crates (2 to 6), selling items at Merchant-09 | buying items and stims, the Fabricator, Reforge Terminal rerolls and imprints, the death penalty of 10 percent from Unit Level 20 on |
| Alloy & Bolts | enemy drops (round(1 plus 0.5 times level)), scrapping items | calibrating items, extracting and protecting affixes at the Reforge Terminal |
| Cipher Keys | Friction-driven enemy drops, camera posts | cue cores at the Telemetry Archive, overclocks at the Reforge Terminal |

### Requirement: Reforge Terminal reroll
A reroll SHALL cost round((12 plus 4 times item level) times the tier factor) Scrip and SHALL roll one legal affix that the owned gear item does not have, at the item's level, for a chosen flexible and unprotected affix. The old affix SHALL stay until the player takes the roll, and answering SHALL cost nothing. The Scrip SHALL be spent only when another affix is possible. The affix count SHALL not change.

#### Scenario: Reroll keeps count
- **WHEN** reroll is commanded for affix 0 with enough Scrip
- **THEN** Scrip drops by the cost and the item still has the same number of affixes

#### Scenario: New affix differs
- **WHEN** an item with flat damage at index 0 is rerolled and the roll is taken
- **THEN** index 0 holds a different affix id

#### Scenario: Fixed affix
- **WHEN** reroll names a paradox affix, an affix fixed by the rarity or a protected one
- **THEN** it is denied

#### Scenario: Out of range index
- **WHEN** reroll names affix 7 on an item with 3 affixes
- **THEN** it is denied

#### Scenario: Not enough Scrip
- **WHEN** a tier 3 level 5 reroll (58) is commanded with 57 Scrip
- **THEN** it is denied

#### Reference: Reforge Terminal reroll

Tier factors: 1.0, 1.3, 1.8, 2.5, 3.5, 5.0.

| Item | Cost |
|---|---|
| Tier 1, level 1 | 16 |
| Tier 2, level 3 | 31 |
| Tier 3, level 5 | 58 |
| Tier 4, level 8 | 110 |
| Tier 5, level 10 | 182 |
| Tier 6, level 15 | 360 |
