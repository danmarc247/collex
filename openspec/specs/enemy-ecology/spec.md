# enemy-ecology Specification

## Purpose

Define how sector depth, campaign limits and species rosters shape enemy populations.

## Requirements

### Requirement: Species mix per sector

Each pack SHALL draw its species from the roster of the sector's tileset according to the role templates of `enemy-placement`, which also sets how many enemies a floor holds.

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

### Requirement: Enemy strength per level

Enemy health and damage SHALL scale by 1 plus 0.12 times (level minus 1). The enemies of a campaign Zone SHALL take their level from `xp-leveling`, *Zone enemy level*. Only a scene entered without a campaign Zone SHALL use a scene level: 1 in the tenement, 3 in the foundry and 3 on the Stacks floor.

#### Scenario: Scaling

- **WHEN** the scale of a level 1 and a level 11 enemy is read
- **THEN** it is 1 and 2.2

#### Scenario: Scenes without a Zone

- **WHEN** the tenement, the foundry and the Stacks floor are entered without a campaign Zone
- **THEN** the scene levels are 1, 3 and 3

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

### Requirement: Scale tiers of the registry
Each scale tier SHALL have fixed pack sizes and body ranges: swarm species come in packs of 10 to 30, core species in packs of 3 to 5, and heavy, elite and boss species alone. Larger tiers SHALL have larger scale, and larger health multipliers from swarm to elite. The boss multiplier works on the boss body's own health and SHALL be set per zone, so that a player with gear of the zone's level needs 60 to 180 seconds for the boss of any campaign Zone with a halberd (reference below).

#### Scenario: Ranges per tier
- **WHEN** the registry's multipliers are read
- **THEN** swarm has scale 0.38 to 0.48, health 0.18 to 0.25 and speed 1.25 to 1.45; core scale 0.88 to 1.10, health 0.85 to 1.25 and speed 0.92 to 1.18; heavy scale 1.42 to 1.58, health 2.1 to 2.6 and speed 0.74 to 0.88; elite scale 1.78 to 1.85, health 4.2 to 4.6 and speed 1.04 to 1.08; boss scale 2.55, health 3.0 to 29.0 and speed 0.95

#### Scenario: First zone boss and the starter combination
- **WHEN** a level 3 character with halberd or rifle uses its skills, the starter combination included, against the boss of corroded_noir
- **THEN** the fight lasts 60 to 180 seconds

#### Scenario: Swarm species
- **WHEN** a tileset's swarm species are read
- **THEN** they are a Mite (runner base, packs 12 to 24, scale 0.42, health 0.22, speed 1.38), a Polyp (drone base, packs 10 to 20, scale 0.48, health 0.25, speed 1.25) and a Shard (runner base, packs 14 to 30, scale 0.38, health 0.18, speed 1.45)

#### Scenario: Core species
- **WHEN** a tileset's core species are read
- **THEN** they are a Proxy Frame (stand-in base, packs 3 to 5), Strider (runner base, 3 to 5), Drifter (drone base, 3 to 4), Flare-Tech (heretic base, 3 to 4), Warden (enforcer base, 3 to 4) and Echo (stand-in base, 3 to 5)

#### Scenario: Heavy and elite species
- **WHEN** a tileset's heavy and elite species are read
- **THEN** the heavy ones are a Juggernaut (enforcer base), Abyssal Bell (drone base), Emitter (heretic base) and Construct (enforcer base), and the elite ones are a Filigree Enforcer (enforcer base) and a Signal Apex (heretic base)

#### Scenario: Boss per tileset
- **WHEN** the bosses are read
- **THEN** each tileset has one boss with the Understudy as base kind and its own name, for example THE RORSCHACH AUDITOR for corroded_noir and THE PALE SOVEREIGN for wet_room_finale

#### Reference: Length of a boss fight

