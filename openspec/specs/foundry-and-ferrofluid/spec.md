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
The `sodium_lightbox` zone MUST simulate atmospheric thermal accumulation and molten hazard pools operating under deterministic fixed steps.

#### Scenario: Thermal heat accumulation in sodium lightbox
- **Given** player enters `sodium_lightbox` near molten sodium pools
- **When** simulation advances 60 fixed steps (1 second) in high-temperature zones
- **Then** player thermal meter increases deterministically based on exposure and resistance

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
