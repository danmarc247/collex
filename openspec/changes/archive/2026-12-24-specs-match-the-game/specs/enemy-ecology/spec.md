## MODIFIED Requirements

### Requirement: Scale tiers of the registry
Each scale tier SHALL have fixed pack sizes and body ranges: swarm species come in packs of 10 to 30, core species in packs of 3 to 5, and heavy, elite and boss species alone. Larger tiers SHALL have larger scale, and larger health multipliers from swarm to elite. The boss multiplier works on the boss body's own health and SHALL be set per zone, so that a player with gear of the zone's level needs 60 to 180 seconds for the boss of any campaign Zone with a halberd (reference below).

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
- **THEN** the heavy ones are a Juggernaut (enforcer base), Abyssal Bell (drone base), Emitter (heretic base) and Construct (enforcer base), and the elite ones are a Filigree Enforcer (enforcer base) and a Signal Apex (heretic base)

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
Each species SHALL carry one visual archetype: sheared humanoid, tracked medusa, filigree elite, UV performer, voronoi construct, ink swarm, or the boss archetype of its Sector. A tileset SHALL pick its swarm, core and heavy archetype and its boss name; the species ids SHALL be the tileset's prefix plus a species suffix.

#### Scenario: Fixed archetypes
- **WHEN** any tileset is built
- **THEN** its Polyp is a tracked medusa, its Shard an ink swarm, its Strider a UV performer, its Drifter a tracked medusa, its Echo a sheared humanoid, its Abyssal Bell a tracked medusa, its Construct a voronoi construct, its elites filigree elites and its boss the boss archetype of its Sector
