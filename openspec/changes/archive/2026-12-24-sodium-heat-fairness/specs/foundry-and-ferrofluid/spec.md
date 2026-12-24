## MODIFIED Requirements

### Requirement: Sodium Lightbox Thermal Hazard
The `sodium_lightbox` zone MUST simulate atmospheric thermal accumulation and molten hazard pools operating under deterministic fixed steps. In, on and beside pools and vents the rig MUST NOT cool by itself outside a protective ring.

#### Scenario: Thermal heat accumulation in sodium lightbox
- **Given** player enters `sodium_lightbox` near molten sodium pools
- **When** simulation advances 60 fixed steps (1 second) in high-temperature zones
- **Then** player thermal meter increases deterministically based on exposure and resistance

#### Scenario: Vents and pools stay dangerous
- **Given** the same hero in a pool, on a vent or 1 m beside a pool
- **When** 900 steps (15 s) pass
- **Then** the rig has overheated

#### Scenario: The pylon cools the rig
- **Given** a hero with 90 heat
- **When** the hero stands at the pylon for 600 steps (10 s)
- **Then** the heat is 0

## ADDED Requirements

### Requirement: Cooling away from heat sources
Farther than 2 m from the rim of every pool and vent in `sodium_lightbox` the rig MUST cool by itself, slower than the air heats it. A hero of the Zone's level without heat protection MUST be able to hold such a spot for 3,600 steps (60 s) without losing health to heat. An overheated rig MUST recover there by itself.

#### Scenario: One minute on one spot
- **Given** a level 7 hero without heat protection in `sodium_lightbox`, away from vents and pools and without enemies
- **When** 3,600 steps pass on one spot
- **Then** the hero has full health and is not overheated

#### Scenario: Heat still matters in a long fight
- **Given** the same hero on the same spot
- **When** 5,700 steps (95 s) pass
- **Then** the rig has overheated and the hero has lost health

#### Scenario: An overheated rig recovers
- **Given** a level 7 hero without heat protection whose rig overheats away from vents and pools
- **When** 300 steps (5 s) pass
- **Then** the rig is no longer overheated and the hero has lost more than 5 % and less than half of the health

### Requirement: Heat warning before overheating
In the Zones of Sector II the rig MUST warn once when its heat reaches 70 and it is not overheated, and again only after the heat was below 60. The warning MUST have one sound. While it lasts, the heat meter MUST say so in words and by its shape, not by colour alone, and MUST NOT blink. An overheated rig MUST show a different sign.

#### Scenario: Warning in time
- **Given** a level 7 hero without heat protection on one spot in `sodium_lightbox`, away from vents and pools
- **When** the heat rises to the limit
- **Then** the warning came once, at least 900 steps (15 s) before the rig overheats

#### Scenario: Warning after cooling down
- **Given** the rig has warned
- **When** the heat falls to 68 and rises to 70, and later falls below 60 and rises to 70
- **Then** only the second rise warns again

#### Scenario: Heat meter in words
- **Given** the heat meter of the dock
- **When** the heat is 40, 75 with the warning, and 100 while overheated
- **Then** it reads THRM, HEAT HIGH and OVERHEAT, and nothing on it is animated

### Requirement: Field supplies in the dock
In the Zones of Sector II the dock MUST show, beside the heat meter, how many coolant vials and traction cleats the hero carries and for how long worn cleats still hold, in words with numbers. It MUST show nothing for what the hero does not have, MUST be hidden everywhere else, and MUST NOT blink or cover another part of the dock.

#### Scenario: Counts in the field
- **Given** a hero in `sodium_lightbox` with 6 vials, 4 pairs of cleats and cleats worn for another 20 s
- **When** the dock is drawn at 1280 x 720 and at 1440 x 900
- **Then** it reads VIALS 6, CLEATS 4 and CLEATS ON 20s, inside the window and without overlap

#### Scenario: Nothing to count
- **Given** a hero without supplies in a Zone, or with supplies in Outpost II
- **When** the dock is drawn
- **Then** no counts are shown
