## MODIFIED Requirements

### Requirement: Spawn total and mix per sector theme
A generated sector SHALL place a number of enemies aimed at its density step's range (see `enemy-placement`), never more than 600. The mix SHALL come from pack templates and the tileset's species roster, not from per-theme kind weights.

#### Scenario: Density in range
- **WHEN** 50 tenement sectors are generated
- **THEN** each holds at most 275 spawns and at least 85 % of 230 (fewer only when rooms run out of free cells)

#### Scenario: Same seed, same population
- **WHEN** a sector is generated twice with the same seed, theme and depth
- **THEN** the spawn lists are equal

#### Scenario: Theme mix as shares
- **WHEN** the weights are read as shares of the total
- **THEN** tenement is stand-in 48.5, runner 29.1, drone 14.6 and enforcer 7.8 percent; foundry is enforcer 30, heretic 25, stand-in 25 and drone 20 percent; stacks is stand-in 28.6, runner 23.8, drone 19.0, enforcer 14.3 and heretic 14.3 percent

### Requirement: Pack composition and placement
Enemies SHALL be placed in packs built from role templates at sites chosen by map logic, as `enemy-placement` states. The elite or boss room SHALL hold the first pack; the foundry boss room SHALL hold one elite Understudy of the tileset's boss species and 3 to 4 escorts of front-line core species; a tenement or Stacks elite room SHALL hold 1 to 2 elite species with at least 4 escorts.

#### Scenario: Boss room pack
- **WHEN** a foundry boss room is filled
- **THEN** it holds one elite Understudy and 3 to 4 escorts whose kinds are enforcer or stand-in

#### Scenario: Elite room pack
- **WHEN** a tenement or Stacks elite room is filled
- **THEN** it holds 1 to 2 elites of the tileset's elite species and at least 4 non-elite escorts

#### Scenario: Pack size ranges
- **WHEN** a tenement, a foundry and a stacks floor 0 sector are generated
- **THEN** their ordinary packs have 6 to 12, 7 to 14 and 6 to 12 members, except a last pack that is cut to the remaining target (at least 3)

#### Scenario: Elite leaders
- **WHEN** an ordinary pack is placed
- **THEN** with probability 0.25 its first member is an elite

#### Scenario: Placement rules
- **WHEN** any pack is placed
- **THEN** its members occupy the free reachable floor cells nearest to one seed cell, no cell twice, none within 8.5 m of the start, each jittered by up to 0.2 m, all asleep and with a random facing

### Requirement: Spawn density grows with Stacks depth
On Stacks floor d the spawn range SHALL be 240 + 50 x floor(d / 2) to 300 + 50 x floor(d / 2), capped at 590 and 600. The upper pack bound in `sectorParams` SHALL still grow by one every 2 floors up to 16.

#### Scenario: Floors
- **WHEN** Stacks floors 1, 4, 8 and 14 are generated
- **THEN** the spawn ranges are 240 to 300, 340 to 400, 440 to 500 and 590 to 600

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
