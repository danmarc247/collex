# bench-preview Specification

## Purpose

Let a player judge every workshop order before paying: the preview shows cost, gain and loss, changes nothing until it is confirmed, and no chain of orders creates currency.

## Requirements

### Requirement: Deterministic workshop experiments
When a preview is cancelled, Collex SHALL leave the item, random stream and wallet unchanged. A confirmation SHALL check the whole order again and SHALL work once for the preview it belongs to.

#### Scenario: Cancelling a preview
- **WHEN** cancelling a preview
- **THEN** the game shall leave the item, random stream and wallet unchanged

### Requirement: Deterministic transfer
The game SHALL enforce the stated costs, one imprint per item (two on a Common) and one protected affix per item. One extracted affix SHALL be in store per character, and replacing it SHALL need the player's consent.

#### Scenario: Deterministic transfer in play
- **WHEN** a player extracts, imprints, protects and rerolls another affix
- **THEN** only the donor is destroyed, the imprint survives and duplicate confirmation spends nothing

### Requirement: Overclock risk
The game SHALL show benefit, drawback and what the key would buy elsewhere before spending a Cipher Key. An item SHALL take one overclock, and which one SHALL depend on the item alone.

#### Scenario: Overclock risk in play
- **WHEN** an eligible player confirms overclock
- **THEN** one key is consumed and the paired benefit and penalty persist together

### Requirement: Reroll guarantee
The game SHALL offer three distinct eligible choices after five rejected paid rolls, or the whole smaller legal pool. Progress SHALL belong to one affix of one item and SHALL end when that affix is replaced.

#### Scenario: Reroll guarantee in play
- **WHEN** a player reloads after the fifth rejection
- **THEN** the same options remain without a sixth charge or a way to reroll by reloading

### Requirement: One set of rules for every bench
No bench SHALL reroll or replace an affix that the rarity fixes or the player protected. An item raised to a higher tier SHALL get the role of that tier.

#### Scenario: Scrubbing a fixed affix
- **WHEN** the scrub of Outpost IV names a fixed or protected affix
- **THEN** it is refused and nothing is paid

#### Scenario: Raised to a higher tier
- **WHEN** a bench raises a Common to Uncommon, a Rare to Legendary or a Legendary to Artifact
- **THEN** the item can have a peak roll, a changed skill or a drawback like a drop of that tier

### Requirement: The workshop creates no currency
No workshop order SHALL raise what a character owns in any currency, counting what its items sell or scrap for.

#### Scenario: Chains of orders and exchanges
- **WHEN** workshop orders are mixed with selling, buyback, scrapping, calibrating and the recipes of the outposts
- **THEN** no step raises what the character could cash in

#### Scenario: Full use over a campaign
- **WHEN** a character spends its finds of all 15 Zones at the workshop
- **THEN** it never holds more of any currency than the same character without the workshop

### Requirement: The workshop screen
The Reforge Terminal SHALL show one order at a time and SHALL state cost, gain and loss before the confirm button works. Mouse, keyboard and gamepad SHALL reach every step.

#### Scenario: Cost, gain and loss first
- **WHEN** the player picks an order, an item and a module
- **THEN** cost, gain and loss are shown, and nothing is paid until the player confirms

#### Scenario: Refused order
- **WHEN** an item is locked, a module is fixed or money is missing
- **THEN** the screen says why and the button does nothing
