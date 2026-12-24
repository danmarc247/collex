## MODIFIED Requirements

### Requirement: Field supplies in the dock
In the Zones of Sector II the dock MUST show, beside the heat meter, how many coolant vials and traction cleats the hero carries and for how long worn cleats still hold, in words with numbers. It MUST show nothing for what the hero does not have, MUST be hidden everywhere else, and MUST NOT blink or cover another part of the dock.

#### Scenario: Counts in the field
- **Given** a hero in `sodium_lightbox` with 6 vials, 4 pairs of cleats and cleats worn for another 20 s
- **When** the dock is drawn at 1280 x 720 and at 1440 x 900
- **Then** it reads VIALS 6 and CLEATS 4 (20s), inside the window and without overlap

#### Scenario: Nothing to count
- **Given** a hero without supplies in a Zone, or with supplies in Outpost II
- **When** the dock is drawn
- **Then** no counts are shown

## ADDED Requirements

### Requirement: Heat shield in the dock
In the Zones of Sector II the dock MUST show, beside the heat meter, the charge, the largest charge and the seconds left of the calibrated heat shield while it is active, also when its charge is used up. It MUST be hidden without an active shield and everywhere else, and MUST NOT blink.

#### Scenario: Shield in the field
- **Given** a hero in a Zone of Sector II with a shield of 12.4 of 40 charge and 2,650 steps left
- **When** the dock is drawn
- **Then** it reads SHIELD 13/40 45s, and SHIELD 0/40 45s once the charge is used up

#### Scenario: No shield to show
- **Given** a hero without an active shield in a Zone, or with one in Outpost II
- **When** the dock is drawn
- **Then** no shield is shown

#### Scenario: Everything at once
- **Given** an overheated hero with four-digit health, an active shield, vials and worn cleats
- **When** the dock is drawn at 640 x 360, 1280 x 720, 1440 x 900, 1920 x 1080 and 3840 x 2160, and at text sizes 0.85 to 1.3
- **Then** every part is readable in full, without overlap and inside the window
