# enemy-ecology Specification

## Purpose

TBD - created by archiving change as-built-baseline. Update Purpose after archive.

## Requirements

### Requirement: Spawn total and mix per sector theme
A generated sector SHALL place a number of enemies drawn uniformly from its theme's spawn range, never more than 480, with the theme's kind weights. Tenement Row SHALL use 190 to 260 spawns with stand-in 10, runner 6, drone 3 and enforcer 1.6; Foundry Vaults 240 to 320 with enforcer 6, heretic 5, drone 4 and stand-in 5; The Stacks 210 to 290 with stand-in 6, runner 5, drone 4, enforcer 3 and heretic 3.

#### Scenario: Theme mix as shares
- **WHEN** the weights are read as shares of the total
- **THEN** tenement is stand-in 48.5, runner 29.1, drone 14.6 and enforcer 7.8 percent; foundry is enforcer 30, heretic 25, stand-in 25 and drone 20 percent; stacks is stand-in 28.6, runner 23.8, drone 19.0, enforcer 14.3 and heretic 14.3 percent

#### Scenario: Density in range
- **WHEN** 50 tenement sectors are generated
- **THEN** each holds between 190 and 260 spawns (fewer only when rooms run out of free cells) and none holds more than 480

#### Scenario: Same seed, same population
- **WHEN** a sector is generated twice with the same seed, theme and depth
- **THEN** the spawn lists are equal

### Requirement: Pack composition and placement
Enemies SHALL be placed in packs. The elite or boss room SHALL hold the first pack, each anchor room with at least three spawn marks SHALL hold one pack from up to nine marks, and the remaining packs SHALL go into combat rooms until the target is reached. Combat rooms exclude the start, exit and elite rooms, are chosen by area, and hold at most two packs when their area is 70 cells or more and one otherwise. A pack SHALL have a size drawn from the theme's pack range but at least 3.

#### Scenario: Pack size ranges
- **WHEN** a tenement, a foundry and a stacks floor 0 sector are generated
- **THEN** their ordinary packs have 6 to 12, 7 to 14 and 6 to 12 members, except a last pack that is cut to the remaining target (at least 3)

#### Scenario: Elite leaders
- **WHEN** an ordinary pack is placed
- **THEN** with probability 0.25 its first member is an elite

#### Scenario: Elite room pack
- **WHEN** a tenement or stacks elite room is filled
- **THEN** it holds 4 or more enemies at the theme's pack size, of which 1 to 2 are elite leaders chosen from the first two escort kinds (enforcer and runner in the tenement, enforcer and heretic in the stacks)

#### Scenario: Boss room pack
- **WHEN** a foundry boss room is filled
- **THEN** it holds one elite Understudy and 3 to 4 escorts of enforcer or heretic

#### Scenario: Placement rules
- **WHEN** any pack is placed
- **THEN** its members occupy the free reachable floor cells nearest to one seed cell, no cell twice, none within 8.5 m of the start, each jittered by up to 0.2 m, all asleep and with a random facing

### Requirement: Enemy level by scene
Enemies SHALL spawn at the level of their scene: 1 in the tenement, 3 in the foundry and round(2 plus 1.2 times d) on Stacks floor d. Health and damage SHALL scale by 1 plus 0.12 times (level minus 1).

#### Scenario: Levels
- **WHEN** the tenement, the foundry and Stacks floors 1, 5 and 10 are entered
- **THEN** the enemy levels are 1, 3, 3, 8 and 14

### Requirement: Spawn density grows with Stacks depth
On Stacks floor d both spawn bounds SHALL grow by 24 per floor (capped at 470 for the lower and 480 for the upper bound) and the upper pack bound SHALL grow by one every 2 floors up to 16, while the lower pack bound stays 6.

#### Scenario: Floors
- **WHEN** Stacks floors 1, 4, 8 and 11 are generated
- **THEN** the spawn ranges are 234 to 314, 306 to 386, 402 to 480 and 470 to 480 and the pack ranges are 6 to 12, 6 to 14, 6 to 16 and 6 to 16

### Requirement: Per-tileset species registry
The simulation data SHALL hold a registry of 16 zone tilesets, each with a roster of five scale tiers: 3 swarm species, 6 core species, 4 heavy species, 2 elite species and 1 boss. Every species SHALL map to one of the six simulation enemy kinds (its baseKind) and carry a scale, a health multiplier and a speed multiplier. The registry is data for the world map and the debug atlas; the sector spawner does not read it.

#### Scenario: Roster size per tileset
- **WHEN** any tileset's roster is read
- **THEN** it has 3 swarm, 6 core, 4 heavy and 2 elite species and one boss

