# item-resale Specification

## Purpose

Keep bought, won, forged and improved items from being sold or scrapped for more than they cost.

## Requirements

### Requirement: Acquisition limits
Purchased, vending and forged items SHALL sell for at most the lesser of same-level Common value and half the paid Scrip equivalent rounded down. Scrap SHALL be capped at same-level Common yield. Previews SHALL match settlement.

#### Scenario: Vending pull

- **WHEN** gear from a vending pull is sold, also after a save and reload
- **THEN** the proceeds do not exceed the cost of the pull

#### Scenario: Acquired gear
- **WHEN** a player buys, wins or forges gear worth 200 Scrip at Common quality for a cost equivalent to 101 Scrip and sells it on the next step
- **THEN** the quoted and credited amount is at most 50 Scrip and scrapping an identical item instead yields at most Common scrap

### Requirement: Improvement limits
First successful calibration or ascension SHALL freeze both current payout ceilings. Later improvements SHALL never raise either ceiling. The UI SHALL warn before commitment.

#### Scenario: Repeated upgrades
- **WHEN** an item quoted at 80 Scrip or 3 Alloy is calibrated, ascended and reloaded
- **THEN** the warning precedes confirmation and the next sale or scrap quote is at most 80 Scrip or 3 Alloy respectively

### Requirement: Save compatibility
The game SHALL preserve ceilings across save and load and treat unmarked legacy items as found gear.

#### Scenario: Mixed inventory
- **WHEN** a save with legacy, found and capped gear is loaded and advanced one idle step
- **THEN** legacy and found items retain ordinary quotes and capped gear retains its stored limits
