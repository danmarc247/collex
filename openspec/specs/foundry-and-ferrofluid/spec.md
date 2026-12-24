# Capability: Foundry and Ferrofluid

## Purpose

Defines Sector 2 Outpost Hub operations (`hub_foundry`) and deterministic environmental hazard rules across `sodium_lightbox`, `ferrofluid_forge`, and `amber_dew`.

## Requirements

### Requirement: Outpost Hub Foundry Operations
The simulation MUST provide an Outpost Hub `hub_foundry` supporting NPC operator interactions, restock tier upgrades, and equipment repair stations. Its supply counter MUST sell only consumables that have an effect of their own, and MUST say what the current and the next restock tier give. It MUST sell coolant vials from restock tier 1 and traction cleats from tier 2. Both MUST work without a key, and each use MUST take one away.

#### Scenario: Hub operator interaction and restock tier progression
- **Given** player is in `hub_foundry` with initial restock tier 1
- **When** player interacts with the supply NPC and spends resource credits
- **Then** restock tier advances to 2, repairs cost less and the MK-II heat shield can be calibrated

#### Scenario: Consumable without an effect of its own
- **Given** an item is not in the catalogue of the supply counter
- **When** a purchase of it is requested
- **Then** the purchase is refused and the Scrip stays

#### Scenario: Restock tier text
- **Given** player is at the supply counter with restock tier 2
- **When** the panel opens
- **Then** it names the repair discount and the best heat shield of tier 2 and of tier 3

#### Scenario: A coolant vial prevents overheating
- **Given** the player carries a coolant vial in a Zone of Sector II
- **When** the heat reaches the limit
- **Then** one vial is gone, the heat falls by 80 and the rig does not overheat

#### Scenario: Cleats on a ferrofluid pool
- **Given** the player carries traction cleats
- **When** the player steps onto a ferrofluid pool
- **Then** one pair is gone and the drift is 60 % smaller for 30 seconds

#### Scenario: Nothing is used without need
- **Given** the player carries both items
- **When** the heat stays below the limit and the floor does not slip
- **Then** both counts stay as they are

#### Scenario: The counter explains the items
- **Given** the player is at the supply counter
- **When** the panel opens
- **Then** each item shows its effect, when it works, its price, how many the player holds and why it cannot be bought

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

### Requirement: Ferrofluid Forge Viscosity and Slip
The `ferrofluid_forge` zone MUST implement ferrofluid floor friction slowing, viscosity drag, and magnetic current slip mechanics.

#### Scenario: Movement slowdown and slip on ferrofluid floors
- **Given** player walks across ferrofluid pool tiles in `ferrofluid_forge`
- **When** simulation evaluates movement velocity vector in fixed step
- **Then** player ground speed is reduced by viscosity coefficient and lateral slip is applied

### Requirement: Amber Dew Density and Landmarks
The `amber_dew` zone MUST feature high-viscosity condensation fluid pools, dense environmental landmarks, and thermal-magnetic resonance pacing.

#### Scenario: Navigation and viscosity pacing in amber dew
- **Given** player navigates through dense landmarks and amber dew pools in `amber_dew`
- **When** simulation steps through condensation resistance fields
- **Then** movement pacing is regulated by fluid density while landmark proximity grants thermal shielding

### Requirement: Ordered restock
An ordered restock of the Outpost II merchant SHALL cost round(120 times (1 plus 0.15 times (restock level minus 1))) Scrip. The price SHALL stand beside the button with the Scrip icon. Without enough Scrip the order SHALL be refused, with the reason visible. The restock on arriving in the outpost SHALL stay free.

#### Scenario: Price by restock level
- **WHEN** the price is read at restock levels 1, 2, 5 and 10
- **THEN** it is 120, 138, 192 and 282 Scrip

#### Scenario: Paid restock
- **WHEN** the player orders a restock with 30 Scrip more than the price
- **THEN** 30 Scrip are left and the goods have changed

#### Scenario: Not enough Scrip
- **WHEN** the player orders a restock with one Scrip less than the price
- **THEN** the goods and the Scrip stay as they were

#### Scenario: Restock price shown and refused
- **WHEN** the panel is open with 119 Scrip at a price of 120
- **THEN** 120 stands beside the button with the Scrip icon, the button is disabled, and the panel says how much Scrip is missing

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
- **Then** it reads VIALS 6 and CLEATS 4 (20s), inside the window and without overlap

#### Scenario: Nothing to count
- **Given** a hero without supplies in a Zone, or with supplies in Outpost II
- **When** the dock is drawn
- **Then** no counts are shown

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
