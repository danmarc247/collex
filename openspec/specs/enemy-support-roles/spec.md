# enemy-support-roles Specification

## Purpose

Give enemy packs members who shield, repair, call for help or hold a position, so that the player has to choose a target. This spec sets the four roles, how they are recognised and stopped, and where they appear.

## Requirements

### Requirement: Shield carrier
A shield carrier SHALL block projectiles that reach it or allies within 2 m behind it from the front 120 degrees. Hits from the sides, from behind and explosions SHALL pass. A stagger SHALL drop the shield for 180 steps. A stopped projectile SHALL still add its stagger to the carrier.

#### Scenario: Shot from the front
- **WHEN** a projectile meets the shield from the front
- **THEN** the carrier and the ally behind it lose no health

#### Scenario: Broken guard
- **WHEN** the carrier staggers
- **THEN** its shield is down for 180 steps

#### Scenario: Shot from behind
- **WHEN** a projectile hits the carrier from behind
- **THEN** it loses health

### Requirement: Repairer
A repairer SHALL keep away from the player and restore 4 % of maximum health per second to one hurt ally within 8 m, shown by a visible line. It SHALL need a free line of sight to the ally. It SHALL not repair elites, bosses or other repairers, and any hit SHALL interrupt it for 90 steps.

#### Scenario: Repair
- **WHEN** a stand-in at half health stands 5 m from a repairer for 300 steps
- **THEN** the stand-in has gained 20 % of its maximum health

#### Scenario: Interrupted
- **WHEN** the repairer is hit
- **THEN** no health is restored for 90 steps

### Requirement: Caller
A caller SHALL call 2 normal enemies after a marked wind-up of 90 steps, at most 3 times. Killing or staggering it in the wind-up SHALL stop the call, and a stopped call SHALL count as one of the 3. Called enemies SHALL give no loot and no experience and SHALL not count towards clearance.

#### Scenario: Stopped in time
- **WHEN** the caller dies in its wind-up
- **THEN** no enemy appears

#### Scenario: Called enemies pay nothing
- **WHEN** a called enemy dies
- **THEN** it drops nothing, gives no experience and was never part of the clearance

#### Scenario: Limit
- **WHEN** a caller is left alone for 3,600 steps
- **THEN** it has called 6 enemies in total

### Requirement: Turret
A turret SHALL not move, SHALL fire bursts along a line marked for at least 45 steps, and SHALL need line of sight.

#### Scenario: Behind a wall
- **WHEN** a wall stands between turret and player
- **THEN** it does not fire

### Requirement: Limits and introduction
A pack SHALL hold at most one support enemy, and at most 1 in 3 packs SHALL hold one. Each role SHALL appear from its Zone on: shield carrier `subdeck_media` (Zone 2), turret `cyanotype_vault` (Zone 3), repairer `sodium_lightbox` (Zone 4), caller `ferrofluid_forge` (Zone 5).

#### Scenario: Zone 1 stays simple
- **WHEN** `corroded_noir` is generated on 100 seeds
- **THEN** no support enemy is placed

#### Scenario: One new role per Zone
- **WHEN** Zones 2, 3, 4 and 5 are generated on 100 seeds
- **THEN** they hold at most 1, 2, 3 and 4 different roles, in the order above

#### Scenario: Pack limit
- **WHEN** every Zone is generated on 100 seeds
- **THEN** no pack holds two support enemies

### Requirement: Recognisable roles
Each role SHALL have its own shape, its own floor mark or line, and its own sounds. No mark of a support enemy other than the attack line of the turret SHALL look like an attack. With reduced motion or reduced flashing the marks SHALL not move by themselves or flash.

#### Scenario: Four shapes
- **WHEN** the four roles stand in view
- **THEN** each carries its own shape, and a dropped shield lies down

#### Scenario: Still marks
- **WHEN** reduced motion is on and a repair runs
- **THEN** the line to the ally stands still
