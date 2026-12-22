## ADDED Requirements

### Requirement: Outpost Hub Bleach and Blueprint Calibration
Outpost IV (`hub_bleach`) SHALL sell offers, run its recipes, calibrate gear up to +12 and restock its shop for scrip. Trading, crafting and calibrating SHALL raise the standing with the outpost, and a higher standing SHALL open more recipes and offers. The services SHALL work only there, SHALL spend nothing when refused, and SHALL never sell or make an item above the rarity the character has unlocked.

#### Scenario: Standing opens a recipe
- **GIVEN** the player is in Outpost IV with the first standing, and the frame ascension is refused
- **WHEN** four crafts bring the standing to 100 points
- **THEN** the second standing begins and the frame ascension raises a Tier 4 item to Tier 5

#### Scenario: An offer is sold once per restock
- **GIVEN** the player has bought an offer
- **WHEN** the player tries to buy it again, then pays for a restock
- **THEN** the second purchase is refused, and after the restock the shop is full again

#### Scenario: Calibration stops at the limit of the outpost
- **GIVEN** an item at +11
- **WHEN** the player calibrates it twice in Outpost IV
- **THEN** it reaches +12, and the second attempt is refused without raising the standing

#### Scenario: Rarity limit of the character
- **GIVEN** a character whose level does not allow Tier 4
- **WHEN** the player tries to buy a Tier 4 offer
- **THEN** the purchase is refused and nothing is spent

#### Scenario: Refused in other outposts
- **GIVEN** the player is in another outpost
- **WHEN** a command of Outpost IV arrives
- **THEN** it is refused and nothing is spent

### Requirement: Bleached Space Zones and Cryo Hazards
The system SHALL simulate `white_void` photometric glare, `schematic_vellum` CAD wireframe grid alignment, and `frost_monolith` cryo-lock freezing hazards with 1/60 s fixed step determinism.

#### Scenario: Cryo-lock hazard accumulation and freeze
- **Given** the player enters `frost_monolith` zone without thermal refraction shield
- **When** exposure duration crosses the cryo-lock threshold
- **Then** movement speed is frozen and thermal state updates deterministically in simulation state.
