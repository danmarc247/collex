# economy-stations Specification

## Purpose

Currencies, traders and benches, with their prices and refusals.

## Requirements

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

### Requirement: Merchant-09 stock and purchases
Merchant-09 SHALL stock 6 to 8 items at level restockLevel, with the first always a weapon and tiers drawn with weights 50, 35 and 15 for tiers 1 to 3. Tiers above the ceiling of `progressive-rarity-pacing` SHALL be left out. The price SHALL be the item's value times 2.5 rounded up. A purchase SHALL need range, enough Scrip and room in the bag, and SHALL remove the entry from the stock.

#### Scenario: Buy with enough Scrip
- **WHEN** the player with 40 Scrip buys a stock entry priced 23 near the merchant
- **THEN** Scrip is 17, the item is in the bag, the entry has left the stock and a buy event is emitted

#### Scenario: Cannot afford <!-- scenario-id: economy-stations-merchant-09-stock-and-purchases-cannot-afford -->
- **WHEN** the player with 40 Scrip buys an entry priced 88
- **THEN** nothing changes and a denied event is emitted

#### Scenario: Bag full
- **WHEN** the bag holds 40 items and the player buys an affordable entry
- **THEN** the purchase is denied and Scrip is unchanged

#### Scenario: Stock size and first slot
- **WHEN** the merchant is restocked 200 times
- **THEN** every stock has 6 to 8 entries and entry 0 is always a weapon

#### Scenario: Tier mix
- **WHEN** 10000 merchant entries are drawn at a ceiling of tier 3 or higher
- **THEN** about 50, 35 and 15 percent are tiers 1, 2 and 3

#### Reference: Merchant-09 stock and purchases

Level of a restock: round(1 plus 0.75 per sector cleared), at least 1.

| Sectors cleared | Restock level |
|---|---|
| 0 | 1 |
| 1 | 2 |
| 2 | 3 |
| 5 | 5 |
| 10 | 9 |

Price examples (value times 2.5, rounded up):

| Item | Value | Price |
|---|---|---|
| Tier 1, level 1, one affix | 9 | 23 |
| Tier 1, level 1, two affixes | 10 | 25 |
| Tier 2, level 3, two affixes | 35 | 88 |
| Tier 2, level 3, two affixes, calibration 2 | 42 | 105 |
| Tier 3, level 5, three affixes | 147 | 368 |
| Tier 3, level 5, four affixes | 160 | 400 |

Worked purchase with 40 Scrip: the Tier 1 level 1 item with one affix costs 23. After the purchase Scrip is 17, the bag holds the item, the stock has one entry fewer, and a vendor event with action buy is emitted. The two-affix item at 25 would also have been affordable; two such items would not (50 against 40).

### Requirement: Selling and stims
Merchant-09 SHALL buy items from the bag for their value (no markup) and sell stims. A stim SHALL cost round(25 times (1 plus 0.1 times (restock level minus 1))) Scrip. The player SHALL hold at most 5 stims. Equipped items SHALL not be sold directly.

#### Scenario: Sell a bag item
- **WHEN** a sell command names a bag item of value 147 near the merchant
- **THEN** the item is gone and Scrip rises by 147

#### Scenario: Equipped items are refused
- **WHEN** a sell command names an equipped item
- **THEN** it is denied

#### Scenario: Buy a stim
- **WHEN** a buy command with index -1 is applied at restock level 1 with 30 Scrip and 2 stims
- **THEN** Scrip is 5 and stims are 3

#### Scenario: Stim cap
- **WHEN** the player holds 5 stims and buys another
- **THEN** it is denied

#### Scenario: Prop brick sells for nothing
- **WHEN** a prop brick is sold
- **THEN** Scrip rises by 0

#### Reference: Selling and stims

| Restock level | Stim price | Sale value of a 147 item (Tier 3 level 5, three affixes) |
|---|---|---|
| 1 | 25 | 147 |
| 3 | 30 | 147 |
| 5 | 35 | 147 |
| 10 | 48 | 147 |
| 20 | 73 | 147 |

Spread: an item bought for 368 sells for 147, which is 40 percent.