#### Scenario: Tileset ids
- **WHEN** the registry keys are listed
- **THEN** they are corroded_noir, subdeck_media, cyanotype_vault, sodium_lightbox, ferrofluid_forge, amber_dew, bloom_gallery, triptych_monolith, polarized_prism, white_void, schematic_vellum, frost_monolith, splintered_web, astrolabe_abyss, synaptic_cortex and wet_room_finale

### Requirement: Scale tiers of the registry
Each scale tier SHALL have fixed pack sizes and body ranges: swarm species come in packs of 10 to 30, core species in packs of 3 to 5, and heavy, elite and boss species alone. Larger tiers SHALL have larger scale, and larger health multipliers from swarm to elite. The boss multiplier works on the boss body's own health and SHALL be set per zone, so that a player with gear of the zone's level needs 60 to 180 seconds for a boss of Sectors I, IV and V with a halberd (reference below).

#### Scenario: Ranges per tier
- **WHEN** the registry's multipliers are read
- **THEN** swarm has scale 0.38 to 0.48, health 0.18 to 0.25 and speed 1.25 to 1.45; core scale 0.88 to 1.10, health 0.85 to 1.25 and speed 0.92 to 1.18; heavy scale 1.42 to 1.58, health 2.1 to 2.6 and speed 0.74 to 0.88; elite scale 1.78 to 1.85, health 4.2 to 4.6 and speed 1.04 to 1.08; boss scale 2.55, health 2.5 to 29.0 and speed 0.95

#### Scenario: Swarm species
- **WHEN** a tileset's swarm species are read
- **THEN** they are a Mite (runner base, packs 12 to 24, scale 0.42, health 0.22, speed 1.38), a Polyp (drone base, packs 10 to 20, scale 0.48, health 0.25, speed 1.25) and a Shard (runner base, packs 14 to 30, scale 0.38, health 0.18, speed 1.45)

#### Scenario: Core species
- **WHEN** a tileset's core species are read
- **THEN** they are a Proxy Frame (stand-in base, packs 3 to 5), Strider (runner base, 3 to 5), Drifter (drone base, 3 to 4), Flare-Tech (heretic base, 3 to 4), Warden (enforcer base, 3 to 4) and Echo (stand-in base, 3 to 5)

#### Scenario: Heavy and elite species
- **WHEN** a tileset's heavy and elite species are read
- **THEN** the heavy ones are a Juggernaut (enforcer base), Abyssal Bell (drone base), Cantor (heretic base) and Construct (enforcer base), and the elite ones are a Filigree Archon (enforcer base) and a Signal Seraph (heretic base)

#### Scenario: Boss per tileset
- **WHEN** the bosses are read
- **THEN** each tileset has one boss with the Understudy as base kind and its own name, for example THE RORSCHACH AUDITOR for corroded_noir and THE PALE SOVEREIGN for wet_room_finale

#### Reference: Length of a boss fight

Method: `tests/unit/sim/bossFightLength.test.ts`. A scripted player who cannot die walks up to the boss and attacks all the time, two levels above the zone, with gear of that level and of tier 3 at most. The boss has the health factor of the zone's last floor, and the abilities of the zone run. Median seconds of seeds 7, 11 and 23:

| Zone | Health factor | Halberd | Baton | Shotgun | Rifle |
|---|---|---|---|---|---|
| white_void | 22 | 139 | 100 | 77 | 34 |
| schematic_vellum | 23 | 134 | 97 | 74 | 34 |
| frost_monolith | 25 | 137 | 100 | 77 | 34 |
| splintered_web | 26 | 130 | 95 | 69 | 33 |
| astrolabe_abyss | 29 | 136 | 100 | 72 | 39 |
| synaptic_cortex | 26 | 138 | 102 | 73 | 34 |

Rifles are outside the target; that is an open question of the owner.

### Requirement: Visual archetypes of the registry
Each species SHALL carry one of seven visual archetypes (sheared humanoid, tracked medusa, filigree elite, rorschach boss, UV performer, voronoi construct, ink swarm). A tileset SHALL pick its swarm, core and heavy archetype and its boss name; the species ids SHALL be the tileset's prefix plus a species suffix.

#### Scenario: Fixed archetypes
- **WHEN** any tileset is built
- **THEN** its Polyp is a tracked medusa, its Shard an ink swarm, its Strider a UV performer, its Drifter a tracked medusa, its Echo a sheared humanoid, its Abyssal Bell a tracked medusa, its Construct a voronoi construct, its elites filigree elites and its boss a rorschach boss