Method: `tests/unit/sim/bossFightLength.test.ts`. A scripted player who cannot die walks up to the boss and attacks all the time, two levels above the zone, with gear of that level and of tier 3 at most. The boss has the health factor of the zone's last floor, and the abilities of the zone run. Median seconds of seeds 7, 11 and 23:

| Zone | Health factor | Hammer | Baton | Shotgun | Rifle |
|---|---|---|---|---|---|
| white_void | 22 | 139 | 100 | 77 | 34 |
| schematic_vellum | 23 | 134 | 97 | 74 | 34 |
| frost_monolith | 25 | 137 | 100 | 77 | 34 |
| splintered_web | 26 | 130 | 95 | 69 | 33 |
| astrolabe_abyss | 29 | 136 | 100 | 72 | 39 |
| synaptic_cortex | 26 | 138 | 102 | 73 | 34 |

Rifles are outside the target; that is an open question of the owner.

### Requirement: Visual archetypes of the registry
Each species SHALL carry one visual archetype: sheared humanoid, tracked medusa, filigree elite, UV performer, voronoi construct, ink swarm, or the boss archetype of its Sector. A tileset SHALL pick its swarm, core and heavy archetype and its boss name; the species ids SHALL be the tileset's prefix plus a species suffix.

#### Scenario: Fixed archetypes
- **WHEN** any tileset is built
- **THEN** its Polyp is a tracked medusa, its Shard an ink swarm, its Strider a UV performer, its Drifter a tracked medusa, its Echo a sheared humanoid, its Abyssal Bell a tracked medusa, its Construct a voronoi construct, its elites filigree elites and its boss the boss archetype of its Sector

### Requirement: Calm opening of the campaign
On the first floor of Corroded Noir, no enforcer and no elite SHALL stand within 34 m of the entrance.
Ordinary stand-ins SHALL take their places and stay in the same packs. The rest of the floor, later floors
and other Zones SHALL keep their enemies.

#### Scenario: The first stretch
- **WHEN** a character enters floor 1 of Corroded Noir
- **THEN** every enemy within 34 m of the entrance is neither an enforcer nor an elite, and the number, places and packs of enemies are unchanged

#### Scenario: Beyond the first stretch
- **WHEN** the same floor is compared with its generated layout
- **THEN** all enemies farther than 34 m are the same, including enforcers and elites

### Requirement: Speed and size of a species
Every ordinary and elite enemy a floor is built with SHALL move at the speed of its kind or archetype times the speed multiplier of its species, and SHALL be drawn at the scale of its species relative to the player's 1.7 m. Floor guards and Zone bosses SHALL keep the body and the speed of their own tuning. An ordinary enemy that becomes an elite SHALL keep the factor of its species.

#### Scenario: Body and speed on a floor
- **WHEN** the tenement is entered with seeds 7 and 11
- **THEN** every enemy except a guard has the body radius of its kind times the size factor of its species, and the speed of its kind times the speed multiplier

#### Scenario: Drawn at the scale of the registry
- **WHEN** a Mite is drawn, becomes an elite and dies
- **THEN** its figure has scale 0.42 relative to the player, then 1.52 times that, and the corpse keeps the last size

#### Scenario: Guards and bosses
- **WHEN** the body of any boss species is read
- **THEN** its size and speed factors are 1

### Requirement: Body and reach fit the visible size
The radius of an enemy's body and, for melee attacks, its reach, start distance and floor mark SHALL change by the same factor as its figure. Shots and throws SHALL keep their range.

#### Scenario: Reach fits the body
- **WHEN** a Mite and a Juggernaut attack
- **THEN** the floor mark is as long as the reach of the kind times the size factor, a player inside it is hit and a player just past its end is not

#### Scenario: Shots keep their range
- **WHEN** the numbers of a Polyp are read
- **THEN** its reach and start distance are those of a drone

#### Scenario: No body needs the wide route
- **WHEN** the radius of every ordinary and elite species is worked out, as an elite
- **THEN** it is above 0.1 m and below 1 m