### Requirement: The Optics Lab sells lens gems
From a tier 3 ceiling on (`progressive-rarity-pacing`; below it the stock is empty), the Optics Lab SHALL stock 3 to 4 distinct tier 3 lens gems at the restock level, one of each lens effect at most, and sell them for Scrip at their value times 2.5 rounded up. Gem value SHALL be 0.7 times the tier 3 value times (1 plus 0.2 times (level minus 1)).

| Restock level | Gem value | Gem price |
|---|---|---|
| 1 | 42 | 105 |
| 3 | 59 | 148 |
| 5 | 76 | 190 |
| 8 | 101 | 253 |
| 10 | 118 | 295 |

#### Scenario: Distinct lenses
- **WHEN** the Optics Lab is restocked 200 times
- **THEN** each stock has 3 to 4 entries with no repeated lens effect

#### Scenario: Price of a level 1 lens
- **WHEN** the starting player with 40 Scrip checks a level 1 lens
- **THEN** the price is 105 and a buy is denied

#### Scenario: Buying a lens
- **WHEN** a player with 300 Scrip buys a level 5 lens priced 190
- **THEN** Scrip is 110 and the lens is in the bag

#### Scenario: Lens is not equippable
- **WHEN** an equip command names a lens gem
- **THEN** nothing changes (gems go into frames)

### Requirement: The Telemetry Archive sells cue cores for Cipher Keys
From a tier 3 ceiling on (`progressive-rarity-pacing`; below it the stock is empty), the Telemetry Archive SHALL stock 3 to 4 distinct tier 3 cue cores at the restock level, each priced in Cipher Keys at 2 plus one per 3 whole levels. Its panel SHALL show the telemetry log: deaths, logged anomalies and sectors cleared.

| Restock level | Cipher Key price |
|---|---|
| 1 or 2 | 2 |
| 3 to 5 | 3 |
| 6 to 8 | 4 |
| 9 to 11 | 5 |
| 15 | 7 |
| 20 | 8 |

#### Scenario: Price in Cipher Keys
- **WHEN** the Telemetry Archive is restocked at level 4
- **THEN** every entry costs 3 Cipher Keys

#### Scenario: Not enough Cipher Keys
- **WHEN** the player with 2 Cipher Keys buys a cue priced 3
- **THEN** it is denied and Scrip is untouched

#### Scenario: Purchase
- **WHEN** the player with 5 Cipher Keys buys a cue priced 3
- **THEN** Cipher Keys are 2 and the cue is in the bag

#### Scenario: Telemetry log
- **WHEN** the player has died twice and cleared 3 sectors
- **THEN** the panel shows 2 deaths and 3 cleared sectors

### Requirement: Fabricator pull
A pull SHALL cost round(60 times (1 plus 0.15 times (restock level minus 1))) Scrip. With 5 percent chance it SHALL give a prop brick (value 0, tiny sad trombone). Otherwise it SHALL give an item of tier 2 to 6 with weights 52, 30, 12 and 4 for tiers 2 to 5 and the Friction weight for tier 6, any kind, exotics allowed, at the restock level. Tiers above the ceiling of `progressive-rarity-pacing` SHALL be left out; at a ceiling of tier 1 the item SHALL be tier 1.

#### Scenario: Gamble pays the price
- **WHEN** a gamble is commanded near the machine with 100 Scrip at restock level 1
- **THEN** Scrip is 40 and one item or one prop brick is in the bag

#### Scenario: Brick rate
- **WHEN** 10000 pulls are made
- **THEN** about 500 are prop bricks, within 5 sigma

#### Scenario: Tier 1 only at the lowest ceiling
- **WHEN** 10000 pulls are made at ceiling 1 and at ceiling 2
- **THEN** every item is tier 1 in the first run and none is in the second

#### Scenario: Tier 6 follows Friction
- **WHEN** 10000 pulls are made at level 1 at each of Friction 0 and 100 and the weights are compared above level 25
- **THEN** neither level 1 run yields tier 6, and the eligible tier 6 vending weight at Friction 100 is 2.5 times its value at Friction 0

