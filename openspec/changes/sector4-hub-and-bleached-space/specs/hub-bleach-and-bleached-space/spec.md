## ADDED Requirements

### Requirement: Outpost Hub Bleach and Blueprint Calibration
Outpost IV (`hub_bleach`) SHALL sell offers, run its recipes, calibrate gear at the standard Alloy price up to +15 and restock its shop for scrip. Trading, crafting (except declassifying) and calibrating SHALL raise the standing with the outpost, and a higher standing SHALL open more recipes and offers. The services SHALL work only there, SHALL spend nothing when refused, and SHALL never sell or make an item above the rarity the character has unlocked.

#### Scenario: Standing opens a recipe
- **GIVEN** the player is in Outpost IV with the first standing, and the frame ascension is refused
- **WHEN** four crafts bring the standing to 100 points
- **THEN** the second standing begins and the frame ascension raises a Tier 4 item to Tier 5

#### Scenario: An offer is sold once per restock
- **GIVEN** the player has bought an offer
- **WHEN** the player tries to buy it again, then pays for a restock
- **THEN** the second purchase is refused, and after the restock the shop is full again

#### Scenario: Calibration stops at the limit of the outpost
- **GIVEN** an item at +14
- **WHEN** the player calibrates it twice in Outpost IV
- **THEN** it reaches +15, and the second attempt is refused without raising the standing

#### Scenario: Rarity limit of the character
- **GIVEN** a character whose level does not allow Tier 4
- **WHEN** the player tries to buy a Tier 4 offer
- **THEN** the purchase is refused and nothing is spent

#### Scenario: Refused in other outposts
- **GIVEN** the player is in another outpost
- **WHEN** a command of Outpost IV arrives
- **THEN** it is refused and nothing is spent

### Requirement: Outpost services in the panels
Every service command of an outpost SHALL have a button in the station panels of that outpost. At Outpost IV the merchant SHALL offer the shop and the restock, and the bench SHALL offer the recipes and the calibration. Each service SHALL show its price before it is used, and a closed service SHALL be disabled and name the missing standing, the missing level, or that it is sold or at its limit.

#### Scenario: Every service has a button
- **GIVEN** the service commands of all outposts
- **WHEN** the player opens the station of each service in its outpost
- **THEN** a button there sends that command

#### Scenario: The services of Outpost IV work from the panels
- **GIVEN** a player in Outpost IV who can pay
- **WHEN** the player buys, restocks, crafts and calibrates with the buttons
- **THEN** every command is accepted, and the bought offer shows SOLD until the restock

#### Scenario: A closed service names the reason
- **GIVEN** a character with too little standing or too low a level for a service, or an item at +15
- **WHEN** the panel is open
- **THEN** the button is disabled and says what is missing

#### Scenario: One calibration at a time
- **GIVEN** a player at the bench of Outpost IV
- **WHEN** the player calibrates an item, worn or in the bag, from +0 to +15
- **THEN** one standard calibration button charges the normal Alloy price and grants standing for each successful step

### Requirement: No money from going in a circle
Converting currencies at an outpost SHALL NOT gain value: no chain of conversions, with buying for Scrip or Alloy, bringing back and paying for the restock included, SHALL end with more of one currency and not less of another, at any standing. Declassifying SHALL give 45 Scrip and 3 Alloy for a Cipher Key and no standing.

#### Scenario: Chain of conversions
- **GIVEN** any standing at the outposts
- **WHEN** the player presses, certifies and declassifies in any order
- **THEN** no currency has grown without another one having shrunk

#### Scenario: Bought and brought back
- **GIVEN** the offers priced in Scrip or Alloy of one restock, at any standing
- **WHEN** the player buys them all and sells, scraps or smelts each
- **THEN** what they bring over their price does not pay for the next restock

### Requirement: Bleached Space Zones and Cryo Hazards
The system SHALL simulate `white_void` photometric glare, `schematic_vellum` CAD wireframe grid alignment, and `frost_monolith` cryo-lock freezing hazards with 1/60 s fixed step determinism.

#### Scenario: Cryo-lock hazard accumulation and freeze
- **Given** the player enters `frost_monolith` zone without thermal refraction shield
- **When** exposure duration crosses the cryo-lock threshold
- **Then** movement speed is frozen and thermal state updates deterministically in simulation state.
