# hub-bleach-and-bleached-space Specification

## Purpose

Outpost IV and the hazards of the Zones of Sector IV, with their warnings and services.

## Requirements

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
Each zone of Sector IV SHALL have one kind of floor hazard along the route from start to exit: a glare flash in `white_void`, a drafting grid in `schematic_vellum` and a cryo field in `frost_monolith`. A hazard SHALL be a circle that warns for at least 45 steps before it takes effect, SHALL leave every cell walkable, and SHALL run deterministically in the fixed step. Hazards SHALL be active in regular campaign play (and can be toggled off by tests via `setLateZoneHazards`).

#### Scenario: Photometric glare accumulation in white void
- **Given** a glare hazard at the end of its warning
- **When** the player stands in its circle, once in sight of its centre and once behind a wall
- **Then** the player in sight takes one hit and burn buildup, and the player behind the wall takes nothing.

#### Scenario: CAD wireframe grid alignment snapping and cover
- **Given** a drafting grid at the end of its warning
- **When** the player stands on a marked square, and in another run on an unmarked one
- **Then** only the player on the marked square is hit, and the marks swap for the next cycle.

#### Scenario: Cryo-lock freezing hazard and thermal refraction pacing
- **Given** the player stands in an active cryo field of `frost_monolith`
- **When** the chill meter reaches 100
- **Then** walking is slowed by 75 % for 60 steps, the meter starts again at 0, and the player has lost no health to the field.

### Requirement: Late zone hazards SHALL say where, when and what
Every floor hazard of Sectors IV and V SHALL be drawn as hardware set into the floor on the edge of its circle, in every phase, and SHALL look different from an attack marker. During the warning its lamps SHALL light up one after another, and all SHALL burn in the last step before the effect.

#### Scenario: The lamps count the warning
- **Given** a hazard at the start of its warning
- **When** the warning runs to its last step
- **Then** the number of lit lamps never falls, and all lamps burn in the last step.

#### Scenario: Cover is visible
- **Given** a drafting grid in any phase, at least 14 steps after its last strike
- **When** the view draws it
- **Then** plates lie exactly on the squares that will hit next, and all other squares are bare floor.