#### Scenario: Cannot afford <!-- scenario-id: economy-stations-vending-machine-pull-cannot-afford -->
- **WHEN** a pull is commanded with 59 Scrip at level 1
- **THEN** it is denied and Scrip stays 59

#### Reference: Fabricator pull

| Restock level | Pull price |
|---|---|
| 1 | 60 |
| 2 | 69 |
| 3 | 78 |
| 5 | 96 |
| 10 | 141 |
| 20 | 231 |

Outcome shares per pull (percent) with every tier unlocked, Friction 0 / 50 / 100:

| Outcome | Friction 0 | Friction 50 | Friction 100 |
|---|---|---|---|
| Prop brick | 5.0 | 5.0 | 5.0 |
| Tier 2 | 50.3 | 50.0 | 49.6 |
| Tier 3 | 29.2 | 29.1 | 29.0 |
| Tier 4 | 11.7 | 11.5 | 11.4 |
| Tier 5 | 3.8 | 3.9 | 3.7 |
| Tier 6 | 0.0 | 0.7 | 1.4 |

### Requirement: Calibration Bench scrapping
Scrapping SHALL destroy a bag item and give round((1 plus 0.75 times item level) times tier yield) plus its calibration in Alloy & Bolts. Tier yields SHALL be 2, 4, 8, 15, 28 and 50 for tiers 1 to 6. A prop brick SHALL give 1.

| Item | Alloy & Bolts |
|---|---|
| Tier 1, level 1 | 4 |
| Tier 2, level 3 | 13 |
| Tier 3, level 5, calibration 2 | 40 |
| Tier 4, level 8 | 105 |
| Tier 5, level 10, calibration 5 | 243 |
| Tier 6, level 15 | 613 |
| Prop brick | 1 |

#### Scenario: Scrap a tier 3
- **WHEN** a tier 3 level 5 item of calibration 2 is scrapped
- **THEN** Alloy & Bolts rise by 40 and the item is gone

#### Scenario: Equipped items cannot be scrapped
- **WHEN** a scrap command names an equipped item
- **THEN** it is denied

#### Scenario: Brick
- **WHEN** a prop brick is scrapped
- **THEN** Alloy & Bolts rise by 1

#### Scenario: Calibration is not lost value
- **WHEN** two items equal but for calibration 0 and 5 are scrapped
- **THEN** the second yields 5 more

### Requirement: Calibration Bench calibration
Calibration SHALL raise an owned gear item (bag or equipped) by one level up to 15. Level n to n plus 1 SHALL cost round((2 plus item level) times (1 plus 0.35 times n)) Alloy & Bolts. Each level SHALL add 6 percent of the base damage, armour and retention and 10 percent of the item's value. Gems and prop bricks SHALL not be calibratable.

#### Scenario: Calibrate once
- **WHEN** calibrate is commanded for a level 5 item at 0 with 10 Alloy & Bolts
- **THEN** calibration is 1, Alloy & Bolts are 3 and its damage or armour is 6 percent higher

#### Scenario: Not enough Alloy
- **WHEN** calibrate is commanded with 6 Alloy & Bolts for a cost of 7
- **THEN** it is denied

#### Scenario: Cap <!-- scenario-id: economy-stations-prop-table-calibration-cap -->
- **WHEN** calibrate is commanded for an item at 15
- **THEN** it is denied and nothing is spent

#### Scenario: Equipped items can be calibrated
- **WHEN** the equipped weapon is calibrated
- **THEN** the stat sheet is recomputed in the next step

#### Scenario: Gems are refused
- **WHEN** calibrate names a lens gem
- **THEN** it is denied

#### Reference: Calibration Bench calibration

Cost per step for item level 5 (cost of going from n to n+1):

| n | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Cost | 7 | 9 | 12 | 14 | 17 | 19 | 22 | 24 | 27 | 29 | 32 | 34 | 36 | 39 | 41 |

Totals from 0 to 15: 155 at item level 1, 362 at item level 5, 621 at item level 10. Level 3 steps: 5, 7, 9, 10, 12 for the first five.

Worked example: a level 5 halberd of base damage 45 at calibration 0 has 7 Alloy & Bolts spent to reach 1 (damage 47.7), then 9 (50.4), then 12 (53.1). After 28 Alloy & Bolts in total it deals 53.1 base, 8.1 more.

