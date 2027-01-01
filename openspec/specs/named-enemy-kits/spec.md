# named-enemy-kits Specification

## Purpose

Give named enemies in Sectors II–V distinct moving parts and sector finishes while keeping combat readable and within the rendering budget.

## Requirements

### Requirement: Named enemies wear their own kit
Every named enemy of Sectors I to V SHALL be drawn with its own kit in every zone of its sector. Where the simulation names the enemy, that name SHALL decide the kit. Where the simulation gives a trooper and a caster one name, the trooper SHALL wear a kit of its own.

#### Scenario: Each named enemy shows its kit
- **WHEN** a named enemy of Sectors I to V is on screen in any zone of its sector
- **THEN** only the kit of that enemy is drawn for it

#### Scenario: Sector II archetype decides
- **WHEN** the simulation names a large Proxy Frame `slag_brute`
- **THEN** the kit `slag_brute` is drawn

#### Scenario: One name, two roles
- **WHEN** a small Proxy Frame and a Heretic, both named `foundry_smelter`, are on screen in Sector II
- **THEN** the Proxy Frame wears the kit `foundry_hand` and the Heretic the kit `foundry_smelter`

### Requirement: Kits belong to their zone
The kits of a zone SHALL be loaded before the zone is shown, and removed when it is left. Outposts SHALL load no kit. The finale SHALL load the kits of the roles that stand in it.

#### Scenario: Kits come and go with the zone
- **WHEN** the player goes from Sector I through an outpost to a zone of Sector IV and on to the next outpost
- **THEN** kits are fetched for the zones of Sector I and Sector IV only, and none remains in either outpost

#### Scenario: Kit file missing
- **WHEN** a kit file does not load
- **THEN** the error is reported, and the enemy is drawn with the plain chassis

### Requirement: Kit motion follows the simulation
Moving kit parts SHALL follow the simulation time. They SHALL hold still while the enemy is frozen, and a flying enemy SHALL fall when it dies.

#### Scenario: Frozen and dead flyers
- **WHEN** a flying named enemy is frozen, and then dies
- **THEN** its parts hold still while it is frozen, and it sinks towards the floor when dead

### Requirement: Kits stay within the crowd budget
With 50 enemies on screen, a zone with kits SHALL compile no shader and build no figure during play, and SHALL need at most 300 draw calls.

#### Scenario: Crowd builds no figure
- **WHEN** 50 enemies appear at once in a zone with kits
- **THEN** all are drawn, and no figure is built

#### Scenario: Crowd within the draw budget
- **WHEN** 50 enemies appear at once in one zone of each of Sectors II to V
- **THEN** no shader is linked during play, and each frame needs at most 300 draw calls
