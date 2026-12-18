## ADDED Requirements

### Requirement: Vendors
Merchant-09 SHALL sell gear and stims for Scrip and buy items; the Gaffer SHALL sell lens gems; the Script Supervisor SHALL trade cue cores for Redactions. A purchase needs range, money and space.

#### Scenario: Buy from the merchant
- **WHEN** a buy command names a stock entry the player can afford while near the merchant
- **THEN** Scrip drops by the price, the item is in the inventory and the entry leaves the stock

#### Scenario: Cannot afford
- **WHEN** a buy command names an entry that costs more than the player has
- **THEN** nothing changes and a vendor event with action denied is emitted

#### Scenario: Sell
- **WHEN** a sell command names an inventory item near the merchant
- **THEN** the item is gone and Scrip rises by its value

#### Scenario: Restock after death
- **WHEN** the player dies and respawns in the hub
- **THEN** the merchant stock differs from before

### Requirement: Vending Machine
A pull SHALL cost Scrip and give a random item of tier 2 to 6, or with 5 % chance a worthless prop brick.

#### Scenario: Gamble
- **WHEN** gamble is commanded near the machine with enough Scrip
- **THEN** Scrip drops by the price and one item or prop brick is added

### Requirement: Prop Table
Scrapping SHALL turn an item into Tape & Bolts; calibrating SHALL raise an item's calibration by one up to 15 for Tape & Bolts and raise its base stats.

#### Scenario: Scrap
- **WHEN** scrap is commanded for an inventory item near the Prop Table
- **THEN** the item is gone and Tape & Bolts rise

#### Scenario: Calibrate
- **WHEN** calibrate is commanded with enough Tape & Bolts
- **THEN** calibration rises by one and the item's damage or armour is higher

#### Scenario: Calibration cap
- **WHEN** calibrate is commanded for an item at 15
- **THEN** nothing changes

### Requirement: Dubbing Booth
Rerolling SHALL replace one affix of an item for Scrip.

#### Scenario: Reroll
- **WHEN** reroll is commanded for affix 0 with enough Scrip
- **THEN** Scrip drops and the item still has the same number of affixes

### Requirement: Sockets
A lens gem or cue core SHALL fit into the matching socket of a Rig Frame.

#### Scenario: Socket a lens
- **WHEN** socket is commanded with a tier 5 frame and a lens gem
- **THEN** the frame's lens socket holds the gem and the gem left the inventory