### Requirement: Calibration Bench sockets
A lens gem SHALL fit the lens socket and a cue core the cue socket of a Rig Frame (tier 5 or 6) that the player owns, from the bag. The gem SHALL leave the bag. A gem already in the socket SHALL return to the bag.

#### Scenario: Socket a lens
- **WHEN** socket is commanded with a tier 5 frame and a lens gem near the Calibration Bench
- **THEN** the frame's lens socket holds the gem and the gem left the bag

#### Scenario: Replace returns the old gem
- **WHEN** a second lens is socketed into a frame that holds one
- **THEN** the old lens is in the bag and the new one in the socket

#### Scenario: Non-frames are refused
- **WHEN** socket names a tier 3 item as frame
- **THEN** it is denied

#### Scenario: Cue goes to the cue socket
- **WHEN** a cue core is socketed
- **THEN** the cue socket holds it and the lens socket is unchanged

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

### Requirement: Restock rules
All three vendors SHALL be restocked on every hub arrival, which includes the first start, every return from a sector and every respawn. After a death the merchant SHALL lean toward armour: for stock entries after the first, armour kinds weigh 4 each against 1.5 for weapons (93 percent armour), and each armour piece SHALL be pre-calibrated to the lesser of the death count and 5, with its value recomputed.

#### Scenario: Restock changes the stock
- **WHEN** the player dies and respawns in the hub
- **THEN** the merchant stock differs from before

#### Scenario: Death leans toward armour
- **WHEN** the merchant is restocked with 1 death 200 times
- **THEN** about 93 percent of entries after the first are armour

#### Scenario: Pre-calibrated by deaths
- **WHEN** the merchant is restocked with 3 deaths
- **THEN** every armour piece has calibration 3

#### Scenario: Calibration is capped
- **WHEN** the merchant is restocked with 9 deaths
- **THEN** every armour piece has calibration 5

#### Scenario: Return from a sector also restocks
- **WHEN** the player returns to the hub through a sector exit without dying
- **THEN** the merchant stock is regenerated at the new restock level

#### Reference: Restock rules

| Deaths | Armour share of entries after the first | Calibration on armour pieces | Value bonus |
|---|---|---|---|
| 0 | 5 of 6.5 kinds, about 77 percent by plain weights (weapon 1.5, five armour kinds 1 each) | 0 | none |
| 1 | 93 percent | 1 | plus 10 percent |
| 2 | 93 percent | 2 | plus 20 percent |
| 5 | 93 percent | 5 | plus 50 percent |
| 9 | 93 percent | 5 | plus 50 percent |

### Requirement: Inventory commands
The commands equip, unequip, drop and useStim SHALL work anywhere, not only at stations. Equip SHALL move a bag item of a gear kind into its slot and return the previous occupant to the bag at the same index. Unequip SHALL need a free bag slot. Drop SHALL place a bag item on the floor beside the player. A stim SHALL heal 45 percent of maximum health (35 percent instantly and the remaining 65 percent over 60 steps) and cost one stim.

#### Scenario: Equip swaps
- **WHEN** an equip command names a bag halberd while another weapon is equipped
- **THEN** the halberd is equipped and the former weapon is in the bag

#### Scenario: Unequip needs room
- **WHEN** the bag holds 40 items and unequip is commanded
- **THEN** nothing changes

#### Scenario: Stim at half health
- **WHEN** useStim is commanded at 50 of 100 health with 2 stims
- **THEN** stims are 1 and health reaches 95 after 60 steps

#### Scenario: Stim at full health is refused
- **WHEN** useStim is commanded at 100 of 100 health
- **THEN** stims are unchanged

#### Scenario: Second stim restarts the timer
- **WHEN** a stim is used 20 steps after another
- **THEN** the heal timer is 60 steps again from that moment

#### Reference: Inventory commands

| Maximum health | Healed by one stim | Instant (35%) | Per step (60 steps) |
|---|---|---|---|
| 100 | 45 | 15.75 | 0.4875 |
| 120 | 54 | 18.9 | 0.585 |
| 200 | 90 | 31.5 | 0.975 |
