## MODIFIED Requirements

### Requirement: Spawn total and mix per sector theme
Every generated floor in the 15 campaign zones SHALL hold 150 to 200 enemies including elites and bosses. Tenement and Foundry first-pass targets SHALL be 165 to 185 and 180 to 198 respectively. Stacks SHALL use its own depth curve and area target, capped at 600. Each pack SHALL draw species from its tileset roster according to role templates.

#### Scenario: Density in range
- **WHEN** 50 sectors of each campaign theme are generated
- **THEN** each holds 150 to 200 enemies including elites and bosses

#### Scenario: Same seed, same population
- **WHEN** a sector is generated twice with the same seed, theme and depth
- **THEN** the spawn lists are equal

#### Scenario: Species match the sector roster
- **WHEN** a sector is populated
- **THEN** every spawn's species belongs to the roster of that sector's tileset

### Requirement: Pack composition and placement
Enemies SHALL form role-based packs. The elite or boss room SHALL receive the first pack. Ordinary room packs SHALL follow the depth cadence and all spawn positions SHALL satisfy the safe-start and spacing rules below.

#### Scenario: Boss room pack
- **WHEN** a foundry boss room is filled
- **THEN** it holds one elite Understudy and 3 to 4 escorts whose kinds are enforcer or stand-in

#### Scenario: Elite room pack
- **WHEN** a tenement or Stacks elite room is filled
- **THEN** it holds 1 to 2 elites of the tileset's elite species and at least 4 non-elite escorts

#### Scenario: Pack size ranges
- **WHEN** an ordinary pack is composed
- **THEN** the squad, skirmish, firing line, heavy post, swarm, elite guard or ambush template sets its role counts. Depth and progress bonuses add to the first non-elite role, except swarms use one species and its capped size range

#### Scenario: Elite leaders
- **WHEN** ordinary room pack templates are drawn at depth step S
- **THEN** every Nth draw is an elite guard with one elite, starting with draw N where N = max(2, 4 - floor(S / 2))

#### Scenario: Placement rules
- **WHEN** any pack is placed
- **THEN** each member occupies a unique reachable floor hex without props outside the start room, at least 12 m from the start and at least 2 m from other packs. Within 20 m the line of sight to the start must be blocked, including after position jitter

### Requirement: Spawn density grows with Stacks depth
On Stacks floor d the first-pass target range SHALL be 240 + 50 x floor(d / 2) to 300 + 50 x floor(d / 2), capped at 590 and 600. The upper pack bound in `sectorParams` SHALL still grow by one every 2 floors up to 16.

#### Scenario: Floors
- **WHEN** Stacks floors 1, 4, 8 and 14 are generated
- **THEN** the first-pass target ranges are 240 to 300, 340 to 400, 440 to 500 and 590 to 600

### Requirement: Per-tileset species registry
The simulation data SHALL hold a registry of 16 zone tilesets, each with a roster of five scale tiers: 3 swarm species, 6 core species, 4 heavy species, 2 elite species and 1 boss. Every species SHALL map to one of the six simulation enemy kinds (its baseKind) and carry a scale, a health multiplier and a speed multiplier. The sector spawner SHALL draw every spawn's species from the roster of the sector's tileset; the world map and the debug atlas read it too.

#### Scenario: Roster size per tileset
- **WHEN** any tileset's roster is read
- **THEN** it has 3 swarm, 6 core, 4 heavy and 2 elite species and one boss

#### Scenario: Spawner reads the registry
- **WHEN** a foundry sector with an even seed is generated
- **THEN** every spawn names a ferrofluid_forge species

#### Scenario: Tileset ids
- **WHEN** the registry keys are listed
- **THEN** they are corroded_noir, subdeck_media, cyanotype_vault, sodium_lightbox, ferrofluid_forge, amber_dew, bloom_gallery, triptych_monolith, polarized_prism, white_void, schematic_vellum, frost_monolith, splintered_web, astrolabe_abyss, synaptic_cortex and wet_room_finale
